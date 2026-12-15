import {
  ConflictException,
  Injectable,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Cron } from '@nestjs/schedule';
import { spawn } from 'child_process';
import { Model } from 'mongoose';
import * as path from 'path';
import {
  PipelineRun,
  PipelineRunDocument,
  PipelineTrigger,
} from '../schemas/pipeline-run.schema';

@Injectable()
export class PipelineService implements OnModuleInit {
  private readonly logger = new Logger(PipelineService.name);

  // Verrou : une seule exécution à la fois
  private running = false;

  constructor(
    @InjectModel(PipelineRun.name)
    private readonly runModel: Model<PipelineRun>,
    private readonly config: ConfigService,
  ) {}

  // Au démarrage : une exécution encore "running" a été interrompue par un arrêt du serveur
  async onModuleInit() {
    const { modifiedCount } = await this.runModel.updateMany(
      { status: 'running' },
      {
        status: 'failed',
        finishedAt: new Date(),
        error: 'Interrompu par un arrêt du serveur',
      },
    );
    if (modifiedCount > 0) {
      this.logger.warn(
        `${modifiedCount} exécution(s) interrompue(s) marquée(s) en échec`,
      );
    }
  }

  // Tous les jours à 3 h (heure de Montréal).
  // Les données BIXI sont publiées au plus une fois par mois : une exécution
  // quotidienne suffit, la nuit, quand l'API est peu utilisée.
  @Cron('0 3 * * *', {
    name: 'pipeline-quotidien',
    timeZone: 'America/Montreal',
  })
  async executionPlanifiee() {
    try {
      await this.start('scheduled');
    } catch (err) {
      // ex. : un admin a lancé le pipeline juste avant (409) → on saute ce tour
      this.logger.warn(
        `Exécution planifiée ignorée : ${(err as Error).message}`,
      );
    }
  }

  // Crée l'enregistrement et lance le pipeline en arrière-plan
  async start(trigger: PipelineTrigger): Promise<PipelineRunDocument> {
    if (this.config.get('PIPELINE_ENABLED', 'true') === 'false') {
      throw new ConflictException('Le pipeline est désactivé sur ce serveur');
    }

    if (this.running) {
      throw new ConflictException("Le pipeline est déjà en cours d'exécution");
    }
    this.running = true;

    try {
      const run = await this.runModel.create({
        trigger,
        status: 'running',
        startedAt: new Date(),
      });
      // Pas de await : l'appelant n'attend pas la fin du pipeline
      void this.execute(run).finally(() => (this.running = false));
      return run;
    } catch (err) {
      this.running = false;
      throw err;
    }
  }

  // Exécute le script et enregistre le succès ou l'échec
  private async execute(run: PipelineRunDocument) {
    const debut = Date.now();

    try {
      const result = await this.spawnPython();
      await this.runModel.updateOne(
        { _id: run._id },
        {
          status: 'success',
          finishedAt: new Date(),
          durationMs: Date.now() - debut,
          result,
        },
      );
      this.logger.log(`Pipeline réussi en ${Date.now() - debut} ms`);
    } catch (err) {
      const message = (err as Error).message;
      this.logger.error(`Pipeline échoué : ${message}`);
      // Si MongoDB est injoignable ici, on journalise au lieu de faire planter le serveur
      await this.runModel
        .updateOne(
          { _id: run._id },
          {
            status: 'failed',
            finishedAt: new Date(),
            durationMs: Date.now() - debut,
            error: message,
          },
        )
        .catch((dbErr) =>
          this.logger.error(
            `Impossible d'enregistrer l'échec : ${dbErr.message}`,
          ),
        );
    }
  }

  // Les 20 dernières exécutions
  listRuns() {
    return this.runModel.find().sort({ startedAt: -1 }).limit(20).exec();
  }

  findRun(id: string) {
    return this.runModel.findById(id).exec();
  }

  // Lance pipeline.py et renvoie le résultat lu dans sa sortie
  private spawnPython(): Promise<Record<string, unknown> | null> {
    const defaultPythonBin =
      process.platform === 'win32' ? 'python' : 'python3';
    const rawPythonBin = this.config.get<string>(
      'PYTHON_BIN',
      defaultPythonBin,
    );
    // Si PYTHON_BIN est un chemin relatif (ex. python-pipeline\.venv\...), on le résout depuis la racine du projet
    const pythonBin =
      rawPythonBin.includes('/') || rawPythonBin.includes('\\')
        ? path.resolve(process.cwd(), rawPythonBin)
        : rawPythonBin;

    const scriptDir = path.resolve(process.cwd(), 'python-pipeline');
    const timeoutMs = Number(this.config.get('PIPELINE_TIMEOUT_MS', 900000));

    return new Promise((resolve, reject) => {
      // -u : sortie Python non bufferisée, sinon rien n'apparaît dans les logs avant la fin
      const child = spawn(pythonBin, ['-u', 'pipeline.py'], {
        cwd: scriptDir,
      });

      let stdout = '';
      let stderr = '';

      // La sortie du script est aussi relayée dans les logs (visible dans Render)
      const relayer = (niveau: 'log' | 'warn', data: Buffer) => {
        const texte = data.toString().trimEnd();
        if (texte) this.logger[niveau](texte);
      };
      child.stdout.on('data', (d: Buffer) => {
        stdout += d.toString();
        relayer('log', d);
      });
      child.stderr.on('data', (d: Buffer) => {
        stderr += d.toString();
        relayer('warn', d);
      });

      // Si le script ne se termine pas à temps, on l'arrête
      let delaiDepasse = false;
      const minuterie = setTimeout(() => {
        delaiDepasse = true;
        child.kill();
      }, timeoutMs);

      // Python introuvable, mauvais chemin, permission refusée
      child.on('error', (err) => {
        clearTimeout(minuterie);
        reject(
          new Error(
            `Impossible de lancer Python (${pythonBin}) : ${err.message}`,
          ),
        );
      });

      child.on('close', (code, signal) => {
        clearTimeout(minuterie);
        if (delaiDepasse) {
          return reject(
            new Error(`Délai dépassé : arrêté après ${timeoutMs / 1000} s`),
          );
        }
        if (code !== 0) {
          // signal non nul (ex. SIGKILL) : le processus a été tué de l'extérieur, souvent par manque de mémoire
          const cause = signal ? `code ${code}, signal ${signal}` : `code ${code}`;
          // La fin de stderr contient la trace d'erreur Python
          return reject(
            new Error(
              `Le script Python a échoué (${cause}) : ${stderr.slice(-2000)}`,
            ),
          );
        }
        resolve(this.lireResultat(stdout));
      });
    });
  }

  // Cherche la ligne "PIPELINE_RESULT {...}" écrite par pipeline.py
  private lireResultat(stdout: string): Record<string, unknown> | null {
    const ligne = stdout
      .split('\n')
      .find((l) => l.startsWith('PIPELINE_RESULT '));
    if (!ligne) return null;
    try {
      return JSON.parse(ligne.slice('PIPELINE_RESULT '.length));
    } catch {
      return null;
    }
  }
}
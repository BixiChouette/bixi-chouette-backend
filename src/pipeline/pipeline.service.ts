import { ConflictException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { spawn } from 'child_process';
import { Model } from 'mongoose';
import * as path from 'path';
import {
  PipelineRun,
  PipelineRunDocument,
  PipelineTrigger,
} from '../schemas/pipeline-run.schema';

@Injectable()
export class PipelineService {
  private readonly logger = new Logger(PipelineService.name);

  // Verrou : une seule exécution à la fois
  private running = false;

  constructor(
    @InjectModel(PipelineRun.name)
    private readonly runModel: Model<PipelineRun>,
    private readonly config: ConfigService,
  ) {}

  // Crée l'enregistrement et lance le pipeline en arrière-plan
  async start(trigger: PipelineTrigger): Promise<PipelineRunDocument> {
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
        { status: 'success', finishedAt: new Date(), durationMs: Date.now() - debut, result },
      );
      this.logger.log(`Pipeline réussi en ${Date.now() - debut} ms`);
    } catch (err) {
      const message = (err as Error).message;
      await this.runModel.updateOne(
        { _id: run._id },
        { status: 'failed', finishedAt: new Date(), durationMs: Date.now() - debut, error: message },
      );
      this.logger.error(`Pipeline échoué : ${message}`);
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
    const pythonBin = this.config.get<string>('PYTHON_BIN', 'python3');
    const script = path.join('python-pipeline', 'pipeline.py');

    return new Promise((resolve, reject) => {
      const child = spawn(pythonBin, [script]);

      let stdout = '';
      let stderr = '';
      child.stdout.on('data', (d) => (stdout += d));
      child.stderr.on('data', (d) => (stderr += d));

      // Sans ce gestionnaire, un Python introuvable ferait planter le serveur
      child.on('error', reject);

      child.on('close', (code) => {
        if (code !== 0) {
          // La fin de stderr contient la trace d'erreur Python
          return reject(new Error(`Le script Python a échoué (code ${code}) : ${stderr.slice(-2000)}`));
        }
        resolve(this.lireResultat(stdout));
      });
    });
  }

  // Cherche la ligne "PIPELINE_RESULT {...}" écrite par pipeline.py
  private lireResultat(stdout: string): Record<string, unknown> | null {
    const ligne = stdout.split('\n').find((l) => l.startsWith('PIPELINE_RESULT '));
    if (!ligne) return null;
    try {
      return JSON.parse(ligne.slice('PIPELINE_RESULT '.length));
    } catch {
      return null;
    }
  }
}
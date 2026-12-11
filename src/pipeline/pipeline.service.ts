import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { spawn } from 'child_process';
import * as path from 'path';

// On garde seulement la fin des logs pour ne pas saturer la mémoire
const MAX_LOG_CHARS = 10_000;

export interface PipelineOutput {
    result: Record<string, unknown> | null;
    logs: string;
}

@Injectable()
export class PipelineService {
    private readonly logger = new Logger(PipelineService.name);

    constructor(private readonly config: ConfigService) { }

    // Lance pipeline.py dans un processus Python séparé et attend sa fin
    spawnPython(): Promise<PipelineOutput> {
        const binConfig = this.config.get<string>('PYTHON_BIN', 'python3');
        // Un chemin (ex: venv) est résolu depuis la racine du backend
        const pythonBin = /[\\/]/.test(binConfig) ? path.resolve(binConfig) : binConfig;
        const script = path.resolve(process.cwd(), 'python-pipeline', 'pipeline.py');

        this.logger.log(`Lancement : ${pythonBin} ${script}`);

        return new Promise((resolve, reject) => {
            // -u : sortie non bufferisée ; PYTHONIOENCODING : accents OK sous Windows
            const child = spawn(pythonBin, ['-u', script], {
                cwd: path.dirname(script),
                env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
            });

            let stdout = '';
            let stderr = '';
            child.stdout.on('data', (d) => (stdout = (stdout + d).slice(-MAX_LOG_CHARS)));
            child.stderr.on('data', (d) => (stderr = (stderr + d).slice(-MAX_LOG_CHARS)));

            // Sans ce gestionnaire, un Python introuvable ferait planter tout le serveur
            child.on('error', reject);

            child.on('close', (code) => {
                const logs = stderr ? `${stdout}\n--- stderr ---\n${stderr}` : stdout;
                if (code !== 0) {
                    return reject(new Error(`Le script Python a échoué (code ${code})\n${logs}`));
                }
                resolve({ result: this.lireResultat(stdout), logs });
            });
        });
    }

    // Cherche la ligne "PIPELINE_RESULT {...}" écrite par pipeline.py
    private lireResultat(stdout: string): Record<string, unknown> | null {
        const ligne = stdout
            .split(/\r?\n/)
            .reverse()
            .find((l) => l.startsWith('PIPELINE_RESULT '));
        if (!ligne) return null;
        try {
            return JSON.parse(ligne.slice('PIPELINE_RESULT '.length));
        } catch {
            return null;
        }
    }
}
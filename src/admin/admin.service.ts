import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Injectable } from '@nestjs/common';
import { Connection, Model } from 'mongoose';
import { BronzeTrip } from '../schemas/bronze-trip.schema';

export interface AdminHealth {
    database: {
        status: 'connected' | 'disconnected';
        latencyMs: number | null;
    };
    bronzeObservations: number | null;
    pipeline: {
        status: 'unavailable';
        latestRun: null;
        recentErrorLogs: null;
    };
}

enum StatutInterne {
  LANCER = 'LANCER',
  REUSSI = 'REUSSI',
  ECHEC = 'ECHEC'
}

@Injectable()
export class AdminService {
    private pipelineStatus: StatutInterne;

    constructor(
        @InjectConnection() private readonly connection: Connection,
        @InjectModel(BronzeTrip.name) private readonly bronzeTripModel: Model<BronzeTrip>,
    ) {
        this.pipelineStatus = StatutInterne.REUSSI;
    }
    public runManualPipeline(): any {
        if(StatutInterne.LANCER === this.pipelineStatus) {
            return { message: 'Pipeline is already running.' };
        }
        // En attente de l'implémentation du module Observation / Analytics
        return { message: 'Manual pipeline run initiated.' };
    }

    public async getHealth(): Promise<AdminHealth> {
        let databaseStatus: AdminHealth['database']['status'] = 'disconnected';
        let databaseLatencyMs: number | null = null;
        let bronzeObservations: number | null = null;

        if (this.connection.readyState === 1 && this.connection.db) {
            const pingStartedAt = Date.now();
            try {
                await this.connection.db.admin().ping();
                databaseLatencyMs = Date.now() - pingStartedAt;
                databaseStatus = 'connected';
            } catch {
                databaseLatencyMs = Date.now() - pingStartedAt;
                databaseStatus = 'disconnected';
            }

            if (databaseStatus === 'connected') {
                try {
                    bronzeObservations = await this.bronzeTripModel.countDocuments().exec();
                } catch {
                    bronzeObservations = null;
                }
            }
        }

        return {
            database: {
                status: databaseStatus,
                latencyMs: databaseLatencyMs,
            },
            bronzeObservations,
            pipeline: {
                status: 'unavailable',
                latestRun: null,
                recentErrorLogs: null,
            },
        };
    }
}

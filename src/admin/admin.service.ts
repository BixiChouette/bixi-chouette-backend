import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Injectable } from '@nestjs/common';
import { Connection, ConnectionStates, Model } from 'mongoose';
import { BronzeTrip } from '../schemas/bronze-trip.schema';
import { PipelineRunDocument } from '../schemas/pipeline-run.schema';
import { PipelineService } from '../pipeline/pipeline.service';

export interface AdminHealth {
  database: {
    status: 'connected' | 'disconnected';
    latencyMs: number | null;
  };
  bronzeObservations: number | null;
  pipeline: {
    status: string;
    latestRun: Date | null;
    latestDurationMs: number | null;
    recentErrorLogs: string[] | null;
  };
}

@Injectable()
export class AdminService {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(BronzeTrip.name)
    private readonly bronzeTripModel: Model<BronzeTrip>,
    private readonly pipelineService: PipelineService,
  ) {}

  public runManualPipeline(): Promise<PipelineRunDocument> {
    return this.pipelineService.start('manual');
  }

  public async getHealth(): Promise<AdminHealth> {
    let databaseStatus: AdminHealth['database']['status'] = 'disconnected';
    let databaseLatencyMs: number | null = null;
    let bronzeObservations: number | null = null;
    let pipelineStatus = 'unavailable';
    let latestRun: Date | null = null;
    let latestDurationMs: number | null = null;
    let recentErrorLogs: string[] | null = null;

    if (
      this.connection.readyState === ConnectionStates.connected &&
      this.connection.db
    ) {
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
          bronzeObservations = await this.bronzeTripModel
            .estimatedDocumentCount()
            .exec();
        } catch {
          bronzeObservations = null;
        }

        try {
          const runs = await this.pipelineService.listRuns();
          const latest = runs[0];
          pipelineStatus = latest ? latest.status : 'idle';
          latestRun = latest ? (latest.finishedAt ?? latest.startedAt) : null;
          latestDurationMs = latest?.durationMs ?? null;
          recentErrorLogs = runs
            .filter((run) => run.status === 'failed' && Boolean(run.error))
            .slice(0, 5)
            .map((run) => run.error as string);
        } catch {
          pipelineStatus = 'unavailable';
          latestRun = null;
          latestDurationMs = null;
          recentErrorLogs = null;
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
        status: pipelineStatus,
        latestRun,
        latestDurationMs,
        recentErrorLogs,
      },
    };
  }
}

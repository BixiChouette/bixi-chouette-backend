import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes } from 'mongoose';

export type PipelineRunDocument = HydratedDocument<PipelineRun>;
export type PipelineTrigger = 'scheduled' | 'manual';

@Schema({ collection: 'pipeline_runs' })
export class PipelineRun {
  // Origine du lancement : planifié (cron) ou manuel (admin)
  @Prop({ type: String, enum: ['scheduled', 'manual'], required: true })
  trigger!: PipelineTrigger;

  @Prop({
    type: String,
    enum: ['running', 'success', 'failed'],
    required: true,
  })
  status!: string;

  @Prop({ type: Date, required: true })
  startedAt!: Date;

  @Prop({ type: Date })
  finishedAt?: Date;

  @Prop()
  durationMs?: number;

  // Résultat renvoyé par Python (ligne PIPELINE_RESULT)
  @Prop({ type: SchemaTypes.Mixed })
  result?: Record<string, unknown>;

  // Message d'erreur en cas d'échec
  @Prop()
  error?: string;
}

export const PipelineRunSchema = SchemaFactory.createForClass(PipelineRun);

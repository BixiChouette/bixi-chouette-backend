import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { PipelineRun, PipelineRunSchema } from '../schemas/pipeline-run.schema';
import { PipelineService } from './pipeline.service';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: PipelineRun.name, schema: PipelineRunSchema }]),
  ],
  providers: [PipelineService],
})
export class PipelineModule { }
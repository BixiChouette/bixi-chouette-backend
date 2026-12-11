import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AnalyticsModule } from '../analytics/analytics.module';
import { DatabaseModule } from '../database/database.module';
import { PipelineModule } from '../pipeline/pipeline.module';

@Module({
  imports: [AnalyticsModule, DatabaseModule, PipelineModule],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}

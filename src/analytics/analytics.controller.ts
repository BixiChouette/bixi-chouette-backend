import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import {
  AnalyticsService,
  type ChartsResponse,
  type KpiResponse,
} from './analytics.service';
import { AnalyticsFilterDto } from './dto/analytics-filter.dto';

// Routes protegees pour les utilisateurs connectes (user et admin)
@UseGuards(JwtAuthGuard, RolesGuard('user'))
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  // GET /api/v1/analytics/kpi : renvoie les 3 indicateurs principaux
  @Get('kpi')
  getKpi(@Query() filter: AnalyticsFilterDto): Promise<KpiResponse> {
    return this.analyticsService.getKpi(filter);
  }

  // GET /api/v1/analytics/charts : renvoie les graphiques Q1 a Q4 pour Chart.js
  @Get('charts')
  getCharts(@Query() filter: AnalyticsFilterDto): Promise<ChartsResponse> {
    return this.analyticsService.getCharts(filter);
  }
}

import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AnalyticsService } from './analytics.service';
import { AnalyticsFilterDto } from './dto/analytics-filter.dto';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

@ApiBearerAuth()
@ApiTags('Analytics')
// Routes protegees pour les utilisateurs connectes (user et admin)
@UseGuards(JwtAuthGuard, RolesGuard('user'))
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  // GET /api/v1/analytics/kpi : renvoie les 3 indicateurs principaux
  @ApiOperation({ summary: 'Récupération des indicateurs métiers Gold' })
  @Get('kpi')
  getKpi(@Query() filter: AnalyticsFilterDto) {
    return this.analyticsService.getKpi(filter);
  }

  // GET /api/v1/analytics/charts : renvoie les graphiques Q1 a Q4 pour Chart.js
  @ApiOperation({ summary: 'Données formattées pour graphiques du dashboard user' })
  @Get('charts')
  getCharts(@Query() filter: AnalyticsFilterDto) {
    return this.analyticsService.getCharts(filter);
  }
}

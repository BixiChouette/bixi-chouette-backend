import {
  Controller,
  Get,
  NotFoundException,
  Param,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ErrorResponseDto } from '../common/dto/error-response.dto';
import { PipelineRunDto } from './dto/pipeline-run.dto';
import { JwtAuthGuard } from '../common/guards/jwt.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { PipelineService } from './pipeline.service';

// Routes réservées aux administrateurs
@ApiTags('Admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard('admin'))
@Controller('admin/pipeline')
export class PipelineController {
  constructor(private readonly pipeline: PipelineService) {}

  // cherche les 20 dernières exécutions
  @ApiOperation({
    summary: 'Récupération des 20 dernières exécutions du pipeline',
  })
  @ApiResponse({
    status: 200,
    description: 'Exécutions récupérées',
    type: [PipelineRunDto],
  })
  @ApiResponse({ status: 401, type: ErrorResponseDto })
  @ApiResponse({ status: 403, type: ErrorResponseDto })
  @ApiResponse({ status: 429, type: ErrorResponseDto })
  @Get('runs')
  listRuns() {
    return this.pipeline.listRuns();
  }

  @ApiOperation({
    summary: 'Récupération d’une exécution du pipeline par son identifiant',
  })
  @ApiParam({
    name: 'id',
    description: 'Identifiant MongoDB de l’exécution',
    example: '64f1a2bc3de4f56789012345',
  })
  @ApiResponse({
    status: 200,
    description: 'Exécution récupérée',
    type: PipelineRunDto,
  })
  @ApiResponse({ status: 400, type: ErrorResponseDto })
  @ApiResponse({ status: 401, type: ErrorResponseDto })
  @ApiResponse({ status: 403, type: ErrorResponseDto })
  @ApiResponse({ status: 404, type: ErrorResponseDto })
  @ApiResponse({ status: 429, type: ErrorResponseDto })
  @Get('runs/:id')
  async findRun(@Param('id') id: string) {
    const run = await this.pipeline.findRun(id);
    if (!run) throw new NotFoundException('Exécution introuvable');
    return run;
  }
}

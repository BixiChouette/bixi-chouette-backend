import { Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import {
    ApiBearerAuth,
    ApiOperation,
    ApiResponse,
    ApiTags,
} from '@nestjs/swagger';
import { ErrorResponseDto } from '../common/dto/error-response.dto';
import { PipelineRunDto } from '../pipeline/dto/pipeline-run.dto';
import { AdminHealthDto } from './dto/admin-health.dto';
import { AdminService, type AdminHealth } from './admin.service';
import { RolesGuard } from '../common/guards/roles.guard';
import { JwtAuthGuard } from '../common/guards/jwt.guard';

@ApiTags('Admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard('admin'))
@Controller('admin')
export class AdminController {
    constructor(private readonly adminService: AdminService) {}

    @Post('pipeline/run')
    @ApiOperation({ summary: 'Démarrage manuel du pipeline ETL' })
    @ApiResponse({ status: 202, description: 'Exécution créée et pipeline lancé en arrière-plan', type: PipelineRunDto })
    @ApiResponse({ status: 401, type: ErrorResponseDto })
    @ApiResponse({ status: 403, type: ErrorResponseDto })
    @ApiResponse({ status: 409, description: 'Une exécution du pipeline est déjà en cours', type: ErrorResponseDto })
    @ApiResponse({ status: 429, type: ErrorResponseDto })
    @HttpCode(202)
    runManualPipeline() {
        return this.adminService.runManualPipeline();
    }

    @ApiOperation({ summary: 'Récupération de l’état de santé administrateur' })
    @ApiResponse({ status: 200, description: 'État de santé récupéré', type: AdminHealthDto })
    @ApiResponse({ status: 401, type: ErrorResponseDto })
    @ApiResponse({ status: 403, type: ErrorResponseDto })
    @ApiResponse({ status: 429, type: ErrorResponseDto })
    @Get('health')
    getHealth(): Promise<AdminHealth> {
        return this.adminService.getHealth();
    }
}

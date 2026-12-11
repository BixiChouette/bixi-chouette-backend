import { Controller, Get, HttpCode, NotFoundException, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { PipelineService } from './pipeline.service';

// Routes réservées aux administrateurs
@ApiTags('Admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard('admin'))
@Controller('admin/pipeline')
export class PipelineController {
    constructor(private readonly pipeline: PipelineService) { }

    @Post('run')
    @HttpCode(202)
    run() {
        return this.pipeline.start('manual');
    }

    // cherche les 20 dernières exécutions
    @Get('runs')
    listRuns() {
        return this.pipeline.listRuns();
    }

    @Get('runs/:id')
    async findRun(@Param('id') id: string) {
        const run = await this.pipeline.findRun(id);
        if (!run) throw new NotFoundException('Exécution introuvable');
        return run;
    }
}
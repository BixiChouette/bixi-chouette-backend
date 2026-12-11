import { Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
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
    @HttpCode(202)
    runManualPipeline() {
        return this.adminService.runManualPipeline();
    }

    @Get('health')
    getHealth(): Promise<AdminHealth> {
        return this.adminService.getHealth();
    }
}

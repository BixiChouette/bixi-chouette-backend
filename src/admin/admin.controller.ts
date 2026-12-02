import { Controller, Get, Post, UseGuards } from '@nestjs/common';
import { AdminService, type AdminHealth } from './admin.service';
import { RolesGuard } from '../common/guards/roles.guard';
import { JwtAuthGuard } from 'src/common/guards/jwt.guard';

@UseGuards(JwtAuthGuard, RolesGuard('admin'))
@Controller('admin')
export class AdminController {
    constructor(private readonly adminService: AdminService) {}

    @Post('pipeline/run')
    async runManualPipeline(): Promise<any> {
        return await this.adminService.runManualPipeline();
    }

    @Get('health')
    getHealth(): Promise<AdminHealth> {
        return this.adminService.getHealth();
    }

}

import { Body, Controller, Get, Post, Request, UseGuards } from '@nestjs/common';
import { type Request as ExpressRequest } from 'express';
import { AuthService } from './auth.service';
import { LoginResponseDto } from './dto/login-response.dto';
import { LoginDto } from './dto/login.dto';
import { JwtAuthGuard } from '../common/guards/jwt.guard';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

@ApiTags('Authentification')
@Controller('auth')
export class AuthController {
    constructor(private readonly authService: AuthService) { }

    @ApiOperation({ summary: 'Authentification utilisateur / admin, retourne Token JWT ' })
    @Post('login')
    async login(@Body() dto: LoginDto): Promise<LoginResponseDto> {
        const user = await this.authService.validateUser(
            dto.email,
            dto.password,
        );
        return this.authService.login(user);
    }

    @ApiBearerAuth()
    @ApiOperation({ summary: 'Récupération du profil utilisateur' })
    @UseGuards(JwtAuthGuard)
    @Get('profile')
    getProfile(@Request() req: ExpressRequest) {
        return req.user;
    }
}
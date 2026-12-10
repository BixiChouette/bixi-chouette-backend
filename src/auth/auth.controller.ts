import { Body, Controller, Get, Post, Request, UseGuards } from '@nestjs/common';
import { type Request as ExpressRequest } from 'express';
import { AuthService } from './auth.service';
import { LoginResponseDto } from './dto/login-response.dto';
import { LoginDto } from './dto/login.dto';
import { JwtAuthGuard } from '../common/guards/jwt.guard';
import {
    ApiBearerAuth,
    ApiBody,
    ApiOperation,
    ApiResponse,
    ApiTags,
} from '@nestjs/swagger';
import { ErrorResponseDto } from '../common/dto/error-response.dto';

@ApiTags('Authentification')
@Controller('auth')
export class AuthController {
    constructor(private readonly authService: AuthService) { }

    @ApiOperation({ summary: 'Authentification utilisateur / admin, retourne Token JWT ' })
    @ApiBody({
        type: LoginDto,
        examples: {
            userLogin: {
                summary: 'Connexion utilisateur',
                value: {
                    email: 'alex.martin@example.com',
                    password: 'example-password',
                },
            },
        },
    })
    @ApiResponse({ status: 201, description: 'Authentification réussie' })
    @ApiResponse({ status: 400, type: ErrorResponseDto })
    @ApiResponse({ status: 401, type: ErrorResponseDto })
    @ApiResponse({ status: 404, type: ErrorResponseDto })
    @ApiResponse({ status: 429, type: ErrorResponseDto })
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
    @ApiResponse({ status: 200, description: 'Profil récupéré' })
    @ApiResponse({ status: 401, type: ErrorResponseDto })
    @ApiResponse({ status: 429, type: ErrorResponseDto })
    @UseGuards(JwtAuthGuard)
    @Get('profile')
    getProfile(@Request() req: ExpressRequest) {
        return req.user;
    }
}
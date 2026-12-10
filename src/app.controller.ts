import { Controller, Get } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';
import { ErrorResponseDto } from './common/dto/error-response.dto';
import { AppService } from './app.service';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @ApiResponse({ status: 200, description: 'API de collecte BIXI disponible' })
  @ApiResponse({ status: 429, type: ErrorResponseDto })
  @Get()
  getHello(): string {
    return this.appService.getHello();
  }
}

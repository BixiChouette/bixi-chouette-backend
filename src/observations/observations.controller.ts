import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ObservationsPageOptionsDto } from 'src/observations/dto/observations-page-options.dto';
import { PageDto } from 'src/common/pagination/dto/page.dto';
import { SilverTrip } from 'src/schemas/silver-trip.schema';
import { CreateObservationDto } from './dto/create-observation.dto';
import { UpdateObservationDto } from './dto/update-observation.dto';
import { ObservationsService } from './observations.service';
import { JwtAuthGuard } from 'src/common/guards/jwt.guard';
import { RolesGuard } from 'src/common/guards/roles.guard';
import {
    ApiBearerAuth,
    ApiOperation,
    ApiResponse,
    ApiTags,
} from '@nestjs/swagger';
import { ErrorResponseDto } from 'src/common/dto/error-response.dto';

@ApiTags('Observations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('observations')
export class ObservationsController {

    constructor(private readonly observationsService: ObservationsService) { }

    @ApiOperation({ summary: 'Création d\'une observation' })
    @ApiResponse({ status: 201, description: 'Observation créée' })
    @ApiResponse({ status: 400, type: ErrorResponseDto })
    @ApiResponse({ status: 401, type: ErrorResponseDto })
    @ApiResponse({ status: 403, type: ErrorResponseDto })
    @ApiResponse({ status: 429, type: ErrorResponseDto })
    @UseGuards(RolesGuard('admin'))
    @Post()
    createObservation(@Body() dto: CreateObservationDto): Promise<SilverTrip> {
        return this.observationsService.createObservation(dto)
    }

    @ApiOperation({ summary: 'Récupération d\'une observation par son ID' })
    @ApiResponse({ status: 200, description: 'Observation récupérée' })
    @ApiResponse({ status: 400, type: ErrorResponseDto })
    @ApiResponse({ status: 401, type: ErrorResponseDto })
    @ApiResponse({ status: 404, type: ErrorResponseDto })
    @ApiResponse({ status: 429, type: ErrorResponseDto })
    @Get(':id')
    findObservationById(@Param('id') id: string): Promise<SilverTrip> {
        return this.observationsService.findObservationById(id)
    }

    @ApiOperation({ summary: 'Récupération de toutes les observations' })
    @ApiResponse({ status: 200, description: 'Observations récupérées' })
    @ApiResponse({ status: 400, type: ErrorResponseDto })
    @ApiResponse({ status: 401, type: ErrorResponseDto })
    @ApiResponse({ status: 429, type: ErrorResponseDto })
    @Get()
    findAllObservations(@Body() dto: ObservationsPageOptionsDto): Promise<PageDto<SilverTrip>> {
        return this.observationsService.findAllObservations(dto)
    }

    @ApiOperation({ summary: 'Mise à jour d\'une observation' })
    @ApiResponse({ status: 200, description: 'Observation mise à jour' })
    @ApiResponse({ status: 400, type: ErrorResponseDto })
    @ApiResponse({ status: 401, type: ErrorResponseDto })
    @ApiResponse({ status: 403, type: ErrorResponseDto })
    @ApiResponse({ status: 404, type: ErrorResponseDto })
    @ApiResponse({ status: 429, type: ErrorResponseDto })
    @UseGuards(RolesGuard('admin'))
    @Patch(':id')
    updateObservation(@Param('id') id: string, @Body() dto: UpdateObservationDto): Promise<SilverTrip> {
        return this.observationsService.updateObservation(id, dto)
    }

    @ApiOperation({ summary: 'Suppression d\'une observation' })
    @ApiResponse({ status: 200, description: 'Observation supprimée' })
    @ApiResponse({ status: 400, type: ErrorResponseDto })
    @ApiResponse({ status: 401, type: ErrorResponseDto })
    @ApiResponse({ status: 403, type: ErrorResponseDto })
    @ApiResponse({ status: 404, type: ErrorResponseDto })
    @ApiResponse({ status: 429, type: ErrorResponseDto })
    @UseGuards(RolesGuard('admin'))
    @Delete(':id')
    removeObservation(@Param('id') id: string): Promise<SilverTrip> {
        return this.observationsService.removeObservation(id)
    }

}

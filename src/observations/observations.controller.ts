import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ObservationsPageOptionsDto } from 'src/observations/dto/observations-page-options.dto';
import { PageDto } from 'src/common/pagination/dto/page.dto';
import { SilverTrip } from 'src/schemas/silver-trip.schema';
import { CreateObservationDto } from './dto/create-observation.dto';
import { UpdateObservationDto } from './dto/update-observation.dto';
import { ObservationsService } from './observations.service';
import { JwtAuthGuard } from 'src/common/guards/jwt.guard';
import { RolesGuard } from 'src/common/guards/roles.guard';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

@ApiTags('Observations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('observations')
export class ObservationsController {

    constructor(private readonly observationsService: ObservationsService) { }

    @ApiOperation({ summary: 'Création d\'une observation' })
    @UseGuards(RolesGuard('admin'))
    @Post()
    createObservation(@Body() dto: CreateObservationDto): Promise<SilverTrip> {
        return this.observationsService.createObservation(dto)
    }

    @ApiOperation({ summary: 'Récupération d\'une observation par son ID' })
    @Get(':id')
    findObservationById(@Param('id') id: string): Promise<SilverTrip> {
        return this.observationsService.findObservationById(id)
    }

    @ApiOperation({ summary: 'Récupération de toutes les observations' })
    @Get()
    findAllObservations(@Body() dto: ObservationsPageOptionsDto): Promise<PageDto<SilverTrip>> {
        return this.observationsService.findAllObservations(dto)
    }

    @ApiOperation({ summary: 'Mise à jour d\'une observation' })
    @UseGuards(RolesGuard('admin'))
    @Patch(':id')
    updateObservation(@Param('id') id: string, @Body() dto: UpdateObservationDto): Promise<SilverTrip> {
        return this.observationsService.updateObservation(id, dto)
    }

    @ApiOperation({ summary: 'Suppression d\'une observation' })
    @UseGuards(RolesGuard('admin'))
    @Delete(':id')
    removeObservation(@Param('id') id: string): Promise<SilverTrip> {
        return this.observationsService.removeObservation(id)
    }

}

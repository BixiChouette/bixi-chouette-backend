import { Controller, Delete, Get, Patch, Post } from '@nestjs/common';
import { ObservationsPageOptionsDto } from 'src/common/pagination/dto/observations-page-options.dto';
import { PageDto } from 'src/common/pagination/dto/page.dto';
import { SilverTrip } from 'src/schemas/silver-trip.schema';
import { CreateObservationDto } from './dto/create-observation.dto';
import { UpdateObservationDto } from './dto/update-observation.dto';
import { ObservationsService } from './observations.service';

@Controller('observations')
export class ObservationsController {

    constructor(private readonly observationsService: ObservationsService) { }

    @Post()
    createObservation(dto: CreateObservationDto): Promise<SilverTrip> {
        return this.observationsService.createObservation(dto)
    }

    @Get(':id')
    findObservationById(id: string): Promise<SilverTrip> {
        return this.observationsService.findObservationById(id)
    }

    @Get()
    findAllObservations(dto: ObservationsPageOptionsDto): Promise<PageDto<SilverTrip>> {
        return this.observationsService.findAllObservations(dto)
    }

    @Patch()
    updateObservation(id: string, dto: UpdateObservationDto): Promise<SilverTrip> {
        return this.observationsService.updateObservation(id, dto)
    }

    @Delete()
    removeObservation(id: string): Promise<SilverTrip> {
        return this.observationsService.removeObservation(id)
    }

}

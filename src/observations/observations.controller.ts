import { Controller, Delete, Get, Patch, Post } from '@nestjs/common';
import { ObservationsService } from './observations.service';
import { SilverTrip } from 'src/schemas/silver-trip.schema';
import { CreateObservationDto } from './dto/create-observation.dto';
import { UpdateObservationDto } from './dto/update-observation.dto';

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
    findAllObservations(): Promise<SilverTrip[]> {
        return this.observationsService.findAllObservations()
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

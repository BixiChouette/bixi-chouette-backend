import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ObservationsPageOptionsDto } from '../observations/dto/observations-page-options.dto';
import { PageDto } from '../common/pagination/dto/page.dto';
import { paginate } from '../common/pagination/paginate';
import { SilverTrip } from '../schemas/silver-trip.schema';
import { CreateObservationDto } from './dto/create-observation.dto';
import { UpdateObservationDto } from './dto/update-observation.dto';

function findOrThrow(obs: SilverTrip | null) {
  if (!obs) throw new NotFoundException("Silver Observation doesn't exist");
  return obs;
}

@Injectable()
export class ObservationsService {
  constructor(
    @InjectModel(SilverTrip.name) private silverModel: Model<SilverTrip>,
  ) {}

  async createObservation(dto: CreateObservationDto): Promise<SilverTrip> {
    return await this.silverModel.create(dto);
  }

  async findObservationById(id: string): Promise<SilverTrip> {
    return findOrThrow(await this.silverModel.findById(id).exec());
  }

  async findAllObservations(
    dto: ObservationsPageOptionsDto,
  ): Promise<PageDto<SilverTrip>> {
    if (dto.startDate && dto.endDate && dto.startDate > dto.endDate) {
      throw new BadRequestException('startDate must be on or before endDate');
    }

    const allSilverObservations = await this.silverModel.find().exec();
    return paginate(allSilverObservations, dto);
  }

  async updateObservation(
    id: string,
    dto: UpdateObservationDto,
  ): Promise<SilverTrip> {
    return findOrThrow(
      await this.silverModel.findByIdAndUpdate(id, dto, {
        returnDocument: 'after',
        runValidators: true,
      }),
    );
  }

  async removeObservation(id: string): Promise<SilverTrip> {
    return findOrThrow(await this.silverModel.findByIdAndDelete(id).exec());
  }
}

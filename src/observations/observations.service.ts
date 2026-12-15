import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ObservationsPageOptionsDto } from '../observations/dto/observations-page-options.dto';
import { PageDto } from '../common/pagination/dto/page.dto';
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

    const { page, limit, startDate, endDate, ...champs } = dto;

    // Valeurs de secours : limit(0) dans MongoDB veut dire "aucune limite"
    const numero = page > 0 ? page : 1;
    const taille = limit > 0 ? limit : 10;

    // Filtres d'égalité exacte (les valeurs absentes ou vides sont ignorées, comme avant)
    const filtre: Record<string, unknown> = {};
    for (const [cle, valeur] of Object.entries(champs)) {
      if (valeur !== undefined && valeur !== '') {
        filtre[cle] = valeur;
      }
    }

    // Plage de dates sur start_time : bornes incluses, en UTC
    if (startDate || endDate) {
      const plage: { $gte?: Date; $lte?: Date } = {};
      if (startDate) plage.$gte = new Date(`${startDate}T00:00:00.000Z`);
      if (endDate) plage.$lte = new Date(`${endDate}T23:59:59.999Z`);
      filtre.start_time = plage;
    }

    // Sans filtre, estimatedDocumentCount() evite de parcourir toute la collection
    const sansFiltre = Object.keys(filtre).length === 0;

    // Le filtre, le tri (index start_time: -1) et la pagination se font dans MongoDB :
    // seule la page demandée est chargée en mémoire, pas toute la collection.
    const [data, totalItems] = await Promise.all([
      this.silverModel
        .find(filtre)
        .sort({ start_time: -1 })
        .skip((numero - 1) * taille)
        .limit(taille)
        .lean()
        .exec(),
      sansFiltre
        ? this.silverModel.estimatedDocumentCount().exec()
        : this.silverModel.countDocuments(filtre).exec(),
    ]);

    const totalPages = Math.ceil(totalItems / taille);

    return {
      data: data as unknown as SilverTrip[],
      pagination: {
        page: numero,
        limit: taille,
        totalItems,
        totalPages,
        hasNextPage: numero < totalPages,
      },
    };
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
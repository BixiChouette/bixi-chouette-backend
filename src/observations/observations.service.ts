import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import * as crypto from 'crypto';
import csv from 'csv-parser';
import * as fs from 'fs';
import { Model, QueryFilter } from 'mongoose';
import { ObservationsPageOptionsDto } from '../observations/dto/observations-page-options.dto';
import { PageDto } from '../common/pagination/dto/page.dto';
import { SilverTrip } from '../schemas/silver-trip.schema';
import { BronzeTrip } from '../schemas/bronze-trip.schema';
import { CreateObservationDto } from './dto/create-observation.dto';
import { UpdateObservationDto } from './dto/update-observation.dto';

const OBSERVATION_LIMIT = 100000;

function findOrThrow(obs: SilverTrip | null) {
  if (!obs) throw new NotFoundException("Silver Observation doesn't exist");
  return obs;
}

@Injectable()
export class ObservationsService {
  constructor(
    @InjectModel(BronzeTrip.name) private bronzeModel: Model<BronzeTrip>,
    @InjectModel(SilverTrip.name) private silverModel: Model<SilverTrip>,
  ) {}

  // Bronze

  async importCsv(cheminFichier: string, nomFichier: string) {
    console.log(`Importation continue de : ${nomFichier}`);

    if (!fs.existsSync(cheminFichier)) {
      console.error(`Fichier introuvable : ${cheminFichier}`);
      return;
    }

    const stream = fs.createReadStream(cheminFichier).pipe(csv());
    let paquet: any[] = [];
    let totalLus = 0;

    for await (const ligne of stream) {
      totalLus++;

      paquet.push({
        rawData: ligne,
        observation_hash: crypto
          .createHash('md5')
          .update(JSON.stringify(ligne))
          .digest('hex'),
        source_file: nomFichier,
        imported_at: new Date(),
      });

      // Insertion par lots de 5 000
      if (paquet.length >= 5000) {
        try {
          await this.bronzeModel.collection.insertMany(paquet, {
            ordered: false,
          });
        } catch (e) {
          // Ignore les doublons déjà présents
        }
        console.log(`Lignes lues : ${totalLus}`);
        paquet = [];
      }

      // Arrêt automatique dès qu'on a 100 000 observations
      if (totalLus >= OBSERVATION_LIMIT) {
        break;
      }
    }

    // Insérer le dernier lot restant
    if (paquet.length > 0) {
      try {
        await this.bronzeModel.collection.insertMany(paquet, {
          ordered: false,
        });
      } catch (e) {
        // Ignore les doublons
      }
    }

    console.log(`Terminé avec succès ! Total lignes lues : ${totalLus}`);
  }

  // Silver

  async createObservation(dto: CreateObservationDto): Promise<SilverTrip> {
    return await this.silverModel.create(dto);
  }

  async findObservationById(id: string): Promise<SilverTrip> {
    return findOrThrow(await this.silverModel.findById(id).exec());
  }

  async findAllObservations(
    dto: ObservationsPageOptionsDto,
  ): Promise<PageDto<SilverTrip>> {
    const filter = this.buildObservationFilter(dto);
    const page = dto.page ?? 1;
    const limit = dto.limit ?? 10;
    const skip = (page - 1) * limit;

    const [totalItems, data] = await Promise.all([
      this.silverModel.countDocuments(filter).exec(),
      this.silverModel
        .find(filter)
        .sort({ start_time: -1 })
        .skip(skip)
        .limit(limit)
        .exec(),
    ]);

    const totalPages = Math.ceil(totalItems / limit);

    return {
      data,
      pagination: {
        page,
        limit,
        totalItems,
        totalPages,
        hasNextPage: page < totalPages,
      },
    };
  }

  private buildObservationFilter(
    dto: ObservationsPageOptionsDto,
  ): QueryFilter<SilverTrip> {
    const filter: QueryFilter<SilverTrip> = {};

    const textFields = [
      'start_station',
      'start_arrondissement',
      'end_station',
      'end_arrondissement',
    ] as const;

    for (const field of textFields) {
      const raw = dto[field]?.trim();
      if (raw) {
        const escaped = raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        filter[field] = { $regex: escaped, $options: 'i' };
      }
    }

    if (dto.startDate || dto.endDate) {
      const start = dto.startDate ? new Date(dto.startDate) : undefined;
      const end = dto.endDate
        ? new Date(
            dto.endDate.length === 10
              ? `${dto.endDate}T23:59:59.999Z`
              : dto.endDate,
          )
        : undefined;

      if (start && end && start > end) {
        throw new BadRequestException(
          'La date de debut doit etre avant la date de fin',
        );
      }

      const timeRange: { $gte?: Date; $lte?: Date } = {};
      if (start) timeRange.$gte = start;
      if (end) timeRange.$lte = end;
      filter.start_time = timeRange;
    } else if (dto.start_time) {
      filter.start_time = dto.start_time;
    }

    if (dto.end_time) {
      filter.end_time = dto.end_time;
    }
    if (dto.duration !== undefined) {
      filter.duration = dto.duration;
    }

    return filter;
  }

  async updateObservation(
    id: string,
    dto: UpdateObservationDto,
  ): Promise<SilverTrip> {
    return findOrThrow(
      await this.silverModel.findByIdAndUpdate(id, dto, {
        returnDocument: 'after',
      }),
    );
  }

  async removeObservation(id: string): Promise<SilverTrip> {
    return findOrThrow(await this.silverModel.findByIdAndDelete(id).exec());
  }
}

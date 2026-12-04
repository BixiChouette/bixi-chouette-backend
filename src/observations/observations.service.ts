import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import * as crypto from 'crypto';
import csv from 'csv-parser';
import * as fs from 'fs';
import { Model } from 'mongoose';
import { ObservationsPageOptionsDto } from 'src/common/pagination/dto/observations-page-options.dto';
import { PageDto } from 'src/common/pagination/dto/page.dto';
import { SilverTrip } from 'src/schemas/silver-trip.schema';
import { BronzeTrip } from '../schemas/bronze-trip.schema';
import { CreateObservationDto } from './dto/create-observation.dto';
import { UpdateObservationDto } from './dto/update-observation.dto';

const OBSERVATION_LIMIT = 100000

function findOrThrow(obs: SilverTrip | null) {
  if (!obs) throw new NotFoundException('Silver Observation doesn\'t exist')
  return obs
}

@Injectable()
export class ObservationsService {
  constructor(
    @InjectModel(BronzeTrip.name) private bronzeModel: Model<BronzeTrip>,
    @InjectModel(SilverTrip.name) private silverModel: Model<SilverTrip>,
  ) { }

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
    return await this.silverModel.create(dto)
  }

  async findObservationById(id: string): Promise<SilverTrip> {
    return findOrThrow(await this.silverModel.findById(id).exec())
  }

  async findAllObservations(dto: ObservationsPageOptionsDto): Promise<PageDto<SilverTrip>> {
    const allObs = await this.silverModel.find().exec()
    const { page, limit, ...dtoFilters } = dto || {};

    const filteredObs = dtoFilters
      ? allObs.filter((obs) =>
        Object.entries(dtoFilters).every(([key, value]) => {
          if (value === undefined) {
            return true
          }
          return obs[key] === value
        }),
      )
      : allObs;

    const start = (page - 1) * limit;

    return {
      data: filteredObs.slice(start, start + limit),
      pagination: {
        page: page,
        limit: limit,
        totalItems: filteredObs.length,
        totalPages: Math.ceil(filteredObs.length / dto.limit),
      },
    };
  }

  async updateObservation(id: string, dto: UpdateObservationDto): Promise<SilverTrip> {
    return findOrThrow(await this.silverModel.findByIdAndUpdate(id, dto, { returnDocument: 'after' }))
  }

  async removeObservation(id: string): Promise<SilverTrip> {
    return findOrThrow(await this.silverModel.findByIdAndDelete(id).exec())
  }

}

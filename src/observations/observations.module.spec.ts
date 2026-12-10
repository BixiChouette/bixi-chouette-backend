import { Injectable } from '@nestjs/common';
import { MongooseModule, getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { Model } from 'mongoose';
import { BronzeTrip } from '../schemas/bronze-trip.schema';
import { ObservationsController } from './observations.controller';
import { ObservationsModule } from './observations.module';
import { ObservationsService } from './observations.service';

@Injectable()
class ConsumerService {
    constructor(public readonly observationsService: ObservationsService) { }
}

describe('ObservationsModule', () => {
    let moduleRef: TestingModule;

    beforeAll(async () => {
        const uri = process.env.MONGODB_URI;
        if (!uri) {
            throw new Error('MONGODB_URI is not set');
        }

        moduleRef = await Test.createTestingModule({
            imports: [
                MongooseModule.forRoot(uri),
                ObservationsModule
            ],
            providers: [ConsumerService]
        }).compile();
    }, 15000);

    afterAll(async () => {
        await moduleRef.close();
    }, 15000);

    it('compiles and is defined', () => {
        expect(moduleRef.get(ObservationsModule)).toBeDefined();
    }, 15000);

    it('registers ObservationsController', () => {
        expect(moduleRef.get(ObservationsController)).toBeInstanceOf(ObservationsController);
    }, 15000);

    it('registers ObservationsService', () => {
        expect(moduleRef.get(ObservationsService)).toBeInstanceOf(ObservationsService);
    }, 15000);

    it('registers the BronzeTrip model through forFeature', () => {
        const model = moduleRef.get<Model<BronzeTrip>>(getModelToken(BronzeTrip.name));

        expect(model).toBeDefined();
        expect(model.collection.name).toBe('bronze_trips');
    }, 15000);

    it('injects the BronzeTrip model into ObservationsService', () => {
        const service = moduleRef.get(ObservationsService);
        const model = moduleRef.get<Model<BronzeTrip>>(getModelToken(BronzeTrip.name));

        expect((service as any).bronzeModel).toBe(model);
    }, 15000);

    it('exports ObservationsService to modules that import ObservationsModule', async () => {
        const uri = process.env.MONGODB_URI as string;

        const consumerRef = await Test.createTestingModule({
            imports: [MongooseModule.forRoot(uri), ObservationsModule],
            providers: [ConsumerService],
        }).compile();

        const consumer = consumerRef.get(ConsumerService);
        expect(consumer.observationsService).toBeInstanceOf(ObservationsService);

        await consumerRef.close();
    }, 15000);
});
import { INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { Connection } from 'mongoose';
import { AppController } from './app.controller';
import { AppModule } from './app.module';
import { AppService } from './app.service';

describe('AppModule', () => {
    let moduleRef: TestingModule;
    let app: INestApplication;

    beforeAll(async () => {
        if (!process.env.MONGODB_URI) {
            throw new Error('MONGODB_URI is not set');
        }

        moduleRef = await Test.createTestingModule({
            imports: [AppModule],
        }).compile();

        app = moduleRef.createNestApplication();
        await app.init();
    }, 15000);

    afterAll(async () => {
        await app.close();
    }, 15000);

    it('compiles the whole module graph', () => {
        expect(moduleRef.get(AppModule)).toBeDefined();
    }, 15000);

    it('registers AppController and AppService', () => {
        expect(moduleRef.get(AppController)).toBeInstanceOf(AppController);
        expect(moduleRef.get(AppService)).toBeInstanceOf(AppService);
    }, 15000);

    it('connects Mongoose using the configured database uri', () => {
        const connection = moduleRef.get<Connection>(getConnectionToken());

        expect(connection.readyState).toBe(1);
    }, 15000);
});
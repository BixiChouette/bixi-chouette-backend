import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from "@nestjs/common";
import request from 'supertest';
import { AppModule } from "../src/app.module";

describe('Rate Limiting', () => {
    let app: INestApplication;

    beforeEach(async () => {
        const moduleFixture: TestingModule = await Test.createTestingModule({
            imports: [AppModule],
        }).compile();

        app = moduleFixture.createNestApplication();
        await app.init();
    }, 15000);

    afterEach(async () => {
        await app.close();
    }, 15000);

    it('should return 429 after limit is exceeded', async () => {
        const limit = 100;
        for (let i = 0; i < limit; i++) {
            await request(app.getHttpServer())
                .get("/")
                .expect(200);
        }

        const res = await request(app.getHttpServer())
            .get("/")
            .expect(429);

        expect(res.body.message).toContain('ThrottlerException');
    }, 60000);
});
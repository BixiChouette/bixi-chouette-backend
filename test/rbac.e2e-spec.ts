import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import { Model } from 'mongoose';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { SilverTrip } from '../src/schemas/silver-trip.schema';
import { User } from '../src/schemas/user.schema';

type Method = 'get' | 'post' | 'patch' | 'delete';

describe('RBAC (e2e)', () => {
    let app: INestApplication;
    let userModel: Model<User>;
    let silverModel: Model<SilverTrip>;

    let userToken: string;
    let adminToken: string;

    const password = 'RbacTestPassword123!';
    const userEmail = 'rbac-user@example.com';
    const adminEmail = 'rbac-admin@example.com';

    // ObjectId valide mais inexistant : le guard décide avant que le service cherche quoi que ce soit
    const unknownId = '64b7f1c2e4b0a1a2b3c4d5e6';

    const createdObservationIds: string[] = [];

    // Ces tests vérifient l'AUTORISATION seulement : "permis" = ni 401 ni 403.
    // Le résultat métier (404, 400, 201...) n'est pas l'objet de ce fichier.
    const expectAllowed = (status: number) => {
        expect(status).not.toBe(401);
        expect(status).not.toBe(403);
    };

    const call = (method: Method, url: string, token?: string) => {
        const req = request(app.getHttpServer())[method](url);
        return token ? req.set('Authorization', `Bearer ${token}`) : req;
    };

    const login = async (email: string) => {
        const res = await request(app.getHttpServer())
            .post('/auth/login')
            .send({ email, password })
            .expect(201);
        return res.body.access_token as string;
    };

    const validObservation = () => ({
        start_station: 'RBAC test start',
        end_station: 'RBAC test end',
        start_time: new Date().toISOString(),
        end_time: new Date().toISOString(),
        duration: 600,
    });

    beforeAll(async () => {
        const moduleFixture = await Test.createTestingModule({
            imports: [AppModule],
        }).compile();

        app = moduleFixture.createNestApplication();
        await app.init();

        userModel = moduleFixture.get<Model<User>>(getModelToken(User.name), { strict: false });
        silverModel = moduleFixture.get<Model<SilverTrip>>(getModelToken(SilverTrip.name), { strict: false });

        // Deux vrais utilisateurs en base : le token vient du vrai endpoint de login
        await userModel.deleteMany({ email: { $in: [userEmail, adminEmail] } });
        const hash = await bcrypt.hash(password, 10);
        await userModel.create([
            { email: userEmail, password: hash, isAdmin: false },
            { email: adminEmail, password: hash, isAdmin: true },
        ]);

        userToken = await login(userEmail);
        adminToken = await login(adminEmail);
    }, 30000);

    afterAll(async () => {
        await silverModel.deleteMany({ _id: { $in: createdObservationIds } });
        await userModel.deleteMany({ email: { $in: [userEmail, adminEmail] } });
        await app.close();
    }, 15000);

    describe('anonymous (no token)', () => {
        it.each<[string, Method, string]>([
            ['GET /observations', 'get', '/observations'],
            ['GET /observations/:id', 'get', `/observations/${unknownId}`],
            ['POST /observations', 'post', '/observations'],
            ['PATCH /observations/:id', 'patch', `/observations/${unknownId}`],
            ['DELETE /observations/:id', 'delete', `/observations/${unknownId}`],
            ['GET /auth/profile', 'get', '/auth/profile'],
        ])('%s returns 401', async (_label, method, url) => {
            const res = await call(method, url);

            expect(res.status).toBe(401);
        }, 15000);
    });

    describe('invalid tokens', () => {
        it('rejects a malformed token', async () => {
            const res = await call('delete', `/observations/${unknownId}`, 'not.a.valid.token');

            expect(res.status).toBe(401);
        }, 15000);

        it('rejects a forged admin token signed with another secret', async () => {
            const forged = new JwtService({ secret: 'not-the-real-secret' }).sign({
                sub: 'forged-id',
                email: adminEmail,
                isAdmin: true,
            });

            const res = await call('delete', `/observations/${unknownId}`, forged);

            expect(res.status).toBe(401);
        }, 15000);
    });

    describe('regular user (isAdmin: false)', () => {
        it('can read an observation by id', async () => {
            const res = await call('get', `/observations/${unknownId}`, userToken);

            expectAllowed(res.status);
        }, 15000);

        it('can read their own profile', async () => {
            const res = await call('get', '/auth/profile', userToken).expect(200);

            expect(res.body).toMatchObject({ email: userEmail, isAdmin: false });
        }, 15000);

        it.each<[string, Method, string]>([
            ['POST /observations', 'post', '/observations'],
            ['PATCH /observations/:id', 'patch', `/observations/${unknownId}`],
            ['DELETE /observations/:id', 'delete', `/observations/${unknownId}`],
        ])('%s returns 403', async (_label, method, url) => {
            const res = await call(method, url, userToken).send(validObservation());

            expect(res.status).toBe(403);
        }, 15000);
    });

    describe('admin (isAdmin: true)', () => {
        it('can read an observation by id', async () => {
            const res = await call('get', `/observations/${unknownId}`, adminToken);

            expectAllowed(res.status);
        }, 15000);

        it('can read their own profile', async () => {
            const res = await call('get', '/auth/profile', adminToken).expect(200);

            expect(res.body).toMatchObject({ email: adminEmail, isAdmin: true });
        }, 15000);

        it('can create an observation (POST)', async () => {
            const res = await call('post', '/observations', adminToken).send(validObservation());

            expectAllowed(res.status);

            // Nettoyage : on garde l'id pour le supprimer dans afterAll
            if (res.status === 201 && res.body._id) {
                createdObservationIds.push(res.body._id);
            }
        }, 15000);

        it('can update an observation (PATCH)', async () => {
            const res = await call('patch', `/observations/${unknownId}`, adminToken).send({
                duration: 700,
            });

            expectAllowed(res.status);
        }, 15000);

        it('can delete an observation (DELETE)', async () => {
            const res = await call('delete', `/observations/${unknownId}`, adminToken);

            expectAllowed(res.status);
        }, 15000);
    });
});
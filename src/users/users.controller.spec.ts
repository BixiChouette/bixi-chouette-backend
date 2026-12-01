import { Test, TestingModule } from '@nestjs/testing';
import { HttpStatus, INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { MongooseModule } from '@nestjs/mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import * as bcrypt from 'bcryptjs';
import { UsersModule } from '../users/users.module';
import { CreateUserDto } from '../users/dto/create-user.dto';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { beforeEach } from 'node:test';
import { FindUserDto } from './dto/find-user.dto';

describe('UsersController', () => {
    let userController: UsersController;

    beforeAll(async () => {
        const app: TestingModule = await Test.createTestingModule({
            controllers: [UsersController],
            providers: [UsersService],
        }).compile();

        userController = app.get<UsersController>(UsersController);
    });

    it('POST /users creates a user with a hashed password', async () => {
        const plainPassword = 'SuperSecretPassword123!';
        const payload: CreateUserDto = {
            email: 'alice@example.com',
            password: plainPassword,
        } as CreateUserDto;

        const res = await userController.createUser(payload);

        expect(res.email).toBe('alice@example.com');
        expect(res.password).toBeDefined();
        expect(res.password).not.toBe(plainPassword);
        expect(await bcrypt.compare(plainPassword, res.password)).toBe(true);
        expect(res.isAdmin).toBe(false);
    });

    it('GET /users returns an existing user', async () => {
        const payload: CreateUserDto = {
            email: 'alice@example.com'
        } as FindUserDto;
        const res = await userController.findOneUserById({"email": 'alice@example.com'});

        expect(res.body.email).toBe('alice@example.com');
    });

    it('GET /users returns 404 when user does not exist', async () => {
        const res = await request(app.getHttpServer())
            .get('/test-users/by-email')
            .query({ email: 'missing@example.com' })
            .expect(HttpStatus.NOT_FOUND);

        expect(res.body.message).toBe('User doesnt exist');
    });
});
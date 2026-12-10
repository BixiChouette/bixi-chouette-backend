import { Injectable } from '@nestjs/common';
import { MongooseModule, getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { Model } from 'mongoose';
import { User } from '../schemas/user.schema';
import { UsersController } from './users.controller';
import { UsersModule } from './users.module';
import { UsersService } from './users.service';

@Injectable()
class ConsumerService {
    constructor(public readonly usersService: UsersService) { }
}

describe('UsersModule', () => {
    let moduleRef: TestingModule;

    beforeAll(async () => {
        const uri = process.env.MONGODB_URI;
        if (!uri) {
            throw new Error('MONGODB_URI is not set');
        }

        moduleRef = await Test.createTestingModule({
            imports: [
                MongooseModule.forRoot(uri), 
                UsersModule
            ],
            providers: [ConsumerService]
        }).compile();
    }, 15000);

    afterAll(async () => {
        await moduleRef.close();
    }, 15000);

    it('compiles and is defined', () => {
        expect(moduleRef.get(UsersModule)).toBeDefined();
    }, 15000);

    it('registers UsersController', () => {
        expect(moduleRef.get(UsersController)).toBeInstanceOf(UsersController);
    }, 15000);

    it('registers UsersService', () => {
        expect(moduleRef.get(UsersService)).toBeInstanceOf(UsersService);
    }, 15000);

    it('registers the User model through forFeature', () => {
        const model = moduleRef.get<Model<User>>(getModelToken(User.name));

        expect(model).toBeDefined();
        expect(model.collection.name).toBe('users');
    }, 15000);

    it('wires the same UsersService instance into the controller', () => {
        const controller = moduleRef.get(UsersController);
        const service = moduleRef.get(UsersService);

        expect((controller as any).usersService).toBe(service);
    }, 15000);

    it('exports UsersService to modules that import UsersModule', async () => {
        const uri = process.env.MONGODB_URI as string;

        const consumerRef = await Test.createTestingModule({
            imports: [MongooseModule.forRoot(uri), UsersModule],
            providers: [ConsumerService],
        }).compile();

        const consumer = moduleRef.get(ConsumerService);
        expect(consumer.usersService).toBeInstanceOf(UsersService);

        await consumerRef.close();
    }, 15000);
});
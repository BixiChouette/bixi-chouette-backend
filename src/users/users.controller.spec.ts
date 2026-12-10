import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { MongooseModule, getModelToken } from '@nestjs/mongoose';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from '@jest/globals';
import * as bcrypt from 'bcryptjs';
import { Model } from 'mongoose';
import { CreateUserDto } from './dto/create-user.dto';
import { FindUserDto } from './dto/find-user.dto';
import { User, UserSchema } from '../schemas/user.schema';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

describe('UsersController', () => {
    let moduleRef: TestingModule;
    let userController: UsersController;
    let userModel: Model<User>;

    beforeAll(async () => {
        const uri = process.env.MONGODB_URI;
        if (!uri) {
            throw new Error('MONGODB_URI is not set');
        }

        moduleRef = await Test.createTestingModule({
            imports: [
                MongooseModule.forRoot(uri, { dbName: 'bixi_chouette_test_auth' }),
                MongooseModule.forFeature([{ name: User.name, schema: UserSchema }]),
            ],
            controllers: [UsersController],
            providers: [UsersService],
        }).compile();

        userController = moduleRef.get(UsersController);
        userModel = moduleRef.get<Model<User>>(getModelToken(User.name));
    }, 15000);

    // beforeEach(async () => {
    //     await userModel.deleteMany({});
    // });

    afterAll(async () => {
        await userModel.deleteMany({});
        await userModel.db.dropDatabase();
        await moduleRef.close();
    }, 15000);

    describe('createUser()', () => {
        it('POST /users creates a user with a hashed password', async () => {
            const plainPassword = 'SuperSecretPassword123!';
            const payload: CreateUserDto = {
                email: 'bob@example.com',
                password: plainPassword,
            } as CreateUserDto;

            const res = await userController.createUser(payload);

            expect(res.email).toBe('bob@example.com');
            expect(res.password).toBeDefined();
            expect(res.password).not.toBe(plainPassword);
            expect(await bcrypt.compare(plainPassword, res.password)).toBe(true);
            expect(res.isAdmin).toBe(false);
        }, 15000);
    });

    describe('findOneUserById()', () => {
        it('GET /users returns an existing user', async () => {
            await userController.createUser({
                email: 'alice@example.com',
                password: 'SuperSecretPassword123!',
            } as CreateUserDto);

            const payload: FindUserDto = { email: 'alice@example.com' };
            const res = await userController.findOneUserById(payload);

            expect(res.email).toBe('alice@example.com');
        }, 15000);

        it('GET /users throws NotFoundException when user does not exist', async () => {
            const payload: FindUserDto = { email: 'not_found@example.com' };

            await expect(userController.findOneUserById(payload)).rejects.toThrow(NotFoundException);
            await expect(userController.findOneUserById(payload)).rejects.toThrow('User doesnt exist');
        }, 15000);
    });

});
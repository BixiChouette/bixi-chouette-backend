import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { MongooseModule, getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from '@jest/globals';
import * as bcrypt from 'bcryptjs';
import { Model } from 'mongoose';
import { User, UserDocument, UserSchema } from '../schemas/user.schema';
import { UsersService } from '../users/users.service';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { Payload } from './model/payload.model';

describe('AuthController', () => {
    let moduleRef: TestingModule;
    let authController: AuthController;
    let userModel: Model<User>;
    let jwtService: JwtService;
    let savedUser: UserDocument;

    const email = 'alice@example.com';
    const password = 'SuperSecretPassword123!';

    beforeAll(async () => {
        const uri = process.env.MONGODB_URI;
        if (!uri) {
            throw new Error('MONGODB_URI is not set');
        }

        moduleRef = await Test.createTestingModule({
            imports: [
                MongooseModule.forRoot(uri, { dbName: 'test_auth_controller' }),
                MongooseModule.forFeature([{ name: User.name, schema: UserSchema }]),
                JwtModule.register({ secret: 'test-secret' }),
            ],
            controllers: [AuthController],
            providers: [AuthService, UsersService],
        }).compile();

        authController = moduleRef.get(AuthController);
        userModel = moduleRef.get<Model<User>>(getModelToken(User.name));
        jwtService = moduleRef.get(JwtService);
    });

    beforeEach(async () => {
        await userModel.deleteMany({});
        savedUser = await userModel.create({
            email,
            password: await bcrypt.hash(password, 10),
        });
    });

    afterAll(async () => {
        await userModel.deleteMany({});
        await moduleRef.close();
    });

    describe('login()', () => {
        it('POST /auth/login returns a JWT for valid credentials', async () => {
            const res = await authController.login({ email, password } as LoginDto);

            expect(res.access_token).toEqual(expect.any(String));

            const payload = jwtService.verify<Payload>(res.access_token);
            expect(payload.sub).toBe(savedUser.id);
            expect(payload.email).toBe(email);
            expect(payload.isAdmin).toBe(false);
        });

        it('POST /auth/login throws UnauthorizedException when the password is wrong', async () => {
            const payload = { email, password: 'wrong-password' } as LoginDto;

            await expect(authController.login(payload)).rejects.toThrow(UnauthorizedException);
            await expect(authController.login(payload)).rejects.toThrow('Invalid password');
        });

        it('POST /auth/login throws NotFoundException when the user does not exist', async () => {
            const payload = { email: 'not_found@example.com', password } as LoginDto;

            await expect(authController.login(payload)).rejects.toThrow(NotFoundException);
        });
    });

    describe('getProfile()', () => {
        it('GET /auth/profile returns the user attached to the request', () => {
            const req = { user: { userId: savedUser.id, email, isAdmin: false } };

            expect(authController.getProfile(req as any)).toEqual(req.user);
        });
    });
});
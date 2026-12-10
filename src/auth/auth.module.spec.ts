import { ConfigModule } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { UsersService } from '../users/users.service';
import { AuthController } from './auth.controller';
import { AuthModule } from './auth.module';
import { AuthService } from './auth.service';
import { JwtStrategy } from './jwt.strategy';

describe('AuthModule', () => {
    let moduleRef: TestingModule;

    beforeAll(async () => {
        const uri = process.env.MONGODB_URI;
        if (!uri) {
            throw new Error('MONGODB_URI is not set');
        }

        // AuthModule lit ces variables avec ConfigService.getOrThrow
        process.env.JWT_SECRET ??= 'test-secret';
        process.env.EXPIRES_IN ??= '1h';

        moduleRef = await Test.createTestingModule({
            imports: [
                // ConfigModule global requis par JwtModule.registerAsync et JwtStrategy
                ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
                MongooseModule.forRoot(uri),
                AuthModule,
            ],
        }).compile();
    }, 15000);

    afterAll(async () => {
        await moduleRef.close();
    }, 15000);

    it('compiles and is defined', () => {
        expect(moduleRef.get(AuthModule)).toBeDefined();
    }, 15000);

    it('registers AuthController', () => {
        expect(moduleRef.get(AuthController)).toBeInstanceOf(AuthController);
    }, 15000);

    it('registers AuthService', () => {
        expect(moduleRef.get(AuthService)).toBeInstanceOf(AuthService);
    }, 15000);

    it('registers JwtStrategy', () => {
        expect(moduleRef.get(JwtStrategy)).toBeInstanceOf(JwtStrategy);
    }, 15000);

    it('wires the same AuthService instance into the controller', () => {
        const controller = moduleRef.get(AuthController);
        const service = moduleRef.get(AuthService);

        expect((controller as any).authService).toBe(service);
    }, 15000);

    it('imports UsersModule and injects its UsersService into AuthService', () => {
        const service = moduleRef.get(AuthService);
        const usersService = moduleRef.get(UsersService);

        expect((service as any).usersService).toBe(usersService);
    }, 15000);

    it('configures JwtService with the secret and expiry from the config', () => {
        const jwtService = moduleRef.get(JwtService);

        const token = jwtService.sign({ sub: '1' });
        const decoded = jwtService.verify<{ sub: string; exp?: number }>(token);

        expect(decoded.sub).toBe('1');
        expect(decoded.exp).toBeDefined();
    }, 15000);
});
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { UserDocument } from 'src/schemas/user.schema';
import { UsersService } from 'src/users/users.service';
import { Payload } from './model/payload.model';
import { Request } from 'express';

@Injectable()
export class AuthService {
    constructor(
        private readonly jwtService: JwtService,
        private readonly usersService: UsersService,
    ) { }

    // Valider un utilisateur
    async validateUser(email: string, password: string): Promise<any> {
        const user = await this.usersService.findOneUserByEmail({ email: email });

        if (!(await bcrypt.compare(password, user.password))) {
            throw new UnauthorizedException('Invalid password');
        }

        return user;
    }

    // Générer un JWT
    async login(user: UserDocument) {
        const payload: Payload = {
            sub: user.id,
            email: user.email,
            isAdmin: user.isAdmin,
        };
        return { access_token: this.jwtService.sign(payload) };
    }

    // getProfile(req: Request) {
    //     const user: User = req.user

    //     return req.user?.email ?? 'No one is logged in';
    // }
}

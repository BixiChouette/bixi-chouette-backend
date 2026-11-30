import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateUserDto } from './dto/create-user.dto';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User } from './entities/user.entity';
import * as bcrypt from 'bcryptjs';

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name) private userModel: Model<User>,
  ) { }

  async createUser(dto: CreateUserDto) {
    const user = await this.userModel.create({
      ...dto,
      password: await bcrypt.hash(dto.password, 10),
    });

    return user;
  }

  async findOneUserByEmail(email: string) {
    const user = await this.userModel.findOne({ email }).exec();

    if (!user) throw new NotFoundException('User doesnt exist');

    return user;
  }
}

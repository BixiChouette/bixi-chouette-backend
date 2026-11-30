import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcryptjs';
import { Model } from 'mongoose';
import { CreateUserDto } from './dto/create-user.dto';
import { FindUserDto } from './dto/find-user.dto';
import { User } from './entities/user.entity';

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

  async findOneUserByEmail(dto: FindUserDto) {
    const user = await this.userModel.findOne({ email: dto.email }).exec();

    if (!user) throw new NotFoundException('User doesnt exist');

    return user;
  }
}

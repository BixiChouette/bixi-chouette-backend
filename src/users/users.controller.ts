import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { CreateUserDto } from './dto/create-user.dto';
import { FindUserDto } from './dto/find-user.dto';
import { UsersService } from './users.service';
import { RolesGuard } from '../common/guards/roles.guard';
import { JwtAuthGuard } from '../common/guards/jwt.guard';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

@ApiTags('Users')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) { }

  @ApiOperation({ summary: 'Création d\'un utilisateur' })
  @Post()
  createUser(@Body() dto: CreateUserDto) {
    return this.usersService.createUser(dto);
  }
  
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Récupération d\'un utilisateur par son email' })
  @UseGuards(JwtAuthGuard, RolesGuard('admin'))
  @Get()
  findOneUserById(@Body() dto: FindUserDto) {
    return this.usersService.findOneUserByEmail(dto);
  }
}

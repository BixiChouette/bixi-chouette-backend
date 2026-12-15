import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsEmail, IsNotEmpty } from 'class-validator';

export class FindUserDto {
  @ApiProperty({ format: 'email', example: 'alex.martin@example.com' })
  @IsString()
  @IsEmail()
  @IsNotEmpty()
  email!: string;
}

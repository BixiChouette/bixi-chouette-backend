import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

export class LoginDto {
    @ApiProperty({ format: 'email', example: 'alex.martin@example.com' })
    @IsString()
    @IsEmail()
    @IsNotEmpty()
    email!: string;

    @ApiProperty({ example: 'example-password' })
    @IsString()
    @IsNotEmpty()
    password!: string;
}
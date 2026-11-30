import { IsString, IsEmail, IsNotEmpty } from "class-validator";

export class FindUserDto {
    @IsString()
    @IsEmail()
    @IsNotEmpty()
    email!: string;
}

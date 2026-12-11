import { IsDate, IsNotEmpty, IsNumber, IsOptional, IsString } from "class-validator";

export class CreateObservationDto {
    @IsString()
    @IsNotEmpty()
    start_station!: string;

    @IsString()
    @IsOptional()
    start_arrondissement?: string;

    @IsString()
    @IsNotEmpty()
    end_station!: string;

    @IsString()
    @IsOptional()
    end_arrondissement?: string;

    @IsDate()
    @IsNotEmpty()
    start_time!: Date;

    @IsDate()
    @IsNotEmpty()
    end_time!: Date;

    @IsNumber()
    @IsNotEmpty()
    duration!: number;
}

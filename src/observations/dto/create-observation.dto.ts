import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
    IsDate,
    IsNotEmpty,
    IsNumber,
    IsOptional,
    IsString,
    Min,
} from "class-validator";

export class CreateObservationDto {
    @ApiProperty({ example: 'Métro Mont-Royal (Rivard)' })
    @IsString()
    @IsNotEmpty()
    start_station!: string;

    @ApiPropertyOptional({ example: 'Le Plateau-Mont-Royal' })
    @IsString()
    @IsOptional()
    start_arrondissement?: string;

    @ApiProperty({ example: 'Parc La Fontaine' })
    @IsString()
    @IsNotEmpty()
    end_station!: string;

    @ApiPropertyOptional({ example: 'Le Plateau-Mont-Royal' })
    @IsString()
    @IsOptional()
    end_arrondissement?: string;

    @ApiProperty({ type: String, format: 'date-time', example: '2025-05-15T08:15:00.000Z' })
    @IsDate()
    @IsNotEmpty()
    start_time!: Date;

    @ApiProperty({ type: String, format: 'date-time', example: '2025-05-15T08:29:00.000Z' })
    @IsDate()
    @IsNotEmpty()
    end_time!: Date;

    @ApiProperty({ minimum: 0, example: 840, description: 'Trip duration in seconds' })
    @IsNumber()
    @IsNotEmpty()
    @Min(0)
    duration!: number;
}

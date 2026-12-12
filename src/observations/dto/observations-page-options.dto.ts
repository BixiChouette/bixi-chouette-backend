import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsInt,
  Matches,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { PageOptionsDto } from '../../common/pagination/dto/page-options.dto.js';

export class ObservationsPageOptionsDto extends PageOptionsDto {
  @ApiPropertyOptional({ example: 'Métro Mont-Royal (Rivard)' })
  @IsString()
  @IsOptional()
  readonly start_station?: string;

  @ApiPropertyOptional({ example: 'Le Plateau-Mont-Royal' })
  @IsString()
  @IsOptional()
  readonly start_arrondissement?: string;

  @ApiPropertyOptional({ example: 'Parc La Fontaine' })
  @IsString()
  @IsOptional()
  readonly end_station?: string;

  @ApiPropertyOptional({ example: 'Le Plateau-Mont-Royal' })
  @IsString()
  @IsOptional()
  readonly end_arrondissement?: string;

  @ApiPropertyOptional({
    type: String,
    format: 'date',
    example: '2025-05-15',
    description: 'Inclusive start date in UTC',
  })
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsOptional()
  readonly startDate?: string;

  @ApiPropertyOptional({
    type: String,
    format: 'date',
    example: '2025-05-15',
    description: 'Inclusive end date in UTC',
  })
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsOptional()
  readonly endDate?: string;

  @ApiPropertyOptional({
    minimum: 0,
    example: 840,
    description: 'Trip duration in seconds',
  })
  @IsInt()
  @IsOptional()
  @Min(0)
  readonly duration?: number;
}

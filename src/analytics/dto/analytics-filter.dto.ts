import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  Max,
  Min,
} from 'class-validator';

// Parametres optionnels recus dans l'URL pour filtrer et paginer
export class AnalyticsFilterDto {
  // Date de debut (ex: 2025-05-01)
  @ApiPropertyOptional({ type: String, format: 'date', example: '2025-05-01' })
  @IsOptional()
  @IsDateString({}, { message: 'startDate doit etre une date valide' })
  startDate?: string;

  // Date de fin (ex: 2025-05-31)
  @ApiPropertyOptional({ type: String, format: 'date', example: '2025-05-31' })
  @IsOptional()
  @IsDateString({}, { message: 'endDate doit etre une date valide' })
  endDate?: string;

  // Permet de filtrer pour un seul graphique
  @ApiPropertyOptional({
    enum: [
      'top_arrondissements',
      'utilisation_par_heure',
      'top_destinations',
      'utilisation_par_mois',
    ],
  })
  @IsOptional()
  @IsIn([
    'top_arrondissements',
    'utilisation_par_heure',
    'top_destinations',
    'utilisation_par_mois',
  ])
  category?: string;

  // Page demandee (1 par defaut)
  @ApiPropertyOptional({ minimum: 1, default: 1, example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  // Nombre de graphiques par page
  @ApiPropertyOptional({ minimum: 1, maximum: 20, default: 4, example: 4 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  limit?: number;
}

import { Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

// Liste des graphiques disponibles dans la couche Gold
export const CATEGORIES_ANALYTICS = [
  'top_arrondissements',
  'utilisation_par_heure',
  'top_destinations',
  'utilisation_par_mois',
] as const;

// Parametres optionnels recus dans l'URL pour filtrer ou paginer les statistiques
export class AnalyticsFilterDto {
  // Date de debut de recherche (ex: 2025-05-01)
  @IsOptional()
  @IsDateString({}, { message: 'startDate doit etre une date valide' })
  startDate?: string;

  // Date de fin de recherche (ex: 2025-05-31)
  @IsOptional()
  @IsDateString({}, { message: 'endDate doit etre une date valide' })
  endDate?: string;

  // Permet aussi de filtrer directement par periode (ex: "all" ou "2025-05")
  @IsOptional()
  @IsString()
  period?: string;

  // Permet de choisir un seul graphique au lieu des 4
  @IsOptional()
  @IsIn(CATEGORIES_ANALYTICS, {
    message: 'category doit etre une categorie Gold valide',
  })
  category?: string;

  // Numero de la page demandee (commence a 1)
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  // Nombre maximum de graphiques a renvoyer par page
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  limit?: number;
}

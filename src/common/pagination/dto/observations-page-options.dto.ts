import { IsOptional } from 'class-validator';
import { PageOptionsDto } from './page-options.dto.js';

export class ObservationsPageOptionsDto extends PageOptionsDto {
  @IsOptional()
  readonly start_station?: string;

  @IsOptional()
  readonly start_arrondissement?: string;

  @IsOptional()
  readonly end_station?: string;

  @IsOptional()
  readonly end_arrondissement?: string;

  @IsOptional()
  readonly start_time?: Date;

  @IsOptional()
  readonly end_time?: Date;

  @IsOptional()
  readonly duration?: number;
}

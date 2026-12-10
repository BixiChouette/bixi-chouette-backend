import { IsDate, IsInt, IsOptional, IsString } from 'class-validator';
import { PageOptionsDto } from '../../common/pagination/dto/page-options.dto.js';

export class ObservationsPageOptionsDto extends PageOptionsDto {
  @IsString()
  @IsOptional()
  readonly start_station?: string;

  @IsString()
  @IsOptional()
  readonly start_arrondissement?: string;

  @IsString()
  @IsOptional()
  readonly end_station?: string;

  @IsString()
  @IsOptional()
  readonly end_arrondissement?: string;

  @IsDate()
  @IsOptional()
  readonly start_time?: Date;

  @IsDate()
  @IsOptional()
  readonly end_time?: Date;

  @IsInt()
  @IsOptional()
  readonly duration?: number;
}

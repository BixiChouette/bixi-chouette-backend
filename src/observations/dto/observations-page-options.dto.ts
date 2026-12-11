import { Type } from 'class-transformer';
import {
  IsDate,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
} from 'class-validator';
import { PageOptionsDto } from '../../common/pagination/dto/page-options.dto';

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

  @IsDateString()
  @IsOptional()
  readonly startDate?: string;

  @IsDateString()
  @IsOptional()
  readonly endDate?: string;

  @Type(() => Date)
  @IsDate()
  @IsOptional()
  readonly start_time?: Date;

  @Type(() => Date)
  @IsDate()
  @IsOptional()
  readonly end_time?: Date;

  @Type(() => Number)
  @IsInt()
  @IsOptional()
  readonly duration?: number;
}

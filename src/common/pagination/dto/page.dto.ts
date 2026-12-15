import { IsArray } from 'class-validator';
import { PaginationDto } from './pagination.dto.js';

export class PageDto<T> {
  @IsArray()
  readonly data: T[];

  readonly pagination: PaginationDto;

  constructor(data: T[], pagination: PaginationDto) {
    this.data = data;
    this.pagination = pagination;
  }
}

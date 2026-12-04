import { PageOptionsDto } from './page-options.dto.js';

export class PaginationDto {
  readonly page: number;

  readonly limit: number;

  readonly totalItems: number;

  readonly totalPages!: number;

  readonly hasNextPage!: boolean;

  constructor(pageOptionsDto: PageOptionsDto, itemCount: number) {
    this.page = pageOptionsDto.page;
    this.limit = pageOptionsDto.limit;
    this.totalItems = itemCount;
  }
}

import { ApiProperty } from '@nestjs/swagger';
import { PageOptionsDto } from './page-options.dto.js';

export class PaginationDto {
  @ApiProperty({ minimum: 1, example: 1 })
  readonly page: number;

  @ApiProperty({ minimum: 1, example: 10 })
  readonly limit: number;

  @ApiProperty({ minimum: 0, example: 100 })
  readonly totalItems: number;

  @ApiProperty({ minimum: 0, example: 10 })
  readonly totalPages!: number;

  @ApiProperty({ example: true })
  readonly hasNextPage!: boolean;

  constructor(pageOptionsDto: PageOptionsDto, itemCount: number) {
    this.page = pageOptionsDto.page;
    this.limit = pageOptionsDto.limit;
    this.totalItems = itemCount;
  }
}

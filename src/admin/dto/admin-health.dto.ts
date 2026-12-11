import { ApiProperty } from '@nestjs/swagger';

class DatabaseHealthDto {
  @ApiProperty({ enum: ['connected', 'disconnected'], example: 'connected' })
  status!: 'connected' | 'disconnected';

  @ApiProperty({ nullable: true, minimum: 0, example: 12 })
  latencyMs!: number | null;
}

class PipelineHealthDto {
  @ApiProperty({ enum: ['unavailable'], example: 'unavailable' })
  status!: 'unavailable';

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    nullable: true,
    example: null,
  })
  latestRun!: null;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    nullable: true,
    example: null,
  })
  recentErrorLogs!: null;
}

export class AdminHealthDto {
  @ApiProperty({ type: DatabaseHealthDto })
  database!: DatabaseHealthDto;

  @ApiProperty({ nullable: true, minimum: 0, example: 12540 })
  bronzeObservations!: number | null;

  @ApiProperty({ type: PipelineHealthDto })
  pipeline!: PipelineHealthDto;
}

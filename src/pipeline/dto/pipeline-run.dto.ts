import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PipelineRunDto {
  @ApiProperty({ enum: ['scheduled', 'manual'], example: 'manual' })
  trigger!: 'scheduled' | 'manual';

  @ApiProperty({ enum: ['running', 'success', 'failed'], example: 'success' })
  status!: 'running' | 'success' | 'failed';

  @ApiProperty({ format: 'date-time', example: '2026-12-11T12:34:56.996Z' })
  startedAt!: Date;

  @ApiPropertyOptional({
    format: 'date-time',
    example: '2026-12-11T12:35:20.996Z',
  })
  finishedAt?: Date;

  @ApiPropertyOptional({ minimum: 0, example: 24000 })
  durationMs?: number;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    example: { bronze: 100, silver: 98, gold: 12 },
  })
  result?: Record<string, unknown>;

  @ApiPropertyOptional({ example: 'Le script Python a échoué' })
  error?: string;
}

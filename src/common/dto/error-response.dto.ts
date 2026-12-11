import { ApiHideProperty, ApiProperty } from '@nestjs/swagger';

export class ErrorResponseDto {
  @ApiProperty({ example: 400 })
  statusCode!: number;

  @ApiProperty({
    oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
  })
  message!: string | string[];

  @ApiProperty({ example: 'BAD_REQUEST' })
  error!: string;

  @ApiProperty({ example: '2026-12-10T18:59:20.469Z' })
  timestamp!: string;

  @ApiHideProperty()
  path!: string;
}

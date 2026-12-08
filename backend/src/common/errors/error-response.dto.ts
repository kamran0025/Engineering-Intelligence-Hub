import { ApiProperty } from '@nestjs/swagger';

/** The standard error body, for Swagger. */
export class ErrorResponseDto {
  @ApiProperty({ example: 401 })
  statusCode: number;

  @ApiProperty({ example: 'Unauthorized' })
  error: string;

  @ApiProperty({ example: 'Not authenticated' })
  message: string;

  @ApiProperty({
    nullable: true,
    description: 'Extra data: field errors for 400 (`[{ field, errors }]`), `{ retryAfterSeconds }` for 429',
  })
  details: unknown;

  @ApiProperty({ example: '6f1c2a0e-4b7d-4a52-9d3e-1f0a8b7c6d5e' })
  requestId: string;
}

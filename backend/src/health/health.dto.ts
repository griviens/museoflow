import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
export class HealthStatus {
  @ApiProperty({ enum: ['ok'], example: 'ok' })
  status!: 'ok';
}
export class ErrorResponse {
  @ApiProperty({ example: 'INTERNAL_ERROR' })
  code!: string;
  @ApiProperty({ example: 'Errore imprevisto' })
  message!: string;
  @ApiProperty({ example: 'req-12ca41' })
  requestId!: string;
  @ApiPropertyOptional({ type: [String] })
  details?: string[];
}

import { ApiPropertyOptional, ApiSchema } from '@nestjs/swagger';
import { IsDateString, IsEnum, IsInt, IsOptional, Min } from 'class-validator';

@ApiSchema({ name: 'UpdateSlotRequest' })
export class UpdateSlotDto {
  @ApiPropertyOptional({ format: 'date-time', example: '2026-12-18T09:00:00Z' })
  @IsOptional() @IsDateString({ strict: true }) startsAt?: string;
  @ApiPropertyOptional({ type: 'integer', minimum: 1, example: 30 })
  @IsOptional() @IsInt() @Min(1) capacity?: number;
  @ApiPropertyOptional({ enum: ['OPEN', 'CLOSED', 'CANCELLED'] })
  @IsOptional() @IsEnum(['OPEN', 'CLOSED', 'CANCELLED']) status?: 'OPEN' | 'CLOSED' | 'CANCELLED';
}

import { ApiPropertyOptional, ApiSchema } from '@nestjs/swagger';
import { IsDateString, IsEnum, IsInt, IsOptional, IsString, MaxLength, Min, MinLength } from 'class-validator';

@ApiSchema({ name: 'UpdateVisitRequest' })
export class UpdateVisitDto {
  @ApiPropertyOptional({ minLength: 1, maxLength: 160, example: 'Percorso delle Collezioni' })
  @IsOptional() @IsString() @MinLength(1) @MaxLength(160) title?: string;
  @ApiPropertyOptional({ example: 'Visita guidata aggiornata.' })
  @IsOptional() @IsString() description?: string;
  @ApiPropertyOptional({ type: 'integer', minimum: 1, example: 60 })
  @IsOptional() @IsInt() @Min(1) durationMinutes?: number;
  @ApiPropertyOptional({ format: 'date-time', example: '2026-12-18T08:00:00Z' })
  @IsOptional() @IsDateString() availableFrom?: string;
  @ApiPropertyOptional({ format: 'date-time', example: '2027-01-31T19:00:00Z' })
  @IsOptional() @IsDateString() availableUntil?: string;
  @ApiPropertyOptional({ enum: ['DRAFT', 'PUBLISHED', 'ARCHIVED'] })
  @IsOptional() @IsEnum(['DRAFT', 'PUBLISHED', 'ARCHIVED']) status?: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
}

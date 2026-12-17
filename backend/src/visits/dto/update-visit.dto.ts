import { ApiPropertyOptional, ApiSchema } from '@nestjs/swagger';
import { IsEnum, IsInt, IsOptional, IsString, Matches, MaxLength, Min, MinLength } from 'class-validator';

@ApiSchema({ name: 'UpdateVisitRequest' })
export class UpdateVisitDto {
  @ApiPropertyOptional({ minLength: 1, maxLength: 160, example: 'Percorso delle Collezioni' })
  @IsOptional() @IsString() @MinLength(1) @MaxLength(160) title?: string;
  @ApiPropertyOptional({ example: 'Visita guidata aggiornata.' })
  @IsOptional() @IsString() description?: string;
  @ApiPropertyOptional({ type: 'integer', minimum: 1, example: 60 })
  @IsOptional() @IsInt() @Min(1) durationMinutes?: number;
  @ApiPropertyOptional({ format: 'date', example: '2026-12-18' })
  @IsOptional() @IsString() @Matches(/^\d{4}-\d{2}-\d{2}$/) availabilityStartDate?: string;
  @ApiPropertyOptional({ format: 'date', example: '2027-01-18' })
  @IsOptional() @IsString() @Matches(/^\d{4}-\d{2}-\d{2}$/) availabilityEndDate?: string;
  @ApiPropertyOptional({ enum: ['DRAFT', 'PUBLISHED', 'ARCHIVED'] })
  @IsOptional() @IsEnum(['DRAFT', 'PUBLISHED', 'ARCHIVED']) status?: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
}

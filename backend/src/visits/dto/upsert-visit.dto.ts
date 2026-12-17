import { ApiProperty, ApiSchema } from '@nestjs/swagger';
import { IsInt, IsString, Matches, Min, MinLength, MaxLength } from 'class-validator';

@ApiSchema({ name: 'UpsertVisitRequest' })
export class UpsertVisitDto {
  @ApiProperty({ minLength: 1, maxLength: 160, example: 'Percorso delle Collezioni' })
  @IsString() @MinLength(1) @MaxLength(160) title!: string;
  @ApiProperty({ example: 'Visita guidata alla collezione permanente.' })
  @IsString() description!: string;
  @ApiProperty({ type: 'integer', minimum: 1, example: 60 })
  @IsInt() @Min(1) durationMinutes!: number;
  @ApiProperty({ format: 'date', example: '2026-12-18' })
  @IsString() @Matches(/^\d{4}-\d{2}-\d{2}$/) availabilityStartDate!: string;
  @ApiProperty({ format: 'date', example: '2027-01-18' })
  @IsString() @Matches(/^\d{4}-\d{2}-\d{2}$/) availabilityEndDate!: string;
}

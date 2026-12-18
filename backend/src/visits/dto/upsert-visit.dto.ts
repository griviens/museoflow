import { ApiProperty, ApiSchema } from '@nestjs/swagger';
import { IsDateString, IsInt, IsString, Min, MinLength, MaxLength } from 'class-validator';

@ApiSchema({ name: 'UpsertVisitRequest' })
export class UpsertVisitDto {
  @ApiProperty({ minLength: 1, maxLength: 160, example: 'Percorso delle Collezioni' })
  @IsString() @MinLength(1) @MaxLength(160) title!: string;
  @ApiProperty({ example: 'Visita guidata alla collezione permanente.' })
  @IsString() description!: string;
  @ApiProperty({ type: 'integer', minimum: 1, example: 60 })
  @IsInt() @Min(1) durationMinutes!: number;
  @ApiProperty({ format: 'date-time', example: '2026-12-18T08:00:00Z' })
  @IsDateString() availableFrom!: string;
  @ApiProperty({ format: 'date-time', example: '2027-01-31T19:00:00Z' })
  @IsDateString() availableUntil!: string;
}

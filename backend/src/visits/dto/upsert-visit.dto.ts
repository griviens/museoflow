import { ApiProperty, ApiSchema } from '@nestjs/swagger';
import { IsInt, IsString, Min, MinLength, MaxLength } from 'class-validator';

@ApiSchema({ name: 'UpsertVisitRequest' })
export class UpsertVisitDto {
  @ApiProperty({ minLength: 1, maxLength: 160, example: 'Percorso delle Collezioni' })
  @IsString() @MinLength(1) @MaxLength(160) title!: string;
  @ApiProperty({ example: 'Visita guidata alla collezione permanente.' })
  @IsString() description!: string;
  @ApiProperty({ type: 'integer', minimum: 1, example: 60 })
  @IsInt() @Min(1) durationMinutes!: number;
}

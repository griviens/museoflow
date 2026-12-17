import { ApiProperty, ApiSchema } from '@nestjs/swagger';
import { IsDateString, IsInt, IsUUID, Min } from 'class-validator';

@ApiSchema({ name: 'CreateSlotRequest' })
export class CreateSlotDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() visitTypeId!: string;
  @ApiProperty({ format: 'date-time', example: '2026-12-18T09:00:00Z' }) @IsDateString({ strict: true }) startsAt!: string;
  @ApiProperty({ type: 'integer', minimum: 1, example: 30 }) @IsInt() @Min(1) capacity!: number;
}

import { ApiPropertyOptional, ApiSchema } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';

@ApiSchema({ name: 'BookingListQuery' })
export class BookingListQueryDto {
  @ApiPropertyOptional({ enum: ['all', 'upcoming', 'history', 'cancelled'], default: 'all' })
  @IsOptional() @IsEnum(['all', 'upcoming', 'history', 'cancelled']) scope: 'all'|'upcoming'|'history'|'cancelled' = 'all';

  @ApiPropertyOptional({ type: 'integer', minimum: 1, default: 1 })
  @IsOptional() @Transform(({ value }) => Number(value)) @IsInt() @Min(1) page = 1;

  @ApiPropertyOptional({ type: 'integer', minimum: 1, maximum: 100, default: 20 })
  @IsOptional() @Transform(({ value }) => Number(value)) @IsInt() @Min(1) @Max(100) pageSize = 20;
}

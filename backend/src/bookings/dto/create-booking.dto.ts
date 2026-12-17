import { ApiProperty, ApiSchema } from '@nestjs/swagger';
import { IsInt, IsUUID, Min } from 'class-validator';

@ApiSchema({ name: 'CreateBookingRequest' })
export class CreateBookingDto {
  @ApiProperty({ format: 'uuid', example: '9a2c2d61-bde2-45c9-bc8f-afc30e7f7001' })
  @IsUUID() slotId!: string;

  @ApiProperty({ type: 'integer', minimum: 1, example: 2 })
  @IsInt() @Min(1) participants!: number;
}

import { ApiProperty, ApiSchema } from '@nestjs/swagger';
@ApiSchema({ name: 'CheckInDetail' })
export class CheckInResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) bookingId!: string;
  @ApiProperty({ format: 'uuid' }) operatorUserId!: string;
  @ApiProperty({ enum: ['QR', 'MANUAL'] }) method!: string;
  @ApiProperty({ format: 'date-time' }) checkedInAt!: Date;
}

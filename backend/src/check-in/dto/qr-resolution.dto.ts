import { ApiProperty, ApiSchema } from '@nestjs/swagger';
@ApiSchema({ name: 'QrResolution' })
export class QrResolutionDto {
  @ApiProperty({ format: 'uuid' }) bookingId!: string;
  @ApiProperty() referenceCode!: string;
  @ApiProperty() visitorName!: string;
  @ApiProperty({ type: 'integer', minimum: 1 }) participants!: number;
  @ApiProperty() visitTitle!: string;
  @ApiProperty({ format: 'date-time' }) startsAt!: Date;
  @ApiProperty({ enum: ['CONFIRMED', 'CHECKED_IN', 'CANCELLED'] }) bookingStatus!: string;
  @ApiProperty() canCheckIn!: boolean;
}

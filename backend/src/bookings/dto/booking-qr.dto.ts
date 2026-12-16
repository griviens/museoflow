import { ApiProperty, ApiSchema } from '@nestjs/swagger';
@ApiSchema({ name: 'BookingQr' })
export class BookingQrDto {
  @ApiProperty({ format: 'uuid' }) bookingId!: string;
  @ApiProperty() referenceCode!: string;
  @ApiProperty({ description: 'Payload MF1 opaco e firmato, senza dati personali.' }) qrPayload!: string;
  @ApiProperty({ format: 'date-time' }) validUntil!: Date;
}

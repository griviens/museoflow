import { ApiProperty, ApiSchema } from '@nestjs/swagger';

@ApiSchema({ name: 'BookingDetail' })
export class BookingDetailDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ example: 'MF-26-00421' }) referenceCode!: string;
  @ApiProperty() visitTitle!: string;
  @ApiProperty({ format: 'uuid' }) slotId!: string;
  @ApiProperty({ format: 'date-time' }) startsAt!: Date;
  @ApiProperty({ format: 'date-time' }) endsAt!: Date;
  @ApiProperty({ type: 'integer', minimum: 1 }) participants!: number;
  @ApiProperty({ enum: ['CONFIRMED', 'CANCELLED', 'CHECKED_IN'] }) status!: string;
  @ApiProperty({ format: 'date-time' }) createdAt!: Date;
  @ApiProperty() qrAvailable!: boolean;
}

@ApiSchema({ name: 'PagedBookings' })
export class PagedBookingsDto {
  @ApiProperty({ type: [BookingDetailDto] }) items!: BookingDetailDto[];
  @ApiProperty({ type: 'integer', minimum: 1 }) page!: number;
  @ApiProperty({ type: 'integer', minimum: 1 }) pageSize!: number;
  @ApiProperty({ type: 'integer', minimum: 0 }) total!: number;
}

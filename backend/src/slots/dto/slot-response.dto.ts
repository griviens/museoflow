import { ApiProperty, ApiSchema } from '@nestjs/swagger';
@ApiSchema({ name: 'SlotAdmin' })
export class SlotAdminDto {
  @ApiProperty({ format: 'uuid' }) id!: string; @ApiProperty({ format: 'uuid' }) visitTypeId!: string;
  @ApiProperty({ format: 'date-time' }) startsAt!: Date; @ApiProperty({ format: 'date-time' }) endsAt!: Date;
  @ApiProperty({ type: 'integer', minimum: 1 }) capacity!: number; @ApiProperty({ enum: ['OPEN', 'CLOSED', 'CANCELLED'] }) status!: string;
  @ApiProperty({ type: 'integer', minimum: 0 }) reservedSeats!: number;
}
@ApiSchema({ name: 'SlotAvailability' })
export class SlotAvailabilityDto {
  @ApiProperty({ format: 'uuid' }) id!: string; @ApiProperty({ format: 'date-time' }) startsAt!: Date; @ApiProperty({ format: 'date-time' }) endsAt!: Date;
  @ApiProperty({ type: 'integer', minimum: 1 }) capacity!: number; @ApiProperty({ type: 'integer', minimum: 0 }) remainingSeats!: number;
  @ApiProperty({ minimum: 0, maximum: 1 }) projectedOccupancy!: number; @ApiProperty() isRecommended!: boolean;
}

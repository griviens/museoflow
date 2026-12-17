import { ApiProperty, ApiSchema } from '@nestjs/swagger';

@ApiSchema({ name: 'SlotOccupancy' })
export class SlotOccupancyDto {
  @ApiProperty({ format: 'uuid' }) slotId!: string;
  @ApiProperty({ format: 'date-time' }) startsAt!: Date;
  @ApiProperty({ minimum: 1 }) capacity!: number;
  @ApiProperty({ minimum: 0 }) reservedParticipants!: number;
  @ApiProperty({ minimum: 0, maximum: 1 }) occupancyRate!: number;
}

@ApiSchema({ name: 'DashboardResponse' })
export class DashboardResponseDto {
  @ApiProperty({ format: 'date' }) from!: string;
  @ApiProperty({ format: 'date' }) to!: string;
  @ApiProperty({ minimum: 0 }) validBookings!: number;
  @ApiProperty({ minimum: 0 }) reservedParticipants!: number;
  @ApiProperty({ minimum: 0 }) checkedInParticipants!: number;
  @ApiProperty({ minimum: 0, maximum: 1, nullable: true }) attendanceRate!: number | null;
  @ApiProperty({ type: [SlotOccupancyDto] }) slots!: SlotOccupancyDto[];
}

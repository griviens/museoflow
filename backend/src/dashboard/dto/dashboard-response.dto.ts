import { ApiProperty, ApiSchema } from '@nestjs/swagger';

@ApiSchema({ name: 'SlotOccupancy' })
export class SlotOccupancyDto {
  @ApiProperty({ format: 'uuid' }) slotId!: string;
  @ApiProperty({ format: 'uuid' }) visitTypeId!: string;
  @ApiProperty({ format: 'date-time' }) startsAt!: Date;
  @ApiProperty({ type: 'integer' }) capacity!: number;
  @ApiProperty({ type: 'integer' }) reservedParticipants!: number;
  @ApiProperty({ type: 'number' }) occupancyRate!: number;
}

@ApiSchema({ name: 'VisitDistributionPoint' })
export class VisitDistributionPointDto {
  @ApiProperty({ format: 'uuid' }) visitTypeId!: string;
  @ApiProperty() visitTitle!: string;
  @ApiProperty({ type: 'integer', minimum: 0 }) reservedParticipants!: number;
}

@ApiSchema({ name: 'DailyTrendPoint' })
export class DailyTrendPointDto {
  @ApiProperty({ format: 'date' }) date!: string;
  @ApiProperty({ type: 'integer', minimum: 0 }) reservedParticipants!: number;
  @ApiProperty({ type: 'integer', minimum: 0 }) checkedInParticipants!: number;
}

@ApiSchema({ name: 'DashboardResponse' })
export class DashboardResponseDto {
  @ApiProperty({ format: 'date' }) from!: string;
  @ApiProperty({ format: 'date' }) to!: string;
  @ApiProperty({ type: 'integer', minimum: 0 }) validBookings!: number;
  @ApiProperty({ type: 'integer', minimum: 0 }) reservedParticipants!: number;
  @ApiProperty({ type: 'integer', minimum: 0 }) checkedInParticipants!: number;
  @ApiProperty({ type: Number, minimum: 0, maximum: 1, nullable: true }) attendanceRate!: number | null;
  @ApiProperty({ type: [SlotOccupancyDto] }) slots!: SlotOccupancyDto[];
  @ApiProperty({ type: [VisitDistributionPointDto] }) distributionByVisit!: VisitDistributionPointDto[];
  @ApiProperty({ type: [DailyTrendPointDto] }) dailyTrend!: DailyTrendPointDto[];
}

import { ApiProperty, ApiSchema } from '@nestjs/swagger';
@ApiSchema({ name: 'VisitPublic' })
export class VisitPublicDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ minLength: 1, maxLength: 160 }) title!: string;
  @ApiProperty() description!: string;
  @ApiProperty({ type: 'integer', minimum: 1 }) durationMinutes!: number;
  @ApiProperty({ format: 'date' }) availabilityStartDate!: string;
  @ApiProperty({ format: 'date' }) availabilityEndDate!: string;
}
@ApiSchema({ name: 'VisitListResponse' })
export class VisitListResponseDto { @ApiProperty({ type: [VisitPublicDto] }) items!: VisitPublicDto[]; }
@ApiSchema({ name: 'VisitAdmin' })
export class VisitAdminDto extends VisitPublicDto { @ApiProperty({ enum: ['DRAFT', 'PUBLISHED', 'ARCHIVED'] }) status!: string; }

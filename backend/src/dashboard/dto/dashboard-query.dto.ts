import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsOptional, IsUUID, Matches, Validate } from 'class-validator';
import { ValidatorConstraint, ValidatorConstraintInterface } from 'class-validator';
import { isValidCalendarDate } from '../../slots/time.util';

@ValidatorConstraint({ name: 'dashboardCalendarDate', async: false })
class DashboardCalendarDateConstraint implements ValidatorConstraintInterface {
  validate(value: unknown) { return typeof value === 'string' && isValidCalendarDate(value); }
  defaultMessage() { return 'La data deve essere un giorno ISO valido nel formato YYYY-MM-DD'; }
}

export class DashboardQueryDto {
  @ApiProperty({ format: 'date', example: '2026-12-18' })
  @IsDateString() @Matches(/^\d{4}-\d{2}-\d{2}$/) @Validate(DashboardCalendarDateConstraint) from!: string;
  @ApiProperty({ format: 'date', example: '2026-12-31' })
  @IsDateString() @Matches(/^\d{4}-\d{2}-\d{2}$/) @Validate(DashboardCalendarDateConstraint) to!: string;
  @ApiPropertyOptional({ format: 'uuid', description: 'Limita gli indicatori alla visita selezionata.' })
  @IsOptional() @IsUUID() visitTypeId?: string;
}

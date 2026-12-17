import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, IsUUID, Matches, Min, Validate } from 'class-validator';
import { Transform } from 'class-transformer';
import { isValidCalendarDate } from '../time.util';
import { ValidatorConstraint, ValidatorConstraintInterface, ValidationArguments } from 'class-validator';

@ValidatorConstraint({ name: 'calendarDate', async: false })
class CalendarDateConstraint implements ValidatorConstraintInterface {
  validate(value: unknown) { return typeof value === 'string' && isValidCalendarDate(value); }
  defaultMessage(args: ValidationArguments) { return `${args.property} deve essere una data ISO valida (YYYY-MM-DD)`; }
}

export class PublicSlotsQueryDto {
  @ApiProperty({ format: 'date', example: '2026-12-18' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/) @Validate(CalendarDateConstraint) date!: string;
  @ApiProperty({ type: 'integer', minimum: 1, example: 2 })
  @Transform(({ value }) => Number(value)) @IsInt() @Min(1) participants!: number;
  @ApiPropertyOptional({ format: 'time', example: '10:00', pattern: '^(?:[01]\\d|2[0-3]):[0-5]\\d$' })
  @IsOptional() @Matches(/^(?:[01]\d|2[0-3]):[0-5]\d$/) preferredTime?: string;
}

export class AdminSlotsQueryDto {
  @ApiProperty({ format: 'date', example: '2026-12-18' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/) @Validate(CalendarDateConstraint) from!: string;
  @ApiProperty({ format: 'date', example: '2026-12-18' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/) @Validate(CalendarDateConstraint) to!: string;
  @ApiPropertyOptional({ format: 'uuid', description: 'Limita i risultati alle fasce della visita selezionata.' })
  @IsOptional() @IsUUID() visitTypeId?: string;
}

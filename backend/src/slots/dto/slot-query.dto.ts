import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Matches, Min, Validate } from 'class-validator';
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
  @ApiProperty({ minimum: 1, example: 2 })
  @Transform(({ value }) => Number(value)) @IsInt() @Min(1) participants!: number;
}

export class AdminSlotsQueryDto {
  @ApiProperty({ format: 'date', example: '2026-12-18' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/) @Validate(CalendarDateConstraint) from!: string;
  @ApiProperty({ format: 'date', example: '2026-12-18' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/) @Validate(CalendarDateConstraint) to!: string;
}

import { ApiPropertyOptional } from '@nestjs/swagger';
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
  @ApiPropertyOptional({ pattern: '^([01][0-9]|2[0-3]):[0-5][0-9]$' })
  @IsOptional() @Matches(/^([01][0-9]|2[0-3]):[0-5][0-9]$/) preferredTime?: string;
  @ApiPropertyOptional({ format: 'date', example: '2026-12-18', description: 'Filtro facoltativo per giorno.' })
  @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/) @Validate(CalendarDateConstraint) date?: string;
  @ApiPropertyOptional({ type: 'integer', minimum: 1, example: 2, description: 'Numero partecipanti; se omesso sono mostrate le fasce con almeno un posto.' })
  @IsOptional() @Transform(({ value }) => Number(value)) @IsInt() @Min(1) participants?: number;
}

export class AdminSlotsQueryDto {
  @ApiPropertyOptional({ format: 'date', example: '2026-12-18' })
  @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/) @Validate(CalendarDateConstraint) from?: string;
  @ApiPropertyOptional({ format: 'date', example: '2026-12-18' })
  @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/) @Validate(CalendarDateConstraint) to?: string;
  @ApiPropertyOptional({ format: 'uuid', description: 'Limita i risultati alle fasce della visita selezionata.' })
  @IsOptional() @IsUUID() visitTypeId?: string;
}

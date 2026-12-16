import { ApiProperty, ApiSchema } from '@nestjs/swagger';
import { IsIn, IsString, IsUUID, Validate, ValidateIf, ValidatorConstraint, ValidatorConstraintInterface, ValidationArguments } from 'class-validator';
@ValidatorConstraint({ name: 'checkInRequestShape', async: false })
class CheckInRequestShapeConstraint implements ValidatorConstraintInterface {
  validate(_method: unknown, args: ValidationArguments) {
    const request = args.object as Record<string, unknown>;
    const keys = Object.keys(request).filter((key) => request[key] !== undefined);
    if (request.method === 'QR') return keys.every((key) => key === 'method' || key === 'qrPayload') && typeof request.qrPayload === 'string';
    if (request.method === 'MANUAL') return keys.every((key) => key === 'method' || key === 'bookingId') && typeof request.bookingId === 'string';
    return false;
  }
  defaultMessage() { return 'Fornire solo i campi previsti per QR o ricerca manuale'; }
}
export class CheckInDto {
  @ApiProperty({ enum: ['QR', 'MANUAL'] }) @IsIn(['QR', 'MANUAL']) @Validate(CheckInRequestShapeConstraint) method!: 'QR' | 'MANUAL';
  @ApiProperty({ required: false }) @ValidateIf((o: CheckInDto) => o.method === 'QR') @IsString() qrPayload?: string;
  @ApiProperty({ required: false, format: 'uuid' }) @ValidateIf((o: CheckInDto) => o.method === 'MANUAL') @IsUUID() bookingId?: string;
}
@ApiSchema({ name: 'CheckInByQr' })
export class CheckInByQrDto {
  @ApiProperty({ enum: ['QR'] }) method!: 'QR';
  @ApiProperty({ example: 'MF1.<uuid>.<signature>' }) qrPayload!: string;
}
@ApiSchema({ name: 'CheckInById' })
export class CheckInByIdDto {
  @ApiProperty({ enum: ['MANUAL'] }) method!: 'MANUAL';
  @ApiProperty({ format: 'uuid' }) bookingId!: string;
}

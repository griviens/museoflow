import { ApiProperty, ApiSchema } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';
@ApiSchema({ name: 'QrResolveRequest' })
export class QrResolveDto { @ApiProperty({ example: 'MF1.<uuid>.<signature>' }) @IsString() @MinLength(1) qrPayload!: string; }

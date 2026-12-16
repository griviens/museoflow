import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';
export class QrResolveDto { @ApiProperty({ example: 'MF1.<uuid>.<signature>' }) @IsString() @MinLength(1) qrPayload!: string; }

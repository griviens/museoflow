import { ApiProperty, ApiSchema } from '@nestjs/swagger';
import type { AppRole } from '../../common/auth.types';
@ApiSchema({ name: 'UserProfile' })
export class UserProfileDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'email' }) email!: string;
  @ApiProperty() displayName!: string;
  @ApiProperty({ enum: ['VISITOR', 'OPERATOR', 'ADMIN'] }) role!: AppRole;
}
@ApiSchema({ name: 'AuthResponse' })
export class AuthResponseDto {
  @ApiProperty({ description: 'JWT di accesso; nel browser rimane solo in memoria.' }) accessToken!: string;
  @ApiProperty({ enum: ['Bearer'] }) tokenType!: 'Bearer';
  @ApiProperty({ type: 'integer', example: 900 }) expiresIn!: number;
  @ApiProperty({ type: UserProfileDto }) user!: UserProfileDto;
}
@ApiSchema({ name: 'ErrorResponse' })
export class ErrorResponseDto {
  @ApiProperty() code!: string;
  @ApiProperty() message!: string;
  @ApiProperty() requestId!: string;
  @ApiProperty({ type: [String], required: false }) details?: string[];
}

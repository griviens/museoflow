import { ApiProperty, ApiSchema } from '@nestjs/swagger';
import { IsEmail, IsString } from 'class-validator';
@ApiSchema({ name: 'LoginRequest' })
export class LoginDto {
  @ApiProperty({ format: 'email', example: 'visitatore@example.test' }) @IsEmail() email!: string;
  @ApiProperty({ example: 'PasswordDiEsempio2026!' }) @IsString() password!: string;
}

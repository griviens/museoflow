import { ApiProperty, ApiSchema } from '@nestjs/swagger';
import { IsEmail, IsString, MinLength } from 'class-validator';
@ApiSchema({ name: 'RegisterRequest' })
export class RegisterDto {
  @ApiProperty({ format: 'email', example: 'visitatore@example.test' }) @IsEmail() email!: string;
  @ApiProperty({ minLength: 2, example: 'Giulia Rossi' }) @IsString() @MinLength(2) displayName!: string;
  @ApiProperty({ minLength: 12, example: 'PasswordDiEsempio2026!', description: 'Password di almeno 12 caratteri; mai restituita dalle API.' }) @IsString() @MinLength(12) password!: string;
}

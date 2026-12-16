import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PrismaModule } from '../prisma/prisma.module';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthThrottleService } from '../common/auth-throttle.service';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';

@Module({
  imports: [PrismaModule, UsersModule, JwtModule.registerAsync({ useFactory: () => ({
    secret: process.env.JWT_ACCESS_SECRET,
    signOptions: { issuer: process.env.JWT_ISSUER ?? 'museoflow', audience: process.env.JWT_AUDIENCE ?? 'museoflow-api', expiresIn: 900, algorithm: 'HS256' },
    verifyOptions: { issuer: process.env.JWT_ISSUER ?? 'museoflow', audience: process.env.JWT_AUDIENCE ?? 'museoflow-api', algorithms: ['HS256'] },
  }) })],
  controllers: [AuthController],
  providers: [AuthService, AuthThrottleService, JwtAuthGuard, RolesGuard],
  exports: [AuthService, JwtModule, JwtAuthGuard, RolesGuard],
})
export class AuthModule {}

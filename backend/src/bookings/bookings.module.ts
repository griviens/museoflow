import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { BookingsController } from './bookings.controller';
import { BookingsService } from './bookings.service';
import { QrTokenService } from '../common/qr-token.service';
@Module({ imports: [AuthModule, PrismaModule], controllers: [BookingsController], providers: [BookingsService, QrTokenService], exports: [BookingsService] })
export class BookingsModule {}

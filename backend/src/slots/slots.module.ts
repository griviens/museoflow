import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';
import { SmartBookingModule } from '../smart-booking/smart-booking.module';
import { SlotsController } from './slots.controller';
import { SlotsService } from './slots.service';
@Module({ imports: [PrismaModule, AuthModule, SmartBookingModule], controllers: [SlotsController], providers: [SlotsService], exports: [SlotsService] })
export class SlotsModule {}

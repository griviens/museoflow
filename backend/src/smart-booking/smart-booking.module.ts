import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { SmartBookingService } from './smart-booking.service';
@Module({ imports: [PrismaModule], providers: [SmartBookingService], exports: [SmartBookingService] })
export class SmartBookingModule {}

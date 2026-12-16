import { Module } from '@nestjs/common';
import { HealthModule } from './health/health.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { VisitsModule } from './visits/visits.module';
import { SlotsModule } from './slots/slots.module';
import { BookingsModule } from './bookings/bookings.module';
import { SmartBookingModule } from './smart-booking/smart-booking.module';
import { CheckInModule } from './check-in/check-in.module';
import { DashboardModule } from './dashboard/dashboard.module';
@Module({ imports: [HealthModule, AuthModule, UsersModule, VisitsModule, SlotsModule, BookingsModule, SmartBookingModule, CheckInModule, DashboardModule] })
export class AppModule {}

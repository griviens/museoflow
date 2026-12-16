import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';
import { SlotsController } from './slots.controller';
import { SlotsService } from './slots.service';
@Module({ imports: [PrismaModule, AuthModule], controllers: [SlotsController], providers: [SlotsService], exports: [SlotsService] })
export class SlotsModule {}

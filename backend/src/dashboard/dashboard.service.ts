import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { dateRange } from '../slots/time.util';
import { DashboardQueryDto } from './dto/dashboard-query.dto';

const VALID_STATUSES = ['CONFIRMED', 'CHECKED_IN'];
export type DashboardSourceSlot = {
  id: string;
  visitTypeId: string;
  visitTitle: string;
  startsAt: Date;
  capacity: number;
  bookings: Array<{ status: string; participants: number }>;
};

export function aggregateDashboard(from: string, to: string, source: DashboardSourceSlot[]) {
  let validBookings = 0;
  let reservedParticipants = 0;
  let checkedInParticipants = 0;
  const slots = source.map((slot) => {
    const valid = slot.bookings.filter((booking) => VALID_STATUSES.includes(booking.status));
    const reservedForSlot = valid.reduce((total, booking) => total + booking.participants, 0);
    validBookings += valid.length;
    reservedParticipants += reservedForSlot;
    checkedInParticipants += valid.filter((booking) => booking.status === 'CHECKED_IN').reduce((total, booking) => total + booking.participants, 0);
    return {
      slotId: slot.id,
      visitTypeId: slot.visitTypeId,
      visitTitle: slot.visitTitle,
      startsAt: slot.startsAt,
      capacity: slot.capacity,
      reservedParticipants: reservedForSlot,
      checkedInParticipants: valid.filter((booking) => booking.status === 'CHECKED_IN').reduce((total, booking) => total + booking.participants, 0),
      occupancyRate: slot.capacity > 0 ? reservedForSlot / slot.capacity : 0,
    };
  });
  return {
    from, to, validBookings, reservedParticipants, checkedInParticipants,
    attendanceRate: reservedParticipants > 0 ? checkedInParticipants / reservedParticipants : null,
    slots,
  };
}

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async get(query: DashboardQueryDto) {
    const range = dateRange(query.from, query.to);
    if (!range) throw new BadRequestException('L’intervallo date non è valido');
    const slots = await this.prisma.visitSlot.findMany({
      where: { startsAt: { gte: range.start, lt: range.end } },
      orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
      select: {
        id: true, visitTypeId: true, startsAt: true, capacity: true,
        visitType: { select: { title: true } },
        bookings: { where: { status: { in: VALID_STATUSES } }, select: { status: true, participants: true } },
      },
    });
    return aggregateDashboard(query.from, query.to, slots.map((slot) => ({
      ...slot,
      visitTitle: slot.visitType.title,
    })));
  }
}

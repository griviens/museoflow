import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { dateRange, museumDateForInstant } from '../slots/time.util';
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
      startsAt: slot.startsAt,
      capacity: slot.capacity,
      reservedParticipants: reservedForSlot,
      occupancyRate: slot.capacity > 0 ? reservedForSlot / slot.capacity : 0,
    };
  });
  const visits = new Map<string, { visitTypeId: string; visitTitle: string; reservedParticipants: number }>();
  const days = new Map<string, { date: string; reservedParticipants: number; checkedInParticipants: number }>();
  for (const slot of source) {
    const valid = slot.bookings.filter((booking) => VALID_STATUSES.includes(booking.status));
    const reservedForSlot = valid.reduce((total, booking) => total + booking.participants, 0);
    const checkedInForSlot = valid.filter((booking) => booking.status === 'CHECKED_IN').reduce((total, booking) => total + booking.participants, 0);
    const visit = visits.get(slot.visitTypeId) ?? { visitTypeId: slot.visitTypeId, visitTitle: slot.visitTitle, reservedParticipants: 0 };
    visit.reservedParticipants += reservedForSlot;
    visits.set(slot.visitTypeId, visit);
    const day = museumDateForInstant(slot.startsAt);
    const trend = days.get(day) ?? { date: day, reservedParticipants: 0, checkedInParticipants: 0 };
    trend.reservedParticipants += reservedForSlot;
    trend.checkedInParticipants += checkedInForSlot;
    days.set(day, trend);
  }
  return {
    from, to, validBookings, reservedParticipants, checkedInParticipants,
    attendanceRate: reservedParticipants > 0 ? checkedInParticipants / reservedParticipants : null,
    slots,
    distributionByVisit: [...visits.values()].sort((a, b) => b.reservedParticipants - a.reservedParticipants || a.visitTitle.localeCompare(b.visitTitle, 'it')),
    dailyTrend: [...days.values()].sort((a, b) => a.date.localeCompare(b.date)),
  };
}

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async get(query: DashboardQueryDto) {
    const range = dateRange(query.from, query.to);
    if (!range) throw new BadRequestException('L’intervallo date non è valido');
    const slots = await this.prisma.visitSlot.findMany({
      where: { visitTypeId: query.visitTypeId, startsAt: { gte: range.start, lt: range.end } },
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

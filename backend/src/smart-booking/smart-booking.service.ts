import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PublicSlotsQueryDto } from '../slots/dto/slot-query.dto';
import { museumDayRange } from '../slots/time.util';

const VALID_BOOKING_STATUSES = ['CONFIRMED', 'CHECKED_IN'];
type Candidate = {
  id: string;
  startsAt: Date;
  endsAt: Date;
  capacity: number;
  remainingSeats: number;
  projectedOccupancy: number;
};

@Injectable()
export class SmartBookingService {
  constructor(private readonly prisma: PrismaService) {}

  async findAvailableSlots(visitTypeId: string, query: PublicSlotsQueryDto) {
    const visit = await this.prisma.visitType.findFirst({ where: { id: visitTypeId, status: 'PUBLISHED' }, select: { id: true, availabilityStartDate: true, availabilityEndDate: true } });
    if (!visit) throw new NotFoundException();
    const requestedDate = query.date;
    if (requestedDate < visit.availabilityStartDate.toISOString().slice(0, 10) || requestedDate > visit.availabilityEndDate.toISOString().slice(0, 10)) return [];
    const range = museumDayRange(query.date);
    const candidates = await this.prisma.visitSlot.findMany({
      where: { visitTypeId, status: 'OPEN', startsAt: { gte: range.start, lt: range.end, gt: new Date() } },
      orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
      select: {
        id: true, startsAt: true, endsAt: true, capacity: true,
        bookings: { where: { status: { in: VALID_BOOKING_STATUSES } }, select: { participants: true } },
      },
    });
    const eligible: Candidate[] = candidates.flatMap((slot) => {
      const reservedSeats = slot.bookings.reduce((sum, booking) => sum + booking.participants, 0);
      const remainingSeats = Math.max(0, slot.capacity - reservedSeats);
      if (remainingSeats < query.participants) return [];
      return [{ id: slot.id, startsAt: slot.startsAt, endsAt: slot.endsAt, capacity: slot.capacity, remainingSeats, projectedOccupancy: (reservedSeats + query.participants) / slot.capacity }];
    });
    return this.rank(eligible, query.preferredTime);
  }

  rank<T extends Candidate>(slots: T[], preferredTime?: string) {
    const preferredMinute = preferredTime === undefined ? undefined : this.toMinutes(preferredTime);
    const sorted = [...slots].sort((a, b) => {
      const occupancy = a.projectedOccupancy - b.projectedOccupancy;
      if (occupancy !== 0) return occupancy;
      if (preferredMinute !== undefined) {
        const distance = this.romeMinutes(a.startsAt) - preferredMinute;
        const otherDistance = this.romeMinutes(b.startsAt) - preferredMinute;
        if (Math.abs(distance) !== Math.abs(otherDistance)) return Math.abs(distance) - Math.abs(otherDistance);
      }
      const start = a.startsAt.getTime() - b.startsAt.getTime();
      return start || a.id.localeCompare(b.id);
    });
    return sorted.map((slot, index) => ({ ...slot, isRecommended: index === 0 }));
  }

  private toMinutes(value: string) {
    const [hour, minute] = value.split(':').map(Number);
    return hour * 60 + minute;
  }

  private romeMinutes(value: Date) {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(value);
    const values = Object.fromEntries(parts.map((part) => [part.type, Number(part.value)]));
    return values.hour * 60 + values.minute;
  }
}

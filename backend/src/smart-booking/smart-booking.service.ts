import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PublicSlotsQueryDto } from '../slots/dto/slot-query.dto';
import { museumDayRange } from '../slots/time.util';

const museumClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
function clockMinutes(time: string) {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

const VALID_BOOKING_STATUSES = ['CONFIRMED', 'CHECKED_IN'];
type Candidate = {
  id: string;
  startsAt: Date;
  endsAt: Date;
  capacity: number;
  remainingSeats: number;
  projectedOccupancy: number | null;
};

@Injectable()
export class SmartBookingService {
  constructor(private readonly prisma: PrismaService) {}

  async findAvailableSlots(visitTypeId: string, query: PublicSlotsQueryDto) {
    const visit = await this.prisma.visitType.findFirst({ where: { id: visitTypeId, status: 'PUBLISHED' }, select: { id: true, availabilityStartDate: true, availabilityEndDate: true } });
    if (!visit) throw new NotFoundException();
    const range = query.date ? museumDayRange(query.date) : undefined;
    if (range && (range.end <= visit.availabilityStartDate || range.start >= visit.availabilityEndDate)) return [];
    const start = range ? new Date(Math.max(range.start.getTime(), visit.availabilityStartDate.getTime())) : visit.availabilityStartDate;
    const end = range ? new Date(Math.min(range.end.getTime(), visit.availabilityEndDate.getTime())) : visit.availabilityEndDate;
    const candidates = await this.prisma.visitSlot.findMany({
      where: { visitTypeId, status: 'OPEN', startsAt: { gte: start, lt: end, gt: new Date() }, endsAt: { lte: visit.availabilityEndDate } },
      orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
      select: {
        id: true, startsAt: true, endsAt: true, capacity: true,
        bookings: { where: { status: { in: VALID_BOOKING_STATUSES } }, select: { participants: true } },
      },
    });
    const eligible: Candidate[] = candidates.flatMap((slot) => {
      const reservedSeats = slot.bookings.reduce((sum, booking) => sum + booking.participants, 0);
      const remainingSeats = Math.max(0, slot.capacity - reservedSeats);
      if (remainingSeats < (query.participants ?? 1)) return [];
      return [{ id: slot.id, startsAt: slot.startsAt, endsAt: slot.endsAt, capacity: slot.capacity, remainingSeats, projectedOccupancy: query.participants === undefined ? null : (reservedSeats + query.participants) / slot.capacity, isRecommended: false }];
    });
    return query.participants === undefined ? eligible : this.rank(eligible, query.preferredTime);
  }

  rank<T extends Candidate>(slots: T[], preferredTime?: string) {
    const preferred = preferredTime === undefined ? undefined : clockMinutes(preferredTime);
    const sorted = [...slots].sort((a, b) => {
      const occupancy = (a.projectedOccupancy ?? 0) - (b.projectedOccupancy ?? 0);
      if (occupancy !== 0) return occupancy;
      if (preferred !== undefined) {
        const distance = (slot: T) => Math.abs(clockMinutes(museumClock.format(slot.startsAt)) - preferred);
        const difference = distance(a) - distance(b);
        if (difference) return difference;
      }
      const start = a.startsAt.getTime() - b.startsAt.getTime();
      return start || a.id.localeCompare(b.id);
    });
    return sorted.map((slot, index) => ({ ...slot, isRecommended: index === 0 }));
  }

}

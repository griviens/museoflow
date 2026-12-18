import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SmartBookingService } from '../smart-booking/smart-booking.service';
import { AdminSlotsQueryDto, PublicSlotsQueryDto } from './dto/slot-query.dto';
import { CreateSlotDto } from './dto/create-slot.dto';
import { UpdateSlotDto } from './dto/update-slot.dto';
import { dateRange } from './time.util';

const slotSelect = { id: true, visitTypeId: true, startsAt: true, endsAt: true, capacity: true, status: true } as const;
const VALID_BOOKING_STATUSES = ['CONFIRMED', 'CHECKED_IN'];
type Tx = Prisma.TransactionClient;

@Injectable()
export class SlotsService {
  constructor(private readonly prisma: PrismaService, private readonly smartBooking: SmartBookingService) {}

  async listAdmin(query: AdminSlotsQueryDto) {
    if ((query.from && !query.to) || (!query.from && query.to) || (query.from && query.to && query.from > query.to)) throw new BadRequestException('Specificare un intervallo date valido completo oppure nessun limite temporale');
    const range = query.from && query.to ? dateRange(query.from, query.to) : null;
    const visit = query.visitTypeId ? await this.prisma.visitType.findUnique({ where: { id: query.visitTypeId }, select: { availabilityStartDate: true, availabilityEndDate: true } }) : null;
    if (query.visitTypeId && !visit) throw new NotFoundException();
    const bounds = range
      ? visit ? { start: new Date(Math.max(range.start.getTime(), visit.availabilityStartDate.getTime())), end: new Date(Math.min(range.end.getTime(), visit.availabilityEndDate.getTime())) } : range
      : visit ? { start: visit.availabilityStartDate, end: visit.availabilityEndDate } : undefined;
    const slots = await this.prisma.visitSlot.findMany({ where: { visitTypeId: query.visitTypeId, startsAt: bounds ? { gte: bounds.start, lt: bounds.end } : undefined }, orderBy: { startsAt: 'asc' }, select: { ...slotSelect, bookings: { where: { status: { in: VALID_BOOKING_STATUSES } }, select: { participants: true } } } });
    return slots.map(({ bookings, ...slot }) => ({ ...slot, reservedSeats: bookings.reduce((n, booking) => n + booking.participants, 0) }));
  }

  async publicAvailability(id: string, query: PublicSlotsQueryDto) {
    return this.smartBooking.findAvailableSlots(id, query);
  }

  async create(dto: CreateSlotDto) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM visit_types WHERE id = ${dto.visitTypeId}::uuid FOR UPDATE`;
        const visit = await tx.visitType.findUnique({ where: { id: dto.visitTypeId } });
        if (!visit || visit.status === 'ARCHIVED') throw new NotFoundException();
        const startsAt = new Date(dto.startsAt);
        this.assertFuture(startsAt);
        const endsAt = new Date(startsAt.getTime() + visit.durationMinutes * 60_000);
        this.assertWithinVisitRange(startsAt, endsAt, visit.availabilityStartDate, visit.availabilityEndDate);
        await this.assertNoOverlap(tx, dto.visitTypeId, startsAt, endsAt);
        return { ...await tx.visitSlot.create({ data: { visitTypeId: dto.visitTypeId, startsAt, endsAt, capacity: dto.capacity }, select: slotSelect }), reservedSeats: 0 };
      });
    } catch (error) { this.translateUnique(error); throw error; }
  }

  async update(id: string, dto: UpdateSlotDto) {
    if (!Object.values(dto).some((value) => value !== undefined)) throw new BadRequestException('Specificare almeno un campo da aggiornare');
    try {
      return await this.prisma.$transaction(async (tx) => {
        const initial = await tx.visitSlot.findUnique({ where: { id }, select: { visitTypeId: true } });
        if (!initial) throw new NotFoundException();
        await tx.$queryRaw`SELECT id FROM visit_types WHERE id = ${initial.visitTypeId}::uuid FOR UPDATE`;
        await tx.$queryRaw`SELECT id FROM visit_slots WHERE id = ${id}::uuid FOR UPDATE`;
        const current = await tx.visitSlot.findUnique({ where: { id }, include: { visitType: true } });
        if (!current) throw new NotFoundException();
        if (current.status === 'CANCELLED') throw new ConflictException('Una fascia annullata è terminale');
        const nextStatus = dto.status ?? current.status;
        if (current.status === 'CLOSED' && nextStatus === 'OPEN' && (current.startsAt <= new Date() || current.visitType.status !== 'PUBLISHED')) throw new ConflictException('La fascia può essere riaperta solo se futura e pubblicata');
        const aggregate = await tx.booking.aggregate({ where: { slotId: id, status: { in: VALID_BOOKING_STATUSES } }, _sum: { participants: true } });
        const reservedSeats = aggregate._sum.participants ?? 0;
        if (dto.capacity !== undefined && dto.capacity < reservedSeats) throw new ConflictException('Capacità inferiore ai posti già impegnati');
        if (nextStatus === 'CANCELLED' && reservedSeats > 0) throw new ConflictException('La fascia ha prenotazioni valide');
        const startsAt = dto.startsAt ? new Date(dto.startsAt) : current.startsAt;
        if (dto.startsAt) {
          this.assertFuture(startsAt);
          const endsAt = new Date(startsAt.getTime() + current.visitType.durationMinutes * 60_000);
          this.assertWithinVisitRange(startsAt, endsAt, current.visitType.availabilityStartDate, current.visitType.availabilityEndDate);
          await this.assertNoOverlap(tx, current.visitTypeId, startsAt, endsAt, id);
          return { ...await tx.visitSlot.update({ where: { id }, data: { startsAt, endsAt, capacity: dto.capacity, status: dto.status }, select: slotSelect }), reservedSeats };
        }
        return { ...await tx.visitSlot.update({ where: { id }, data: { capacity: dto.capacity, status: dto.status }, select: slotSelect }), reservedSeats };
      });
    } catch (error) { this.translateUnique(error); throw error; }
  }

  private assertFuture(date: Date) { if (!Number.isFinite(date.getTime()) || date <= new Date()) throw new BadRequestException('La fascia deve essere futura'); }
  private assertWithinVisitRange(startsAt: Date, endsAt: Date, from: Date, to: Date) {
    if (startsAt < from || endsAt > to) {
      throw new BadRequestException('L’intera fascia deve rientrare nel range di disponibilità della visita');
    }
  }
  private async assertNoOverlap(tx: Tx, visitTypeId: string, startsAt: Date, endsAt: Date, excludeId?: string) {
    const conflict = await tx.visitSlot.findFirst({ where: { visitTypeId, status: { not: 'CANCELLED' }, id: excludeId ? { not: excludeId } : undefined, startsAt: { lt: endsAt }, endsAt: { gt: startsAt } }, select: { id: true } });
    if (conflict) throw new ConflictException('La fascia si sovrappone a un’altra fascia della stessa visita');
  }
  private translateUnique(error: unknown): never | void {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new ConflictException('Esiste già una fascia con questo orario');
  }
}

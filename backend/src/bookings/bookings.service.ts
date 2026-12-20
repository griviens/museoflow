import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { BookingListQueryDto } from './dto/booking-query.dto';
import { QrTokenService } from '../common/qr-token.service';

const OCCUPYING_STATUSES = ['CONFIRMED', 'CHECKED_IN'];
const bookingInclude = { slot: { include: { visitType: true } } } as const;

@Injectable()
export class BookingsService {
  constructor(private readonly prisma: PrismaService, private readonly qr: QrTokenService) {}

  async getQr(visitorUserId: string, id: string) {
    if (!this.isUuid(id)) throw new NotFoundException();
    const booking = await this.prisma.booking.findFirst({ where: { id, visitorUserId }, include: bookingInclude });
    if (!booking) throw new NotFoundException();
    if (booking.status !== 'CONFIRMED') throw new ConflictException('QR disponibile solo per prenotazioni confermate');
    return { bookingId: booking.id, referenceCode: booking.referenceCode, qrPayload: this.qr.issue(booking.id), validUntil: booking.slot.endsAt };
  }

  async create(visitorUserId: string, dto: CreateBookingDto) {
    const now = new Date();
    const referenceCode = `MF-${String(now.getUTCFullYear()).slice(-2)}-${randomBytes(8).toString('hex').toUpperCase()}`;
    try {
      return await this.prisma.$transaction(async (tx) => {
        // Match the visit-then-slot order used by calendar updates.
        await tx.$queryRaw`SELECT id FROM visit_types WHERE id = (SELECT visit_type_id FROM visit_slots WHERE id = ${dto.slotId}::uuid) FOR UPDATE`;
        const locked = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM visit_slots WHERE id = ${dto.slotId}::uuid FOR UPDATE`;
        if (!locked.length) throw new NotFoundException();
        const slot = await tx.visitSlot.findUnique({ where: { id: dto.slotId }, include: { visitType: true } });
        if (!slot) throw new NotFoundException();
        if (slot.status !== 'OPEN' || slot.visitType.status !== 'PUBLISHED' || slot.startsAt <= new Date() ||
          slot.startsAt < slot.visitType.availabilityStartDate || slot.endsAt > slot.visitType.availabilityEndDate) throw new ConflictException('La fascia non è prenotabile');
        const occupied = await tx.booking.aggregate({ where: { slotId: slot.id, status: { in: OCCUPYING_STATUSES } }, _sum: { participants: true } });
        const reservedSeats = occupied._sum.participants ?? 0;
        if (slot.capacity - reservedSeats < dto.participants) throw new ConflictException('Posti insufficienti per i partecipanti richiesti');
        const booking = await tx.booking.create({ data: { visitorUserId, slotId: slot.id, referenceCode, participants: dto.participants, status: 'CONFIRMED' }, include: bookingInclude });
        await tx.bookingEvent.create({ data: { bookingId: booking.id, eventType: 'BOOKING_CREATED', actorUserId: visitorUserId } });
        return this.toDetail(booking);
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new ConflictException('Riferimento prenotazione duplicato');
      throw error;
    }
  }

  async list(visitorUserId: string, query: BookingListQueryDto) {
    const page = query.page ?? 1; const pageSize = query.pageSize ?? 20;
    const where: Prisma.BookingWhereInput = { visitorUserId };
    const now = new Date();
    if (query.scope === 'cancelled') where.status = 'CANCELLED';
    if (query.scope === 'upcoming') { where.status = { not: 'CANCELLED' }; where.slot = { is: { startsAt: { gte: now } } }; }
    if (query.scope === 'history') { where.status = { not: 'CANCELLED' }; where.slot = { is: { startsAt: { lt: now } } }; }
    const [total, items] = await Promise.all([
      this.prisma.booking.count({ where }),
      this.prisma.booking.findMany({ where, include: bookingInclude, orderBy: [{ slot: { startsAt: 'asc' } }, { id: 'asc' }], skip: (page - 1) * pageSize, take: pageSize }),
    ]);
    return { items: items.map((item) => this.toDetail(item)), page, pageSize, total };
  }

  async get(visitorUserId: string, id: string) {
    if (!this.isUuid(id)) throw new NotFoundException();
    const booking = await this.prisma.booking.findFirst({ where: { id, visitorUserId }, include: bookingInclude });
    if (!booking) throw new NotFoundException();
    return this.toDetail(booking);
  }

  async cancel(visitorUserId: string, id: string) {
    if (!this.isUuid(id)) throw new NotFoundException();
    return this.prisma.$transaction(async (tx) => {
      const ownerBooking = await tx.booking.findFirst({ where: { id, visitorUserId }, select: { slotId: true } });
      if (!ownerBooking) throw new NotFoundException();
      // Serializes cancellation with booking creation and administrative capacity changes.
      const locked = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM visit_slots WHERE id = ${ownerBooking.slotId}::uuid FOR UPDATE`;
      if (!locked.length) throw new NotFoundException();
      const booking = await tx.booking.findFirst({ where: { id, visitorUserId }, include: bookingInclude });
      if (!booking) throw new NotFoundException();
      if (booking.status !== 'CONFIRMED') throw new ConflictException('È possibile annullare solo prenotazioni confermate');
      if (booking.slot.startsAt <= new Date()) throw new ConflictException('La fascia è già iniziata');
      const updated = await tx.booking.update({ where: { id }, data: { status: 'CANCELLED', cancelledAt: new Date() }, include: bookingInclude });
      await tx.bookingEvent.create({ data: { bookingId: id, eventType: 'BOOKING_CANCELLED', actorUserId: visitorUserId } });
      return this.toDetail(updated);
    });
  }

  private toDetail(booking: { id: string; referenceCode: string; slotId: string; participants: number; status: string; createdAt: Date; slot: { startsAt: Date; endsAt: Date; visitType: { title: string } } }) {
    return { id: booking.id, referenceCode: booking.referenceCode, visitTitle: booking.slot.visitType.title, slotId: booking.slotId, startsAt: booking.slot.startsAt, endsAt: booking.slot.endsAt, participants: booking.participants, status: booking.status, createdAt: booking.createdAt, qrAvailable: booking.status === 'CONFIRMED' };
  }
  private isUuid(value: string) { return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value); }
}

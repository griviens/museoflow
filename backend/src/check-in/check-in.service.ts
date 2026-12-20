import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { QrTokenService } from '../common/qr-token.service';
import { AdminBookingQueryDto } from './dto/admin-booking-query.dto';
import { CheckInDto } from './dto/check-in.dto';
import { QrResolveDto } from './dto/qr-resolve.dto';
import { dateRange, isValidCalendarDate } from '../slots/time.util';

const detailInclude = { slot: { include: { visitType: true } } } as const;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
@Injectable()
export class CheckInService {
  constructor(private readonly prisma: PrismaService, private readonly qr: QrTokenService) {}

  async search(query: AdminBookingQueryDto) {
    let startsAt: Prisma.DateTimeFilter | undefined;
    if (query.from || query.to) {
      const from = query.from ?? query.to!; const to = query.to ?? query.from!;
      if (!isValidCalendarDate(from) || !isValidCalendarDate(to)) throw new BadRequestException('Date non valide');
      const range = dateRange(from, to);
      if (!range) throw new BadRequestException('Intervallo date non valido');
      startsAt = { gte: range.start, lt: range.end };
    }
    const where: Prisma.BookingWhereInput = {
      status: query.status,
      slotId: query.slotId,
      referenceCode: query.reference ? { contains: query.reference, mode: 'insensitive' } : undefined,
      slot: startsAt ? { is: { startsAt } } : undefined,
    };
    const page = query.page ?? 1, pageSize = query.pageSize ?? 20;
    const [total, records] = await Promise.all([
      this.prisma.booking.count({ where }),
      this.prisma.booking.findMany({ where, include: detailInclude, orderBy: [{ slot: { startsAt: 'asc' } }, { id: 'asc' }], skip: (page - 1) * pageSize, take: pageSize }),
    ]);
    return { items: records.map((b) => this.toDetail(b)), page, pageSize, total };
  }

  async cancel(id: string, operatorId: string) {
    if (!uuid.test(id)) throw new NotFoundException();
    return this.prisma.$transaction(async (tx) => {
      const initial = await tx.booking.findUnique({ where: { id }, select: { slotId: true } });
      if (!initial) throw new NotFoundException();
      await tx.$queryRaw`SELECT id FROM visit_slots WHERE id = ${initial.slotId}::uuid FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM bookings WHERE id = ${id}::uuid FOR UPDATE`;
      const booking = await tx.booking.findUnique({ where: { id }, include: detailInclude });
      if (!booking) throw new NotFoundException();
      if (booking.status !== 'CONFIRMED' || booking.slot.startsAt <= new Date()) throw new ConflictException('Annullamento operativo non consentito');
      const updated = await tx.booking.update({ where: { id }, data: { status: 'CANCELLED', cancelledAt: new Date() }, include: detailInclude });
      await tx.bookingEvent.create({ data: { bookingId: id, eventType: 'BOOKING_CANCELLED', actorUserId: operatorId } });
      return this.toDetail(updated);
    });
  }

  async resolve(dto: QrResolveDto) {
    const id = this.qr.verify(dto.qrPayload);
    const booking = await this.prisma.booking.findUnique({ where: { id }, include: { ...detailInclude, visitorUser: { select: { displayName: true } }, checkIn: { select: { id: true } } } });
    if (!booking) throw new NotFoundException();
    this.assertCheckIn(booking);
    return { bookingId: booking.id, referenceCode: booking.referenceCode, visitorName: booking.visitorUser.displayName, participants: booking.participants, visitTitle: booking.slot.visitType.title, startsAt: booking.slot.startsAt, bookingStatus: booking.status, canCheckIn: true };
  }

  async checkIn(dto: CheckInDto, operatorId: string) {
    const id = dto.method === 'QR' ? this.qr.verify(dto.qrPayload!) : dto.bookingId!;
    if (!uuid.test(id)) throw new BadRequestException('Identificativo prenotazione non valido');
    try {
      return await this.prisma.$transaction(async (tx) => {
        const initial = await tx.booking.findUnique({ where: { id }, select: { slotId: true } });
        if (!initial) throw new NotFoundException();
        await tx.$queryRaw`SELECT id FROM visit_slots WHERE id = ${initial.slotId}::uuid FOR UPDATE`;
        await tx.$queryRaw`SELECT id FROM bookings WHERE id = ${id}::uuid FOR UPDATE`;
        const booking = await tx.booking.findUnique({ where: { id }, include: { ...detailInclude, checkIn: { select: { id: true } } } });
        if (!booking) throw new NotFoundException();
        this.assertCheckIn(booking);
        const checkedInAt = new Date();
        const record = await tx.checkIn.create({ data: { bookingId: id, operatorUserId: operatorId, method: dto.method, checkedInAt } });
        await tx.booking.update({ where: { id }, data: { status: 'CHECKED_IN', checkedInAt } });
        await tx.bookingEvent.create({ data: { bookingId: id, eventType: 'CHECK_IN_CONFIRMED', actorUserId: operatorId } });
        return record;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new ConflictException('Check-in già registrato');
      throw error;
    }
  }

  private assertCheckIn(booking: { status: string; slot: { startsAt: Date; endsAt: Date }; checkIn?: { id: string } | null }) {
    if (booking.status !== 'CONFIRMED' || booking.checkIn) throw new ConflictException('Prenotazione non più valida per il check-in');
    const now = new Date();
    if (now < new Date(booking.slot.startsAt.getTime() - 30 * 60_000) || now > booking.slot.endsAt) throw new ConflictException('Fuori dalla finestra di check-in');
  }

  private toDetail(b: { id: string; referenceCode: string; slotId: string; participants: number; status: string; createdAt: Date; slot: { startsAt: Date; endsAt: Date; visitType: { title: string } } }) {
    return { id: b.id, referenceCode: b.referenceCode, visitTitle: b.slot.visitType.title, slotId: b.slotId, startsAt: b.slot.startsAt, endsAt: b.slot.endsAt, participants: b.participants, status: b.status, createdAt: b.createdAt, qrAvailable: b.status === 'CONFIRMED' };
  }
}

import { BadRequestException, ConflictException } from '@nestjs/common';
import { CheckInService } from '../src/check-in/check-in.service';
import { QrTokenService } from '../src/common/qr-token.service';
import { PrismaService } from '../src/prisma/prisma.service';

const bookingId = '9a2c2d61-bde2-45c9-bc8f-afc30e7f7001';
const operatorId = '8a2c2d61-bde2-45c9-bc8f-afc30e7f7001';
const baseBooking = (startsAt = new Date(Date.now() - 5 * 60_000), endsAt = new Date(Date.now() + 55 * 60_000)) => ({ id: bookingId, visitorUserId: '7a2c2d61-bde2-45c9-bc8f-afc30e7f7001', slotId: '6a2c2d61-bde2-45c9-bc8f-afc30e7f7001', referenceCode: 'MF-26-TEST', participants: 2, status: 'CONFIRMED', createdAt: new Date(), slot: { startsAt, endsAt, visitType: { title: 'Visita' } }, visitorUser: { displayName: 'Giulia' }, checkIn: null });
describe('QR e check-in API-019/020', () => {
  type Tx = { booking: { findUnique: jest.Mock; update: jest.Mock }; $queryRaw: jest.Mock; checkIn: { create: jest.Mock }; bookingEvent: { create: jest.Mock } };
  let prisma: { $transaction: jest.Mock; booking: { findUnique: jest.Mock }; tx: Tx }; let service: CheckInService; let booking: ReturnType<typeof baseBooking>; let checked = false;
  beforeEach(() => {
    process.env.JWT_ACCESS_SECRET = 'test-secret-with-more-than-thirty-two-characters';
    booking = baseBooking(); checked = false;
    const tx = {
      booking: { findUnique: jest.fn(async () => ({ ...booking, checkIn: checked ? { id: 'check-1' } : null })), update: jest.fn(async () => { booking.status = 'CHECKED_IN'; }) },
      $queryRaw: jest.fn(async () => [{ id: 'lock' }]),
      checkIn: { create: jest.fn(async () => { if (checked) throw { code: 'P2002' }; checked = true; return { id: 'check-1', bookingId, operatorUserId: operatorId, method: 'MANUAL', checkedInAt: new Date() }; }) },
      bookingEvent: { create: jest.fn(async () => ({})) },
    };
    prisma = { $transaction: jest.fn((callback: (value: Tx) => Promise<unknown>) => callback(tx)), booking: { findUnique: jest.fn(async () => booking) }, tx };
    service = new CheckInService(prisma as unknown as PrismaService, new QrTokenService());
  });
  it('firma un riferimento senza PII e rifiuta payload alterati', async () => {
    const qr = new QrTokenService().issue(bookingId);
    expect(qr).toMatch(/^MF1\.[^.]+\.[A-Za-z0-9_-]{43}$/);
    expect(qr).not.toContain('Giulia');
    expect(new QrTokenService().verify(qr)).toBe(bookingId);
    expect(() => new QrTokenService().verify(qr.slice(0, -1) + (qr.endsWith('A') ? 'B' : 'A'))).toThrow(BadRequestException);
  });
  it('risolve prenotazione valida e applica finestra da -30 minuti a endsAt incluso', async () => {
    expect((await service.resolve({ qrPayload: new QrTokenService().issue(bookingId) })).canCheckIn).toBe(true);
    booking.slot.startsAt = new Date(Date.now() + 30 * 60_000 + 1000);
    await expect(service.resolve({ qrPayload: new QrTokenService().issue(bookingId) })).rejects.toThrow(ConflictException);
    booking.slot.startsAt = new Date(Date.now() - 60 * 60_000); booking.slot.endsAt = new Date(Date.now() - 1);
    await expect(service.resolve({ qrPayload: new QrTokenService().issue(bookingId) })).rejects.toThrow(ConflictException);
  });
  it('rifiuta la registrazione fuori finestra senza scrivere accesso, stato o evento', async () => {
    const now = Date.now();
    booking.slot.startsAt = new Date(now + 31 * 60_000);
    booking.slot.endsAt = new Date(now + 90 * 60_000);
    await expect(service.checkIn({ method: 'MANUAL', bookingId }, operatorId)).rejects.toThrow(ConflictException);
    booking.slot.startsAt = new Date(now - 60 * 60_000);
    booking.slot.endsAt = new Date(now - 1);
    await expect(service.checkIn({ method: 'MANUAL', bookingId }, operatorId)).rejects.toThrow(ConflictException);
    expect(prisma.tx.checkIn.create).not.toHaveBeenCalled();
    expect(prisma.tx.booking.update).not.toHaveBeenCalled();
    expect(prisma.tx.bookingEvent.create).not.toHaveBeenCalled();
  });
  it('registra una sola volta ingresso manuale e scrive lo stato', async () => {
    const result = await service.checkIn({ method: 'MANUAL', bookingId }, operatorId);
    expect(result.method).toBe('MANUAL'); expect(booking.status).toBe('CHECKED_IN');
    await expect(service.checkIn({ method: 'MANUAL', bookingId }, operatorId)).rejects.toThrow(ConflictException);
    expect(prisma.tx.bookingEvent.create).toHaveBeenCalledWith({ data: { bookingId, eventType: 'CHECK_IN_CONFIRMED', actorUserId: operatorId } });
  });
});

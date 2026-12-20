/* eslint-disable @typescript-eslint/no-explicit-any */
import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { JwtService } from '@nestjs/jwt';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { setup } from '../src/setup';
import { ApiErrorFilter } from '../src/common/api-error.filter';

const visitorId = 'c0d4863f-b0a2-4c0d-9f4e-35a29f4de002';
const otherVisitorId = 'c0d4863f-b0a2-4c0d-9f4e-35a29f4de004';
const slotId = 'c0d4863f-b0a2-4c0d-9f4e-35a29f4de003';
const bookingId = 'c0d4863f-b0a2-4c0d-9f4e-35a29f4de005';

function makeDb() {
  const slots = [{ id: slotId, visitTypeId: 'c0d4863f-b0a2-4c0d-9f4e-35a29f4de001', startsAt: new Date(Date.now() + 86_400_000), endsAt: new Date(Date.now() + 90_000_000), capacity: 2, status: 'OPEN', visitType: { title: 'Percorso', status: 'PUBLISHED', availabilityStartDate: new Date(0), availabilityEndDate: new Date(Date.now() + 172_800_000) } }];
  const bookings: any[] = []; const events: any[] = []; let sequence = 10;
  const matchWhere = (row: any, where: any) => {
    if (where.visitorUserId && row.visitorUserId !== where.visitorUserId) return false;
    if (where.id && row.id !== where.id) return false;
    if (where.status === 'CANCELLED' && row.status !== 'CANCELLED') return false;
    if (where.status?.not === 'CANCELLED' && row.status === 'CANCELLED') return false;
    const time = row.slot.startsAt.getTime();
    if (where.slot?.is?.startsAt?.gte && time < where.slot.is.startsAt.gte.getTime()) return false;
    if (where.slot?.is?.startsAt?.lt && time >= where.slot.is.startsAt.lt.getTime()) return false;
    return true;
  };
  const model = {
    visitSlot: {
      findUnique: jest.fn(async ({ where }: any) => slots.find((s) => s.id === where.id) ?? null),
    },
    booking: {
      aggregate: jest.fn(async ({ where }: any) => ({ _sum: { participants: bookings.filter((b) => b.slotId === where.slotId && where.status.in.includes(b.status)).reduce((n, b) => n + b.participants, 0) || null } })),
      create: jest.fn(async ({ data }: any) => { const slot = slots.find((s) => s.id === data.slotId)!; const item = { id: bookingId.replace(/5$/, String(sequence++)), createdAt: new Date(), ...data, slot }; bookings.push(item); return item; }),
      findFirst: jest.fn(async ({ where, select }: any) => { const item = bookings.find((b) => matchWhere(b, where)); return item ? select ? { slotId: item.slotId } : item : null; }),
      findMany: jest.fn(async ({ where, skip, take }: any) => bookings.filter((b) => matchWhere(b, where)).sort((a,b) => a.slot.startsAt.getTime()-b.slot.startsAt.getTime()).slice(skip, skip+take)),
      count: jest.fn(async ({ where }: any) => bookings.filter((b) => matchWhere(b, where)).length),
      update: jest.fn(async ({ where, data }: any) => { const item = bookings.find((b) => b.id === where.id)!; Object.assign(item, data); return item; }),
    },
    bookingEvent: { create: jest.fn(async ({ data }: any) => { const event = { id: `event-${events.length+1}`, occurredAt: new Date(), ...data }; events.push(event); return event; }) },
    $queryRaw: jest.fn(async (query: any) => [{ id: query.values[0] }]),
  };
  const db = { ...model, $transaction: jest.fn(async (fn: (tx: typeof model) => Promise<unknown>) => {
    const bookingSnapshot = structuredClone(bookings); const eventSnapshot = structuredClone(events);
    try { return await fn(model); } catch (error) { bookings.splice(0, bookings.length, ...bookingSnapshot); events.splice(0, events.length, ...eventSnapshot); throw error; }
  }) };
  return { db, bookings, events, slots, model };
}

describe('Incremento 3 · prenotazioni personali', () => {
  let app: INestApplication; let memory: ReturnType<typeof makeDb>;
  beforeEach(async () => {
    process.env.JWT_ACCESS_SECRET = 'test-secret-with-at-least-thirty-two-characters';
    process.env.JWT_ISSUER = 'museoflow'; process.env.JWT_AUDIENCE = 'museoflow-api'; process.env.APP_ENV = 'test'; process.env.SWAGGER_ENABLED = 'true';
    memory = makeDb();
    const module = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(PrismaService).useValue(memory.db).compile();
    app = module.createNestApplication(); setup(app);
    app.useGlobalPipes(new (await import('@nestjs/common')).ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }));
    app.useGlobalFilters(new ApiErrorFilter()); await app.init();
  });
  afterEach(async () => { if (app) await app.close(); });
  async function bearer(id = visitorId, role: 'VISITOR'|'ADMIN' = 'VISITOR') { return `Bearer ${await app.get(JwtService).signAsync({ role }, { subject: id })}`; }

  it('TA-05 parziale: crea CONFIRMED, genera referenceCode, lega il proprietario al JWT e registra l’evento', async () => {
    const response = await request(app.getHttpServer()).post('/api/v1/me/bookings').set('Authorization', await bearer()).send({ slotId, participants: 2 }).expect(201);
    expect(response.body).toMatchObject({ visitTitle: 'Percorso', slotId, participants: 2, status: 'CONFIRMED', qrAvailable: true });
    expect(response.body.referenceCode).toMatch(/^MF-\d{2}-[A-F0-9]{16}$/);
    expect(memory.bookings[0].visitorUserId).toBe(visitorId);
    expect(memory.events[0]).toMatchObject({ bookingId: response.body.id, eventType: 'BOOKING_CREATED', actorUserId: visitorId });
    await request(app.getHttpServer()).post('/api/v1/me/bookings').set('Authorization', await bearer(otherVisitorId)).send({ slotId, participants: 1, visitorUserId: visitorId }).expect(400);
    await request(app.getHttpServer()).post('/api/v1/me/bookings').set('Authorization', await bearer()).send({ slotId, participants: 0 }).expect(400);
  });

  it('TA-07: non rivela la prenotazione a un altro VISITOR, neanche per annullarla', async () => {
    memory.bookings.push({ id: bookingId, visitorUserId: visitorId, slotId, referenceCode: 'MF-26-0123456789ABCDEF', participants: 1, status: 'CONFIRMED', createdAt: new Date(), slot: memory.slots[0] });
    await request(app.getHttpServer()).get(`/api/v1/me/bookings/${bookingId}`).set('Authorization', await bearer(otherVisitorId)).expect(404);
    await request(app.getHttpServer()).post(`/api/v1/me/bookings/${bookingId}/cancel`).set('Authorization', await bearer(otherVisitorId)).expect(404);
    await request(app.getHttpServer()).get(`/api/v1/me/bookings/${bookingId}`).expect(401);
    await request(app.getHttpServer()).get(`/api/v1/me/bookings/${bookingId}`).set('Authorization', await bearer(visitorId, 'ADMIN')).expect(403);
  });

  it('TA-08: annulla solo CONFIRMED prima dell’inizio e libera i posti nello stesso commit', async () => {
    memory.bookings.push({ id: bookingId, visitorUserId: visitorId, slotId, referenceCode: 'MF-26-0123456789ABCDEF', participants: 2, status: 'CONFIRMED', createdAt: new Date(), slot: memory.slots[0] });
    const cancelled = await request(app.getHttpServer()).post(`/api/v1/me/bookings/${bookingId}/cancel`).set('Authorization', await bearer()).expect(200);
    expect(cancelled.body.status).toBe('CANCELLED'); expect(cancelled.body.qrAvailable).toBe(false);
    expect(memory.events).toHaveLength(1); expect(memory.events[0].eventType).toBe('BOOKING_CANCELLED');
    expect((await request(app.getHttpServer()).post('/api/v1/me/bookings').set('Authorization', await bearer()).send({ slotId, participants: 2 }).expect(201)).body.status).toBe('CONFIRMED');
    await request(app.getHttpServer()).post(`/api/v1/me/bookings/${bookingId}/cancel`).set('Authorization', await bearer()).expect(409);
  });

  it('rifiuta slot non prenotabili e rollbacka booking/evento quando il secondo insert fallisce', async () => {
    memory.slots[0].visitType.status = 'DRAFT';
    await request(app.getHttpServer()).post('/api/v1/me/bookings').set('Authorization', await bearer()).send({ slotId, participants: 1 }).expect(409);
    memory.slots[0].visitType.status = 'PUBLISHED';
    memory.model.bookingEvent.create.mockRejectedValueOnce(new Error('event insert failed'));
    await request(app.getHttpServer()).post('/api/v1/me/bookings').set('Authorization', await bearer()).send({ slotId, participants: 1 }).expect(500);
    expect(memory.bookings).toHaveLength(0); expect(memory.events).toHaveLength(0);
  });

  it('rifiuta partecipanti oltre il residuo e prenotazioni su fasce già iniziate', async () => {
    memory.slots[0].capacity = 1;
    await request(app.getHttpServer()).post('/api/v1/me/bookings').set('Authorization', await bearer()).send({ slotId, participants: 2 }).expect(409);
    memory.slots[0].startsAt = new Date(Date.now() - 1_000);
    memory.bookings.push({ id: bookingId, visitorUserId: visitorId, slotId, referenceCode: 'MF-26-0123456789ABCDEF', participants: 1, status: 'CONFIRMED', createdAt: new Date(), slot: memory.slots[0] });
    await request(app.getHttpServer()).post(`/api/v1/me/bookings/${bookingId}/cancel`).set('Authorization', await bearer()).expect(409);
  });

  it('TA-09: filtra, pagina e conta solo le prenotazioni del VISITOR corrente', async () => {
    const old = { ...memory.slots[0], startsAt: new Date(Date.now() - 86_400_000) };
    memory.bookings.push(
      { id: bookingId, visitorUserId: visitorId, slotId, referenceCode: 'MF-26-OLD000000000001', participants: 1, status: 'CHECKED_IN', createdAt: new Date(), slot: old },
      { id: `${bookingId.slice(0,-1)}6`, visitorUserId: visitorId, slotId, referenceCode: 'MF-26-CAN000000000001', participants: 1, status: 'CANCELLED', createdAt: new Date(), slot: memory.slots[0] },
      { id: `${bookingId.slice(0,-1)}7`, visitorUserId: otherVisitorId, slotId, referenceCode: 'MF-26-OTH000000000001', participants: 1, status: 'CONFIRMED', createdAt: new Date(), slot: memory.slots[0] },
    );
    const history = await request(app.getHttpServer()).get('/api/v1/me/bookings?scope=history&page=1&pageSize=1').set('Authorization', await bearer()).expect(200);
    expect(history.body).toMatchObject({ page: 1, pageSize: 1, total: 1 }); expect(history.body.items[0].status).toBe('CHECKED_IN');
    const cancelled = await request(app.getHttpServer()).get('/api/v1/me/bookings?scope=cancelled').set('Authorization', await bearer()).expect(200);
    expect(cancelled.body).toMatchObject({ total: 1 }); expect(cancelled.body.items[0].status).toBe('CANCELLED');
    await request(app.getHttpServer()).get('/api/v1/me/bookings?pageSize=101').set('Authorization', await bearer()).expect(400);
  });
});

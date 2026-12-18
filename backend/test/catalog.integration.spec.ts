/* eslint-disable @typescript-eslint/no-explicit-any */
import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import { setup } from '../src/setup';
import { ApiErrorFilter } from '../src/common/api-error.filter';

const visitId = 'c0d4863f-b0a2-4c0d-9f4e-35a29f4de002';
const slotId = 'c0d4863f-b0a2-4c0d-9f4e-35a29f4de003';
const slotTime = new Date(Date.now() + 86_400_000);

describe('Incremento 2 · API catalogo e backoffice', () => {
  let app: INestApplication;
  const visitType = { id: visitId, title: 'Percorso', description: 'Descrizione', durationMinutes: 60, availabilityStartDate: new Date('2026-01-01T00:00:00Z'), availabilityEndDate: new Date('2029-01-01T00:00:00Z'), status: 'PUBLISHED', createdAt: new Date() };
  const visitSlot = { id: slotId, visitTypeId: visitId, startsAt: slotTime, endsAt: new Date(slotTime.getTime() + 3_600_000), capacity: 10, status: 'OPEN', visitType };
  const visits = {
    findMany: jest.fn(), findFirst: jest.fn(), findUnique: jest.fn(), create: jest.fn(), update: jest.fn(), count: jest.fn(),
  };
  const slots = { findMany: jest.fn(), findUnique: jest.fn(), findFirst: jest.fn(), create: jest.fn(), update: jest.fn() };
  const booking = { aggregate: jest.fn() };
  const tx = { visitType: visits, visitSlot: slots, booking, $queryRaw: jest.fn().mockResolvedValue([{ id: visitId }]) };
  const db = { ...tx, $transaction: jest.fn(async (fn: (value: typeof tx) => unknown) => fn(tx)) };

  beforeEach(async () => {
    jest.clearAllMocks();
    process.env.JWT_ACCESS_SECRET = 'test-secret-with-at-least-thirty-two-characters';
    process.env.JWT_ISSUER = 'museoflow'; process.env.JWT_AUDIENCE = 'museoflow-api'; process.env.APP_ENV = 'test'; process.env.SWAGGER_ENABLED = 'true';
    const module = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(PrismaService).useValue(db).compile();
    app = module.createNestApplication(); setup(app);
    app.useGlobalPipes(new (await import('@nestjs/common')).ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }));
    app.useGlobalFilters(new ApiErrorFilter()); await app.init();
    visits.findMany.mockResolvedValue([{ ...visitType, status: 'PUBLISHED' }]);
    visits.findFirst.mockResolvedValue({ ...visitType });
    visits.findUnique.mockResolvedValue({ ...visitType });
    visits.create.mockImplementation(async ({ data }: any) => ({ id: visitId, ...data }));
    visits.update.mockImplementation(async ({ data }: any) => ({ ...visitType, ...data }));
    visits.count.mockResolvedValue(0);
    slots.findMany.mockResolvedValue([{ ...visitSlot, bookings: [{ participants: 3 }] }]);
    slots.findUnique.mockResolvedValue({ ...visitSlot });
    slots.findFirst.mockResolvedValue(null);
    slots.create.mockImplementation(async ({ data }: any) => ({ id: slotId, ...data }));
    slots.update.mockImplementation(async ({ data }: any) => ({ ...visitSlot, ...data }));
    booking.aggregate.mockResolvedValue({ _sum: { participants: 5 } });
  });
  afterEach(async () => { if (app) await app.close(); });
  async function bearer(role: 'VISITOR'|'OPERATOR'|'ADMIN') { return `Bearer ${await app.get(JwtService).signAsync({ role }, { subject: `user-${role}` })}`; }

  it('TA-01: espone soltanto visite pubblicate in elenco e dettaglio', async () => {
    const list = await request(app.getHttpServer()).get('/api/v1/public/visits').expect(200);
    expect(list.body.items).toHaveLength(1); expect(visits.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { status: 'PUBLISHED' } }));
    await request(app.getHttpServer()).get(`/api/v1/public/visits/${visitId}`).expect(200).expect(({ body }) => expect(body.id).toBe(visitId));
    visits.findFirst.mockResolvedValueOnce(null);
    await request(app.getHttpServer()).get(`/api/v1/public/visits/${visitId}`).expect(404);
  });

  it('TA-02: filtra la capienza, calcola l’occupazione prevista e marca la prima fascia consigliata', async () => {
    const response = await request(app.getHttpServer()).get(`/api/v1/public/visits/${visitId}/slots?date=${slotTime.toISOString().slice(0, 10)}&participants=6`).expect(200);
    expect(response.body).toHaveLength(1);
    expect(response.body[0]).toMatchObject({ remainingSeats: 7, projectedOccupancy: 0.9, isRecommended: true });
    slots.findMany.mockResolvedValueOnce([{ ...visitSlot, bookings: [{ participants: 6 }] }]);
    await request(app.getHttpServer()).get(`/api/v1/public/visits/${visitId}/slots?date=${slotTime.toISOString().slice(0, 10)}&participants=5`).expect(200).expect(({ body }) => expect(body).toHaveLength(0));
    await request(app.getHttpServer()).get(`/api/v1/public/visits/${visitId}/slots?date=2026-02-31&participants=1`).expect(400);
    slots.findMany.mockResolvedValueOnce([{ ...visitSlot, bookings: [{ participants: 3 }] }]);
    await request(app.getHttpServer()).get(`/api/v1/public/visits/${visitId}/slots`).expect(200).expect(({ body }) => expect(body[0]).toMatchObject({ remainingSeats: 7, projectedOccupancy: null, isRecommended: false }));
  });

  it('TA-15/TA-20: OPERATOR consulta, VISITOR è negato e le modifiche sono riservate ad ADMIN', async () => {
    await request(app.getHttpServer()).get('/api/v1/admin/visits').expect(401);
    for (const [path, method] of [['/api/v1/admin/visits','get'],['/api/v1/admin/visits','post'],[`/api/v1/admin/visits/${visitId}`,'patch'],['/api/v1/admin/slots','post'],[`/api/v1/admin/slots/${slotId}`,'patch']] as const) {
      await request(app.getHttpServer())[method](path).set('Authorization', await bearer('VISITOR')).send({}).expect(403);
    }
    await request(app.getHttpServer()).get('/api/v1/admin/visits').set('Authorization', await bearer('OPERATOR')).expect(200);
    for (const [path, method] of [['/api/v1/admin/visits','post'],[`/api/v1/admin/visits/${visitId}`,'patch'],['/api/v1/admin/slots','post'],[`/api/v1/admin/slots/${slotId}`,'patch']] as const) {
      await request(app.getHttpServer())[method](path).set('Authorization', await bearer('OPERATOR')).send({}).expect(403);
    }
    await request(app.getHttpServer()).get('/api/v1/admin/slots').set('Authorization', await bearer('VISITOR')).expect(403);
    await request(app.getHttpServer()).get(`/api/v1/admin/slots?visitTypeId=${visitId}`).set('Authorization', await bearer('OPERATOR')).expect(200);
    await request(app.getHttpServer()).get('/api/v1/admin/slots?from=2026-12-19').set('Authorization', await bearer('OPERATOR')).expect(400);
    await request(app.getHttpServer()).post('/api/v1/admin/visits').set('Authorization', await bearer('ADMIN')).send({ title: 'Nuova visita', description: '', durationMinutes: 30, availableFrom: '2026-12-18T08:00:00Z', availableUntil: '2027-01-19T00:00:00Z' }).expect(201).expect(({ body }) => { expect(body.status).toBe('DRAFT'); expect(body.availableFrom).toBe('2026-12-18T08:00:00.000Z'); });
    await request(app.getHttpServer()).post('/api/v1/admin/visits').set('Authorization', await bearer('ADMIN')).send({ title: 'Range errato', description: '', durationMinutes: 30, availableFrom: '2027-01-18T00:00:00Z', availableUntil: '2026-12-18T00:00:00Z' }).expect(400);
    slots.findFirst.mockResolvedValueOnce({ id: slotId });
    await request(app.getHttpServer()).patch(`/api/v1/admin/visits/${visitId}`).set('Authorization', await bearer('ADMIN')).send({ status: 'PUBLISHED' }).expect(200);
    await request(app.getHttpServer()).patch(`/api/v1/admin/visits/${visitId}`).set('Authorization', await bearer('ADMIN')).send({}).expect(400);
  });

  it('TA-16: rifiuta capacità sotto il residuo riservato e vieta l’annullamento con prenotazioni', async () => {
    await request(app.getHttpServer()).patch(`/api/v1/admin/slots/${slotId}`).set('Authorization', await bearer('ADMIN')).send({ capacity: 4 }).expect(409);
    await request(app.getHttpServer()).patch(`/api/v1/admin/slots/${slotId}`).set('Authorization', await bearer('ADMIN')).send({ status: 'CANCELLED' }).expect(409);
    booking.aggregate.mockResolvedValue({ _sum: { participants: 0 } });
    await request(app.getHttpServer()).patch(`/api/v1/admin/slots/${slotId}`).set('Authorization', await bearer('ADMIN')).send({ status: 'CLOSED' }).expect(200);
    slots.findUnique.mockResolvedValue({ ...visitSlot, status: 'CANCELLED' });
    await request(app.getHttpServer()).patch(`/api/v1/admin/slots/${slotId}`).set('Authorization', await bearer('ADMIN')).send({ status: 'OPEN' }).expect(409);
    slots.findUnique.mockResolvedValue({ ...visitSlot });
    slots.findFirst.mockResolvedValueOnce({ id: slotId });
    await request(app.getHttpServer()).post('/api/v1/admin/slots').set('Authorization', await bearer('ADMIN')).send({ visitTypeId: visitId, startsAt: new Date(slotTime.getTime() + 30_000).toISOString(), capacity: 10 }).expect(409);
    slots.findFirst.mockResolvedValue(null);
    await request(app.getHttpServer()).post('/api/v1/admin/slots').set('Authorization', await bearer('ADMIN')).send({ visitTypeId: visitId, startsAt: '2029-01-01T10:00:00.000Z', capacity: 10 }).expect(400);
    await request(app.getHttpServer()).post('/api/v1/admin/slots').set('Authorization', await bearer('ADMIN')).send({ visitTypeId: visitId, startsAt: '2028-12-31T23:30:00.000Z', capacity: 10 }).expect(400);
  });
});

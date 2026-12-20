import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { JwtService } from '@nestjs/jwt';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { setup } from '../src/setup';
import { SmartBookingService } from '../src/smart-booking/smart-booking.service';
import { aggregateDashboard } from '../src/dashboard/dashboard.service';

const visitId = 'c0d4863f-b0a2-4c0d-9f4e-35a29f4de002';
const aId = 'c0d4863f-b0a2-4c0d-9f4e-35a29f4de003';
const bId = 'c0d4863f-b0a2-4c0d-9f4e-35a29f4de004';
const cId = 'c0d4863f-b0a2-4c0d-9f4e-35a29f4de005';
const dId = 'c0d4863f-b0a2-4c0d-9f4e-35a29f4de006';
const visitTitle = 'Percorso della collezione';
const testDate = '2030-07-12';
const slot = (id: string, hourUtc: number, capacity: number, participants: number[]) => ({
  id, visitTypeId: visitId, visitType: { title: visitTitle }, startsAt: new Date(Date.UTC(2030, 6, 12, hourUtc)), endsAt: new Date(Date.UTC(2030, 6, 12, hourUtc + 1)), capacity,
  bookings: participants.map((count) => ({ participants: count })),
});

describe('Incremento 5 · Smart Booking e dashboard', () => {
  let app: INestApplication;
  const visitType = { findFirst: jest.fn() };
  const visitSlot = { findMany: jest.fn(), findUnique: jest.fn(), findFirst: jest.fn(), create: jest.fn(), update: jest.fn() };
  const booking = { aggregate: jest.fn() };
  const db = { visitType, visitSlot, booking, $queryRaw: jest.fn(), $transaction: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    process.env.JWT_ACCESS_SECRET = 'test-secret-with-at-least-thirty-two-characters';
    process.env.JWT_ISSUER = 'museoflow'; process.env.JWT_AUDIENCE = 'museoflow-api'; process.env.APP_ENV = 'test'; process.env.SWAGGER_ENABLED = 'true';
    visitType.findFirst.mockResolvedValue({ id: visitId, availabilityStartDate: new Date('2020-01-01T00:00:00Z'), availabilityEndDate: new Date('2040-12-31T00:00:00Z') });
    visitSlot.findMany.mockResolvedValue([
      slot(aId, 8, 20, [4, 2]),
      slot(bId, 9, 10, [2]),
      slot(cId, 11, 5, [1]),
      slot(dId, 12, 5, [4]),
    ]);
    const module = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(PrismaService).useValue(db).compile();
    app = module.createNestApplication(); setup(app);
    const { ValidationPipe } = await import('@nestjs/common');
    app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true })); await app.init();
  });
  afterEach(async () => { if (app) await app.close(); });
  async function bearer(role: 'VISITOR'|'OPERATOR'|'ADMIN') { return `Bearer ${await app.get(JwtService).signAsync({ role }, { subject: `user-${role}` })}`; }

  it('TA-02: calcola l’occupazione con capienze diverse, include CHECKED_IN e filtra gruppi senza residuo', async () => {
    const response = await request(app.getHttpServer()).get(`/api/v1/public/visits/${visitId}/slots?date=${testDate}&participants=2`).expect(200);
    expect(response.body.map((item: { id: string }) => item.id)).toEqual([aId, bId, cId]);
    expect(response.body[0]).toMatchObject({ remainingSeats: 14, projectedOccupancy: 0.4, isRecommended: true });
    expect(response.body[1]).toMatchObject({ remainingSeats: 8, projectedOccupancy: 0.4, isRecommended: false });
    expect(response.body[2]).toMatchObject({ remainingSeats: 4, projectedOccupancy: 0.6, isRecommended: false });
    expect(visitSlot.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ status: 'OPEN', startsAt: expect.objectContaining({ gt: expect.any(Date) }) }), select: expect.objectContaining({ bookings: { where: { status: { in: ['CONFIRMED', 'CHECKED_IN'] } }, select: { participants: true } } }) }));
  });

  it('TA-02: ordina deterministicamente per occupazione, orario e identificativo', async () => {
    const url = `/api/v1/public/visits/${visitId}/slots?date=${testDate}&participants=2`;
    const first = await request(app.getHttpServer()).get(url).expect(200);
    const second = await request(app.getHttpServer()).get(url).expect(200);
    expect(first.body.map((item: { id: string }) => item.id)).toEqual([aId, bId, cId]);
    expect(second.body.map((item: { id: string }) => item.id)).toEqual(first.body.map((item: { id: string }) => item.id));
    await request(app.getHttpServer()).get(`${url}&preferredTime=12%3A45`).expect(200);
    await request(app.getHttpServer()).get(`${url}&preferredTime=24%3A00`).expect(400);
  });

  it('TA-02: mostra disponibilità senza filtri prima della selezione del gruppo', async () => {
    const response = await request(app.getHttpServer()).get(`/api/v1/public/visits/${visitId}/slots`).expect(200);
    expect(response.body.map((item: { id: string }) => item.id)).toEqual([aId, bId, cId, dId]);
    expect(response.body.every((item: { isRecommended: boolean; projectedOccupancy: number | null }) => !item.isRecommended && item.projectedOccupancy === null)).toBe(true);
  });

  it('richiede una visita pubblicata e rifà il calcolo quando cambia la capienza disponibile', async () => {
    visitType.findFirst.mockResolvedValueOnce(null);
    await request(app.getHttpServer()).get(`/api/v1/public/visits/${visitId}/slots?date=${testDate}&participants=2`).expect(404);
    visitSlot.findMany.mockResolvedValueOnce([slot(aId, 8, 7, [4, 2])]);
    const changed = await request(app.getHttpServer()).get(`/api/v1/public/visits/${visitId}/slots?date=${testDate}&participants=2`).expect(200);
    expect(changed.body).toEqual([]);
  });

  it('limita API-021 ad ADMIN e pubblica il contratto Swagger', async () => {
    await request(app.getHttpServer()).get('/api/v1/admin/dashboard').expect(401);
    await request(app.getHttpServer()).get('/api/v1/admin/dashboard').set('Authorization', await bearer('VISITOR')).query({ from: testDate, to: testDate }).expect(403);
    await request(app.getHttpServer()).get('/api/v1/admin/dashboard').set('Authorization', await bearer('OPERATOR')).query({ from: testDate, to: testDate }).expect(403);
    visitSlot.findMany.mockResolvedValue([]);
    const response = await request(app.getHttpServer()).get('/api/v1/admin/dashboard').set('Authorization', await bearer('ADMIN')).query({ from: testDate, to: testDate }).expect(200);
    expect(response.body).toMatchObject({ from: testDate, to: testDate, validBookings: 0, reservedParticipants: 0, checkedInParticipants: 0, attendanceRate: null, slots: [] });
    const openapi = (await request(app.getHttpServer()).get('/api/v1/docs/openapi.json').expect(200)).body;
    expect(openapi.paths['/admin/dashboard'].get.operationId).toBe('api021_dashboard');
    expect(openapi.paths['/admin/dashboard'].get.security).toEqual([{ bearerAuth: [] }]);
    expect(openapi.paths['/admin/dashboard'].get.responses['200'].content['application/json'].schema.$ref).toBe('#/components/schemas/DashboardResponse');
  });

  it('TA-17: esclude annullate, conta partecipanti CHECKED_IN e gestisce il denominatore zero', () => {
    const startsAt = new Date('2030-07-12T08:00:00Z');
    const data = aggregateDashboard(testDate, testDate, [
      { id: aId, visitTypeId: visitId, visitTitle, startsAt, capacity: 10, bookings: [{ status: 'CONFIRMED', participants: 2 }, { status: 'CHECKED_IN', participants: 3 }, { status: 'CANCELLED', participants: 9 }] },
      { id: bId, visitTypeId: visitId, visitTitle, startsAt: new Date(startsAt.getTime() + 3_600_000), capacity: 10, bookings: [{ status: 'CANCELLED', participants: 4 }] },
    ]);
    expect(data).toMatchObject({ validBookings: 2, reservedParticipants: 5, checkedInParticipants: 3, attendanceRate: 0.6 });
    expect(data.distributionByVisit).toEqual([{ visitTypeId: visitId, visitTitle, reservedParticipants: 5 }]);
    expect(data.dailyTrend).toEqual([{ date: '2030-07-12', reservedParticipants: 5, checkedInParticipants: 3 }]);
    expect(data.slots).toEqual([
      { slotId: aId, visitTypeId: visitId, startsAt, capacity: 10, reservedParticipants: 5, occupancyRate: 0.5 },
      { slotId: bId, visitTypeId: visitId, startsAt: new Date(startsAt.getTime() + 3_600_000), capacity: 10, reservedParticipants: 0, occupancyRate: 0 },
    ]);
    expect(aggregateDashboard(testDate, testDate, []).attendanceRate).toBeNull();
  });

  it('TA-17: valida l’intervallo e ordina le fasce della dashboard', async () => {
    visitSlot.findMany.mockResolvedValue([{ ...slot(aId, 9, 10, []), bookings: [] }]);
    await request(app.getHttpServer()).get('/api/v1/admin/dashboard').set('Authorization', await bearer('ADMIN')).query({ from: '2030-07-13', to: testDate }).expect(400);
    await request(app.getHttpServer()).get('/api/v1/admin/dashboard').set('Authorization', await bearer('ADMIN')).query({ from: '2030-02-31', to: testDate }).expect(400);
    await request(app.getHttpServer()).get('/api/v1/admin/dashboard').set('Authorization', await bearer('ADMIN')).query({ from: testDate, to: testDate }).expect(200);
    expect(visitSlot.findMany).toHaveBeenCalledWith(expect.objectContaining({ orderBy: [{ startsAt: 'asc' }, { id: 'asc' }], select: expect.objectContaining({ visitTypeId: true, visitType: { select: { title: true } }, bookings: { where: { status: { in: ['CONFIRMED', 'CHECKED_IN'] } }, select: { status: true, participants: true } } }) }));
  });

  it('TA-17: applica il filtro facoltativo per visita della dashboard', async () => {
    visitSlot.findMany.mockResolvedValue([slot(aId, 9, 10, [])]);
    const response = await request(app.getHttpServer()).get('/api/v1/admin/dashboard')
      .set('Authorization', await bearer('ADMIN')).query({ from: testDate, to: testDate, visitTypeId: visitId }).expect(200);
    expect(response.body.slots).toHaveLength(1);
    expect(response.body.distributionByVisit).toHaveLength(1);
    expect(visitSlot.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ visitTypeId: visitId }) }));
  });
});

describe('SmartBookingService ranking unitario', () => {
  const service = new SmartBookingService({} as PrismaService);
  const candidate = (id: string, startsAt: string, occupancy: number) => ({ id, startsAt: new Date(startsAt), endsAt: new Date(startsAt), capacity: 10, remainingSeats: 8, projectedOccupancy: occupancy });
  it('ordina per occupazione, poi orario e marca una sola proposta', () => {
    const result = service.rank([candidate(bId, '2030-07-12T10:00:00Z', 0.4), candidate(aId, '2030-07-12T08:00:00Z', 0.4), candidate(cId, '2030-07-12T07:00:00Z', 0.8)]);
    expect(result.map((item) => item.id)).toEqual([aId, bId, cId]);
    expect(result.filter((item) => item.isRecommended).map((item) => item.id)).toEqual([aId]);
  });
  it('usa id come spareggio finale quando occupazione e orario coincidono', () => {
    const sameStart = '2030-07-12T10:00:00Z';
    expect(service.rank([candidate(bId, sameStart, 0.5), candidate(aId, sameStart, 0.5)]).map((item) => item.id)).toEqual([aId, bId]);
  });
});

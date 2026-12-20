import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { JwtService } from '@nestjs/jwt';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { setup } from '../src/setup';

const baseline = JSON.parse(readFileSync(resolve(__dirname, '../../docs/api/openapi.json'), 'utf8'));

describe('Bootstrap e incremento 2 · health, catalogo e Swagger', () => {
  let app: INestApplication;
  const query = jest.fn();
  beforeEach(async () => {
    query.mockReset().mockResolvedValue([{ '?column?': 1 }]);
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService).useValue({ $queryRaw: query, booking: { count: jest.fn().mockResolvedValue(0), findMany: jest.fn().mockResolvedValue([]), findUnique: jest.fn().mockResolvedValue(null) }, visitSlot: { findMany: jest.fn().mockResolvedValue([]) }, visitType: { findMany: jest.fn().mockResolvedValue([]), findUnique: jest.fn().mockResolvedValue(null) }, $transaction: jest.fn(async (callback: (tx: unknown) => unknown) => callback({ booking: { findUnique: jest.fn().mockResolvedValue(null) } })) }).compile();
    app = module.createNestApplication();
    process.env.APP_ENV = 'local';
    process.env.SWAGGER_ENABLED = 'true';
    process.env.JWT_ACCESS_SECRET = 'test-secret-with-at-least-thirty-two-characters';
    process.env.JWT_ISSUER = 'museoflow'; process.env.JWT_AUDIENCE = 'museoflow-api';
    setup(app);
    const { ValidationPipe } = await import('@nestjs/common');
    app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }));
    await app.init();
  });
  afterEach(async () => { await app.close(); });

  it('risponde 200 solo dopo la query PostgreSQL', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/health/ready').expect(200);
    expect(response.body).toEqual({ status: 'ok' });
    expect(query).toHaveBeenCalledTimes(1);
    expect(response.headers['cache-control']).toBe('no-store');
  });
  it('risponde 500 conforme al contratto senza esporre dettagli di connessione', async () => {
    query.mockRejectedValue(new Error('postgresql://private-credential@database'));
    const response = await request(app.getHttpServer()).get('/api/v1/health/ready').expect(500);
    expect(response.body).toEqual({ code: 'INTERNAL_ERROR', message: 'Errore imprevisto', requestId: expect.any(String) });
    expect(response.text).not.toContain('private-credential');
  });
  it('espone le API implementate con operationId stabili e risposte della baseline', async () => {
    const { body } = await request(app.getHttpServer()).get('/api/v1/docs/openapi.json').expect(200);
    expect(body.paths).toHaveProperty('/public/visits');
    expect(body.paths).toHaveProperty('/public/visits/{id}');
    expect(body.paths).toHaveProperty('/public/visits/{id}/slots');
    expect(body.paths).toHaveProperty('/admin/visits');
    expect(body.paths).toHaveProperty('/admin/slots');
    expect(body.paths).toHaveProperty('/me/bookings');
    expect(body.paths).toHaveProperty('/me/bookings/{id}');
    expect(body.paths).toHaveProperty('/me/bookings/{id}/cancel');
    expect(body.servers).toEqual([{ url: '/api/v1' }]);
    expect(body.openapi).toBe('3.0.3');
    expect(body.info.version).toBe('1.5.2');
    const operation = body.paths['/health/ready'].get;
    const expected = baseline.paths['/health/ready'].get;
    expect(operation.operationId).toBe(expected.operationId);
    expect(operation.security).toEqual([]);
    expect(Object.keys(operation.responses)).toEqual(Object.keys(expected.responses));
    for (const status of ['200', '500']) {
      expect(operation.responses[status].content['application/json'].schema)
        .toEqual(expected.responses[status].content['application/json'].schema);
    }
    for (const name of ['HealthStatus', 'ErrorResponse']) {
      const schema = body.components.schemas[name];
      const expectedSchema = baseline.components.schemas[name];
      expect(schema.type).toBe(expectedSchema.type);
      expect(schema.additionalProperties).toBe(false);
      expect(schema.required).toEqual(expectedSchema.required);
      expect(Object.keys(schema.properties)).toEqual(Object.keys(expectedSchema.properties));
      for (const key of Object.keys(schema.properties)) {
        expect(schema.properties[key].type).toBe(expectedSchema.properties[key].type);
        expect(schema.properties[key].enum).toEqual(expectedSchema.properties[key].enum);
        expect(schema.properties[key].items).toEqual(expectedSchema.properties[key].items);
      }
    }
  });
  it('pubblica operationId, status code, schemi e Bearer auth per il catalogo', async () => {
    const { body } = await request(app.getHttpServer()).get('/api/v1/docs/openapi.json').expect(200);
    const expected: [string, string, string, string[]][] = [
      ['/public/visits', 'get', 'api001_catalogo_pubblicato', ['200','400','500']],
      ['/public/visits/{id}', 'get', 'api002_dettaglio_visita', ['200','404','500']],
      ['/public/visits/{id}/slots', 'get', 'api003_disponibilit_e_smart_booking', ['200','400','404','500']],
      ['/admin/visits', 'get', 'api011_visite_backoffice', ['200','401','403','500']],
      ['/admin/visits', 'post', 'api012_crea_visita', ['201','400','401','403','500']],
      ['/admin/visits/{id}', 'patch', 'api013_aggiorna_visita_e_stato', ['200','400','401','403','404','409','500']],
      ['/admin/slots', 'get', 'api014_fasce_backoffice', ['200','400','401','403','500']],
      ['/admin/slots', 'post', 'api015_crea_fascia', ['201','400','401','403','404','409','500']],
      ['/admin/slots/{id}', 'patch', 'api016_aggiorna_fascia', ['200','400','401','403','404','409','500']],
      ['/admin/dashboard', 'get', 'api021_dashboard', ['200','400','401','403','500']],
      ['/me/bookings', 'post', 'api004_crea_prenotazione', ['201','400','401','403','404','409','500']],
      ['/me/bookings', 'get', 'api023_elenco_e_storico_personale', ['200','400','401','403','500']],
      ['/me/bookings/{id}', 'get', 'api024_dettaglio_prenotazione_propria', ['200','401','403','404','500']],
      ['/me/bookings/{id}/cancel', 'post', 'api026_annullamento_personale', ['200','401','403','404','409','500']],
    ];
    for (const [path, method, operationId, statuses] of expected) {
      const operation = body.paths[path][method];
      expect(operation.operationId).toBe(operationId);
      expect(Object.keys(operation.responses).sort()).toEqual(statuses.sort());
      if (path.startsWith('/admin')) expect(operation.security).toEqual([{ bearerAuth: [] }]);
      if (path.startsWith('/me/')) expect(operation.security).toEqual([{ bearerAuth: [] }]);
    }
    expect(body.paths['/public/visits'].get.responses['200'].content['application/json'].schema.$ref).toBe('#/components/schemas/VisitListResponse');
    expect(body.paths['/public/visits/{id}/slots'].get.responses['200'].content['application/json'].schema.items.$ref).toBe('#/components/schemas/SlotAvailability');
    expect(body.paths['/admin/slots'].post.requestBody.content['application/json'].schema.$ref).toBe('#/components/schemas/CreateSlotRequest');
    expect(body.paths['/admin/slots'].post.responses['201'].content['application/json'].schema.$ref).toBe('#/components/schemas/SlotAdmin');
    expect(body.paths['/public/visits'].get.security).toEqual([]);
    expect(body.paths['/public/visits/{id}/slots'].get.parameters.map((item: { name: string }) => item.name).sort()).toEqual(['date','id','participants','preferredTime']);
    expect(body.paths['/public/visits/{id}/slots'].get.parameters.filter((item: { name: string }) => item.name !== 'id').every((item: { required: boolean }) => item.required === false)).toBe(true);
    expect(body.paths['/admin/slots'].get.parameters.map((item: { name: string }) => item.name).sort()).toEqual(['from','to','visitTypeId']);
    expect(body.paths['/admin/slots'].get.parameters.every((item: { required: boolean }) => item.required === false)).toBe(true);
    expect(body.paths['/admin/visits'].get['x-required-roles']).toEqual(['OPERATOR', 'ADMIN']);
    expect(body.paths['/admin/bookings/{id}/cancel'].post['x-required-roles']).toEqual(['OPERATOR', 'ADMIN']);
    expect(body.components.schemas.VisitAdmin.properties.title).toMatchObject({ minLength: 1, maxLength: 160 });
    expect(body.paths['/me/bookings'].post.requestBody.content['application/json'].schema.$ref).toBe('#/components/schemas/CreateBookingRequest');
    expect(body.paths['/me/bookings'].post.responses['201'].content['application/json'].schema.$ref).toBe('#/components/schemas/BookingDetail');
    expect(body.paths['/me/bookings'].get.responses['200'].content['application/json'].schema.$ref).toBe('#/components/schemas/PagedBookings');
  });
  it('mantiene le 25 operazioni Swagger conformi a path, parametri, body, risposte e sicurezza della baseline', async () => {
    type JsonObject = Record<string, unknown>;
    const live = (await request(app.getHttpServer()).get('/api/v1/docs/openapi.json').expect(200)).body as JsonObject;
    const methods = new Set(['get', 'post', 'patch', 'put', 'delete']);
    const asObject = (value: unknown): JsonObject => value && typeof value === 'object' ? value as JsonObject : {};
    const normalizeSchema = (schemaValue: unknown): unknown => {
      const schema = asObject(schemaValue);
      if (typeof schema.$ref === 'string') return { $ref: schema.$ref };
      if (Array.isArray(schema.oneOf)) return { oneOf: schema.oneOf.map(normalizeSchema) };
      if (schema.type === 'array') return { type: 'array', items: normalizeSchema(schema.items) };
      if (schema.type === 'object' && schema.properties && typeof schema.properties === 'object') return {
        type: 'object', required: schema.required ?? [],
        properties: Object.fromEntries(Object.entries(schema.properties as JsonObject).map(([key, value]) => [key, normalizeSchema(value)])),
      };
      return Object.fromEntries(['type', 'format', 'minimum', 'maximum', 'minLength', 'maxLength', 'pattern', 'enum', 'nullable'].filter((key) => schema[key] !== undefined).map((key) => [key, schema[key]]));
    };
    const resolveResponse = (document: JsonObject, responseValue: unknown): JsonObject => {
      const response = asObject(responseValue);
      if (typeof response.$ref !== 'string') return response;
      const components = asObject(document.components);
      const responses = asObject(components.responses);
      return asObject(responses[response.$ref.split('/').at(-1)!]);
    };
    const baselinePaths = asObject(baseline.paths);
    const livePaths = asObject(live.paths);
    expect(Object.keys(livePaths).sort()).toEqual(Object.keys(baselinePaths).sort());
    let activeOperations = 0;
    for (const [path, baselinePathValue] of Object.entries(baselinePaths)) {
      const baselinePath = asObject(baselinePathValue);
      const expectedMethods = Object.keys(baselinePath).filter((method) => methods.has(method)).sort();
      const livePath = asObject(livePaths[path]);
      expect(Object.keys(livePath).filter((method) => methods.has(method)).sort()).toEqual(expectedMethods);
      for (const method of expectedMethods) {
        const expected = asObject(baselinePath[method]); const actual = asObject(livePath[method]); activeOperations += 1;
        expect(actual.operationId).toBe(expected.operationId);
        const expectedResponses = asObject(expected.responses); const actualResponses = asObject(actual.responses);
        expect(Object.keys(actualResponses).sort()).toEqual(Object.keys(expectedResponses).sort());
        expect(actual.security ?? []).toEqual(expected.security ?? []);
        const normalizeParams = (operation: JsonObject) => ((operation.parameters as JsonObject[] | undefined) ?? []).map((parameter) => ({
          in: parameter.in, name: parameter.name, required: parameter.required,
          schema: normalizeSchema(parameter.schema),
        })).sort((a, b) => `${String(a.in)}:${String(a.name)}`.localeCompare(`${String(b.in)}:${String(b.name)}`));
        expect(normalizeParams(actual)).toEqual(normalizeParams(expected));
        const requestBody = (operation: JsonObject) => {
          const body = asObject(operation.requestBody);
          const content = asObject(body.content); const json = asObject(content['application/json']);
          return body.content ? { required: body.required, schema: normalizeSchema(json.schema) } : null;
        };
        expect(requestBody(actual)).toEqual(requestBody(expected));
        for (const status of Object.keys(expectedResponses)) {
          const expectedResponse = resolveResponse(baseline, expectedResponses[status]);
          const actualResponse = resolveResponse(live, actualResponses[status]);
          const expectedHeaders = asObject(expectedResponse.headers); const actualHeaders = asObject(actualResponse.headers);
          expect(Object.keys(actualHeaders).sort()).toEqual(Object.keys(expectedHeaders).sort());
          const expectedContent = asObject(expectedResponse.content); const actualContent = asObject(actualResponse.content);
          const expectedJson = asObject(expectedContent['application/json']); const actualJson = asObject(actualContent['application/json']);
          expect(normalizeSchema(actualJson.schema)).toEqual(normalizeSchema(expectedJson.schema));
        }
      }
    }
    expect(activeOperations).toBe(25);
  });
  it('rende Swagger UI raggiungibile', async () => {
    await request(app.getHttpServer()).get('/api/v1/docs/').expect(200).expect(/swagger-ui/);
  });
  it('pubblica i contratti QR e check-in con operationId, Bearer e schemi attesi', async () => {
    const body = (await request(app.getHttpServer()).get('/api/v1/docs/openapi.json').expect(200)).body;
    const expected: Record<string, [string, string, string]> = {
      '/admin/bookings': ['get', 'api017_ricerca_prenotazioni', '#/components/schemas/PagedBookings'],
      '/admin/bookings/{id}/cancel': ['post', 'api018_annullamento_operativo', '#/components/schemas/BookingDetail'],
      '/admin/qr/resolve': ['post', 'api019_verifica_qr', '#/components/schemas/QrResolution'],
      '/admin/check-ins': ['post', 'api020_registra_ingresso', '#/components/schemas/CheckInDetail'],
      '/me/bookings/{id}/qr': ['get', 'api025_recupero_qr', '#/components/schemas/BookingQr'],
    };
    for (const [path, [method, operationId, schema]] of Object.entries(expected)) {
      const operation = body.paths[path][method];
      expect(operation.operationId).toBe(operationId);
      expect(operation.security).toEqual([{ bearerAuth: [] }]);
      const response = operation.responses[method === 'post' && path === '/admin/check-ins' ? '201' : method === 'post' && path === '/admin/bookings/{id}/cancel' ? '200' : '200'];
      expect(response.content['application/json'].schema.$ref).toBe(schema);
    }
    await request(app.getHttpServer()).post('/api/v1/admin/qr/resolve').send({ qrPayload: 'invalid' }).expect(401);
    await request(app.getHttpServer()).post('/api/v1/admin/check-ins').send({ method: 'MANUAL', bookingId: '00000000-0000-4000-8000-000000000001' }).expect(401);
    await request(app.getHttpServer()).get('/api/v1/me/bookings/00000000-0000-4000-8000-000000000001/qr').expect(401);
  });
  it('consente all’operatore la consultazione, il check-in QR/manuale e l’annullamento operativo', async () => {
    const token = await app.get(JwtService).signAsync({ role: 'OPERATOR' }, { subject: 'operator-test' });
    const auth = { Authorization: `Bearer ${token}` };
    await request(app.getHttpServer()).get('/api/v1/admin/bookings').set(auth).expect(200);
    await request(app.getHttpServer()).get('/api/v1/admin/slots?from=2026-12-18&to=2026-12-18').set(auth).expect(200);
    await request(app.getHttpServer()).get('/api/v1/admin/visits').set(auth).expect(200);
    await request(app.getHttpServer()).post('/api/v1/admin/bookings/00000000-0000-4000-8000-000000000001/cancel').set(auth).expect(404);
    await request(app.getHttpServer()).post('/api/v1/admin/check-ins').set(auth).send({ method: 'MANUAL', bookingId: '00000000-0000-4000-8000-000000000001' }).expect(404);
    await request(app.getHttpServer()).post('/api/v1/admin/qr/resolve').set(auth).send({ qrPayload: 'invalid' }).expect(400);
    await request(app.getHttpServer()).post('/api/v1/admin/check-ins').set(auth).send({ method: 'QR', qrPayload: 'invalid' }).expect(400);
  });
});

it('disabilita Swagger in produzione anche se richiesto dalla variabile', async () => {
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService).useValue({ $queryRaw: jest.fn() }).compile();
  const app = module.createNestApplication();
  process.env.APP_ENV = 'production';
  process.env.SWAGGER_ENABLED = 'true';
  setup(app);
  await app.init();
  try { await request(app.getHttpServer()).get('/api/v1/docs/openapi.json').expect(404); }
  finally { await app.close(); delete process.env.APP_ENV; delete process.env.SWAGGER_ENABLED; }
});

import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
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
      .overrideProvider(PrismaService).useValue({ $queryRaw: query }).compile();
    app = module.createNestApplication();
    process.env.APP_ENV = 'local';
    process.env.SWAGGER_ENABLED = 'true';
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
    expect(body.paths['/public/visits/{id}/slots'].get.parameters.find((item: { name: string }) => item.name === 'preferredTime')).toMatchObject({ required: false, schema: { format: 'time' } });
    expect(body.paths['/admin/slots'].get.parameters.map((item: { name: string }) => item.name).sort()).toEqual(['from','to']);
    expect(body.components.schemas.VisitAdmin.properties.title).toMatchObject({ minLength: 1, maxLength: 160 });
    expect(body.paths['/me/bookings'].post.requestBody.content['application/json'].schema.$ref).toBe('#/components/schemas/CreateBookingRequest');
    expect(body.paths['/me/bookings'].post.responses['201'].content['application/json'].schema.$ref).toBe('#/components/schemas/BookingDetail');
    expect(body.paths['/me/bookings'].get.responses['200'].content['application/json'].schema.$ref).toBe('#/components/schemas/PagedBookings');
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

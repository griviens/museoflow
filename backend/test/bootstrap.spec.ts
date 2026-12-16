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

describe('Incremento 0 · API-022 (nessun TA applicativo ancora implementato)', () => {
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
  it('espone solo API-022 e mantiene firme e schemi della baseline Swagger', async () => {
    const { body } = await request(app.getHttpServer()).get('/api/v1/docs/openapi.json').expect(200);
    expect(Object.keys(body.paths)).toEqual(['/health/ready', '/auth/register', '/auth/login', '/auth/refresh', '/auth/logout', '/auth/me']);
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
  it('rende Swagger UI raggiungibile', async () => {
    await request(app.getHttpServer()).get('/api/v1/docs/').expect(200).expect(/swagger-ui/);
  });
  it('non espone endpoint degli incrementi successivi', async () => {
    await request(app.getHttpServer()).get('/api/v1/public/visits').expect(404);
    await request(app.getHttpServer()).get('/api/v1/public/visits').expect(404);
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

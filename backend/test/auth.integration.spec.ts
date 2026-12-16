/* eslint-disable @typescript-eslint/no-explicit-any */
import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import type { Response as SupertestResponse } from 'supertest';
import * as argon2 from 'argon2';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { setup } from '../src/setup';
import { ApiErrorFilter } from '../src/common/api-error.filter';
import { JwtAuthGuard } from '../src/common/jwt-auth.guard';
import { RolesGuard } from '../src/common/roles.guard';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';

const baseline = JSON.parse(readFileSync(resolve(__dirname, '../../docs/api/openapi.json'), 'utf8'));
const password = 'PasswordDiEsempio2026!';
const origin = 'http://localhost:3000';

type User = { id: string; email: string; displayName: string; passwordHash: string; role: string; isActive: boolean };
type Session = { id: string; userId: string; refreshTokenHash: string; createdAt: Date; rotatedAt: Date | null; expiresAt: Date; revokedAt: Date | null };
function makePrisma() {
  const users: User[] = [];
  const sessions: Session[] = [];
  const history: { id: string; sessionId: string; tokenHash: string }[] = [];
  let sequence = 1;
  const userModel = {
    findFirst: jest.fn(async ({ where }: any) => users.find((u) => u.email.toLowerCase() === where.email.equals.toLowerCase()) ?? null),
    findUnique: jest.fn(async ({ where }: any) => users.find((u) => u.id === where.id) ?? null),
    create: jest.fn(async ({ data }: any) => {
      if (users.some((u) => u.email.toLowerCase() === data.email.toLowerCase())) throw { code: 'P2002' };
      const user = { id: `00000000-0000-4000-8000-${String(sequence++).padStart(12, '0')}`, isActive: true, ...data };
      users.push(user); return user;
    }),
    update: jest.fn(async ({ where, data }: any) => { const user = users.find((u) => u.id === where.id)!; Object.assign(user, data); return user; }),
  };
  const sessionModel = {
    create: jest.fn(async ({ data }: any) => { const session = { id: `session-${sequence++}`, createdAt: new Date(), rotatedAt: null, revokedAt: null, ...data }; sessions.push(session); return session; }),
    findUnique: jest.fn(async ({ where, include }: any) => { const s = sessions.find((item) => item.id === where.id || item.refreshTokenHash === where.refreshTokenHash); if (!s) return null; return include?.user ? { ...s, user: users.find((u) => u.id === s.userId) } : s; }),
    update: jest.fn(async ({ where, data }: any) => { const s = sessions.find((item) => item.id === where.id)!; Object.assign(s, data); return s; }),
    updateMany: jest.fn(async ({ where, data }: any) => { let count = 0; for (const s of sessions) if (s.id === where.id && (!where.revokedAt || s.revokedAt === where.revokedAt)) { Object.assign(s, data); count++; } return { count }; }),
  };
  const historyModel = {
    create: jest.fn(async ({ data }: any) => { const item = { id: `history-${sequence++}`, ...data }; history.push(item); return item; }),
    findUnique: jest.fn(async ({ where }: any) => history.find((item) => item.tokenHash === where.tokenHash) ?? null),
  };
  const tx = {
    user: userModel, authSession: sessionModel, refreshTokenHistory: historyModel,
    $queryRaw: jest.fn(async (query: any) => { const hash = query.values[0]; const s = sessions.find((item) => item.refreshTokenHash === hash); return s ? [{ id: s.id }] : []; }),
  };
  return {
    users, sessions, history,
    service: {
      user: userModel, authSession: sessionModel, refreshTokenHistory: historyModel,
      $queryRaw: jest.fn(), $transaction: jest.fn(async (fn: (value: typeof tx) => unknown) => fn(tx)),
    },
  };
}

async function createApp() {
  process.env.JWT_ACCESS_SECRET = 'test-secret-with-at-least-thirty-two-characters';
  process.env.JWT_ISSUER = 'museoflow'; process.env.JWT_AUDIENCE = 'museoflow-api';
  process.env.APP_ORIGIN = origin; process.env.COOKIE_SECURE = 'false'; process.env.APP_ENV = 'test'; process.env.SWAGGER_ENABLED = 'true';
  const memory = makePrisma();
  const module = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(PrismaService).useValue(memory.service).compile();
  const app = module.createNestApplication(); setup(app);
  app.useGlobalPipes(new (await import('@nestjs/common')).ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }));
  app.useGlobalFilters(new ApiErrorFilter()); await app.init();
  return { app, memory };
}
function cookie(response: SupertestResponse) { return response.headers['set-cookie'][0].split(';')[0]; }
function value(cookieHeader: string) { return cookieHeader.slice('mf_refresh='.length); }

describe('Identity & Access Management · API-007/008/009/010/027', () => {
  let app: INestApplication; let memory: ReturnType<typeof makePrisma>;
  beforeEach(async () => { const result = await createApp(); app = result.app; memory = result.memory; });
  afterEach(async () => { await app.close(); });

  it('TA-03: crea solo VISITOR, nessun accesso automatico, rifiuta email duplicate case-insensitive e input non validi', async () => {
    const created = await request(app.getHttpServer()).post('/api/v1/auth/register').send({ email: 'Visitor@Example.test', displayName: 'Giulia Rossi', password }).expect(201);
    expect(created.body).toMatchObject({ email: 'visitor@example.test', displayName: 'Giulia Rossi', role: 'VISITOR' });
    expect(created.headers['set-cookie']).toBeUndefined();
    expect(memory.users[0].passwordHash).toMatch(/^\$argon2id\$/);
    await request(app.getHttpServer()).post('/api/v1/auth/register').send({ email: 'VISITOR@example.test', displayName: 'Altra Persona', password }).expect(409);
    await request(app.getHttpServer()).post('/api/v1/auth/register').send({ email: 'bad', displayName: 'A', password: 'short', role: 'ADMIN' }).expect(400);
    expect(memory.users).toHaveLength(1);
  });

  it('TA-04: login rilascia JWT e cookie sicuro per HTTPS, refresh ruota e logout revoca', async () => {
    const hash = await argon2.hash(password, { type: argon2.argon2id });
    memory.users.push({ id: 'visitor-1', email: 'visitor@example.test', displayName: 'Giulia Rossi', passwordHash: hash, role: 'VISITOR', isActive: true });
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email: 'VISITOR@example.test', password }).set('x-forwarded-proto', 'https').expect(200);
    expect(login.body).toMatchObject({ tokenType: 'Bearer', expiresIn: 900, user: { role: 'VISITOR' } });
    const firstCookie = cookie(login); expect(firstCookie).toMatch(/^mf_refresh=/); expect(login.headers['set-cookie'][0]).toMatch(/HttpOnly/i); expect(login.headers['set-cookie'][0]).toMatch(/SameSite=Lax/i); expect(login.headers['set-cookie'][0]).toMatch(/Secure/i); expect(login.headers['set-cookie'][0]).toMatch(/Path=\/api\/v1\/auth/i);
    await request(app.getHttpServer()).get('/api/v1/auth/me').set('Authorization', `Bearer ${login.body.accessToken}`).expect(200).expect(({ body }) => expect(body.email).toBe('visitor@example.test'));
    const rotated = await request(app.getHttpServer()).post('/api/v1/auth/refresh').set('Cookie', firstCookie).set('Origin', origin).expect(200);
    const secondCookie = cookie(rotated); expect(value(secondCookie)).not.toBe(value(firstCookie));
    expect(memory.history).toHaveLength(1);
    await request(app.getHttpServer()).post('/api/v1/auth/logout').set('Cookie', secondCookie).set('Origin', origin).expect(204);
    expect(memory.sessions[0].revokedAt).toBeInstanceOf(Date);
    await request(app.getHttpServer()).post('/api/v1/auth/refresh').set('Cookie', secondCookie).set('Origin', origin).expect(401);
  });

  it('revoca la sessione se viene riutilizzato un refresh già ruotato', async () => {
    const hash = await argon2.hash(password, { type: argon2.argon2id });
    memory.users.push({ id: 'visitor-2', email: 'reuse@example.test', displayName: 'Reuse User', passwordHash: hash, role: 'VISITOR', isActive: true });
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email: 'reuse@example.test', password }).expect(200);
    const first = cookie(login);
    const rotated = await request(app.getHttpServer()).post('/api/v1/auth/refresh').set('Cookie', first).set('Origin', origin).expect(200);
    const latest = cookie(rotated);
    await request(app.getHttpServer()).post('/api/v1/auth/refresh').set('Cookie', first).set('Origin', origin).expect(401);
    expect(memory.sessions[0].revokedAt).toBeInstanceOf(Date);
    await request(app.getHttpServer()).post('/api/v1/auth/refresh').set('Cookie', latest).set('Origin', origin).expect(401);
  });

  it('TA-18: respinge JWT assenti/scaduti, account inattivi e sessioni revocate', async () => {
    await request(app.getHttpServer()).get('/api/v1/auth/me').expect(401);
    const active = { id: 'active', email: 'active@example.test', displayName: 'Active User', passwordHash: 'unused', role: 'VISITOR', isActive: true };
    const inactive = { id: 'inactive', email: 'inactive@example.test', displayName: 'Inactive User', passwordHash: await argon2.hash(password), role: 'VISITOR', isActive: false };
    memory.users.push(active, inactive);
    const jwt = app.get(JwtService);
    const expired = await jwt.signAsync({ role: 'VISITOR' }, { subject: active.id, expiresIn: -1 });
    await request(app.getHttpServer()).get('/api/v1/auth/me').set('Authorization', `Bearer ${expired}`).expect(401);
    const inactiveJwt = await jwt.signAsync({ role: 'VISITOR' }, { subject: inactive.id });
    await request(app.getHttpServer()).get('/api/v1/auth/me').set('Authorization', `Bearer ${inactiveJwt}`).expect(401);
    await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email: inactive.email, password }).expect(401);
    const expiredRefresh = 'expired-refresh-token';
    memory.sessions.push({ id: 'expired-session', userId: inactive.id, refreshTokenHash: createHash('sha256').update(expiredRefresh).digest('hex'), createdAt: new Date(), rotatedAt: null, expiresAt: new Date(Date.now() + 60_000), revokedAt: null });
    await request(app.getHttpServer()).post('/api/v1/auth/refresh').set('Cookie', `mf_refresh=${expiredRefresh}`).set('Origin', origin).expect(401);
    expect(memory.sessions.find((session) => session.id === 'expired-session')?.revokedAt).toBeInstanceOf(Date);
    const expiredActiveToken = 'expired-session-refresh';
    memory.sessions.push({ id: 'expired-active-session', userId: active.id, refreshTokenHash: createHash('sha256').update(expiredActiveToken).digest('hex'), createdAt: new Date(Date.now() - 8 * 86400_000), rotatedAt: null, expiresAt: new Date(Date.now() - 1000), revokedAt: null });
    await request(app.getHttpServer()).post('/api/v1/auth/refresh').set('Cookie', `mf_refresh=${expiredActiveToken}`).set('Origin', origin).expect(401);
    expect(memory.sessions.find((session) => session.id === 'expired-active-session')?.revokedAt).toBeInstanceOf(Date);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email: active.email, password: 'irrelevant' }).expect(401);
    expect(login.body.code).toBe('UNAUTHENTICATED');
    const activeHash = await argon2.hash(password); memory.users[0].passwordHash = activeHash;
    const signedIn = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email: active.email, password }).expect(200);
    const refreshCookie = cookie(signedIn);
    await request(app.getHttpServer()).post('/api/v1/auth/logout').set('Cookie', refreshCookie).set('Origin', origin).expect(204);
    await request(app.getHttpServer()).post('/api/v1/auth/refresh').set('Cookie', refreshCookie).set('Origin', origin).expect(401);
  });

  it('rifiuta Origin mancante/estranea, applica rate limit login e pubblica operationId contrattuali', async () => {
    await request(app.getHttpServer()).post('/api/v1/auth/refresh').expect(403);
    await request(app.getHttpServer()).post('/api/v1/auth/logout').set('Origin', 'https://evil.example').expect(403);
    for (let i = 0; i < 5; i++) await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email: 'limit@example.test', password: 'wrong-password' }).expect(401);
    await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email: 'limit@example.test', password: 'wrong-password' }).expect(429);
    const { body } = await request(app.getHttpServer()).get('/api/v1/docs/openapi.json').expect(200);
    for (const [path, method, operationId] of [['/auth/register', 'post', 'api027_registrazione_visitatore'], ['/auth/login', 'post', 'api007_accesso'], ['/auth/refresh', 'post', 'api008_rinnovo_jwt'], ['/auth/logout', 'post', 'api009_logout'], ['/auth/me', 'get', 'api010_profilo_autenticato']]) {
      expect(body.paths[path][method].operationId).toBe(operationId);
      expect(baseline.paths[path][method].operationId).toBe(operationId);
      expect(Object.keys(body.paths[path][method].responses).sort()).toEqual(Object.keys(baseline.paths[path][method].responses).sort());
    }
    expect(body.paths['/auth/register'].post.requestBody.content['application/json'].schema.$ref).toBe('#/components/schemas/RegisterRequest');
    expect(body.paths['/auth/login'].post.requestBody.content['application/json'].schema.$ref).toBe('#/components/schemas/LoginRequest');
    expect(body.paths['/auth/me'].get.responses['200'].content['application/json'].schema.$ref).toBe('#/components/schemas/UserProfile');
    expect(body.paths['/auth/refresh'].post.responses['200'].content['application/json'].schema.$ref).toBe('#/components/schemas/AuthResponse');
    expect(body.paths['/auth/refresh'].post.security).toEqual([{ refreshCookie: [] }]);
    expect(body.paths['/auth/me'].get.security).toEqual([{ bearerAuth: [] }]);
    expect(body.components.schemas).toHaveProperty('RegisterRequest');
    expect(body.components.schemas).toHaveProperty('LoginRequest');
    expect(body.components.schemas).toHaveProperty('AuthResponse');
    expect(body.components.schemas).toHaveProperty('UserProfile');
  });
});

describe('Guard autorizzazioni', () => {
  it('JWT guard respinge bearer assente e RolesGuard respinge ruolo non autorizzato', () => {
    const jwtGuard = new JwtAuthGuard(new JwtService({ secret: 'test-secret-with-at-least-thirty-two-characters', signOptions: { issuer: 'museoflow', audience: 'museoflow-api' }, verifyOptions: { issuer: 'museoflow', audience: 'museoflow-api' } }));
    const requestContext = { switchToHttp: () => ({ getRequest: () => ({ headers: {}, header: () => undefined }) }) } as any;
    expect(jwtGuard.canActivate(requestContext)).rejects.toMatchObject({ status: 401 });
    const reflector = { getAllAndOverride: () => ['ADMIN'] } as unknown as Reflector;
    const rolesGuard = new RolesGuard(reflector);
    const roleContext = { getHandler: () => ({}), getClass: () => ({}), switchToHttp: () => ({ getRequest: () => ({ user: { role: 'VISITOR' } }) }) } as any;
    expect(() => rolesGuard.canActivate(roleContext)).toThrow(expect.objectContaining({ status: 403 }));
  });
});

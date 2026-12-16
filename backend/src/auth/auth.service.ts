import { ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from '../users/users.service';
import type { AppRole } from '../common/auth.types';

const ACCESS_TTL = 900;
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const unauthorized = () => new UnauthorizedException({ code: 'UNAUTHENTICATED', message: 'Autenticazione assente o non valida' });
const tokenHash = (token: string) => createHash('sha256').update(token, 'utf8').digest('hex');

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService, private readonly users: UsersService, private readonly jwt: JwtService) {}
  private token() { return randomBytes(32).toString('base64url'); }
  private async authResponse(user: { id: string; role: string; email: string; displayName: string }) {
    const secret = process.env.JWT_ACCESS_SECRET;
    if (!secret) throw new Error('JWT_ACCESS_SECRET non configurato');
    const accessToken = await this.jwt.signAsync({ role: user.role, jti: randomUUID() }, { subject: user.id, expiresIn: ACCESS_TTL, issuer: process.env.JWT_ISSUER ?? 'museoflow', audience: process.env.JWT_AUDIENCE ?? 'museoflow-api' });
    return { accessToken, tokenType: 'Bearer' as const, expiresIn: ACCESS_TTL, user: this.users.profile(user) };
  }
  async login(email: string, password: string) {
    const user = await this.users.findByEmail(email);
    if (!user || !user.isActive || !(await this.users.verifyPassword(user.passwordHash, password))) throw unauthorized();
    const refreshToken = this.token();
    const now = new Date();
    await this.prisma.authSession.create({ data: { userId: user.id, refreshTokenHash: tokenHash(refreshToken), expiresAt: new Date(now.getTime() + REFRESH_TTL_MS) } });
    return { response: await this.authResponse(user), refreshToken };
  }
  async refresh(rawToken: string) {
    const presentedHash = tokenHash(rawToken);
    const nextToken = this.token();
    const now = new Date();
    const nextHash = tokenHash(nextToken);
    const result = await this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`SELECT id FROM auth_sessions WHERE refresh_token_hash = ${presentedHash} FOR UPDATE`);
      if (rows.length) {
        const session = await tx.authSession.findUnique({ where: { id: rows[0].id }, include: { user: true } });
        if (!session) throw unauthorized();
        if (session.revokedAt || session.expiresAt <= now || !session.user.isActive) {
          if (!session.revokedAt) await tx.authSession.update({ where: { id: session.id }, data: { revokedAt: now } });
          return { user: null, reused: false };
        }
        await tx.refreshTokenHistory.create({ data: { sessionId: session.id, tokenHash: session.refreshTokenHash } });
        const changed = await tx.authSession.updateMany({ where: { id: session.id, refreshTokenHash: presentedHash, revokedAt: null, expiresAt: { gt: now } }, data: { refreshTokenHash: nextHash, rotatedAt: now, expiresAt: new Date(now.getTime() + REFRESH_TTL_MS) } });
        if (changed.count !== 1) throw unauthorized();
        return { user: session.user, reused: false };
      }
      const old = await tx.refreshTokenHistory.findUnique({ where: { tokenHash: presentedHash } });
      if (old) {
        await tx.authSession.updateMany({ where: { id: old.sessionId, revokedAt: null }, data: { revokedAt: now } });
        return { user: null, reused: true };
      }
      return { user: null, reused: false };
    });
    if (!result.user) throw unauthorized();
    return { response: await this.authResponse(result.user), refreshToken: nextToken };
  }
  async logout(rawToken: string) {
    const hash = tokenHash(rawToken);
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      const current = await tx.authSession.findUnique({ where: { refreshTokenHash: hash } });
      if (current) { await tx.authSession.updateMany({ where: { id: current.id, revokedAt: null }, data: { revokedAt: now } }); return; }
      const old = await tx.refreshTokenHistory.findUnique({ where: { tokenHash: hash } });
      if (old) { await tx.authSession.updateMany({ where: { id: old.sessionId, revokedAt: null }, data: { revokedAt: now } }); return; }
      throw unauthorized();
    });
  }
  async profile(id: string) {
    const user = await this.users.findById(id);
    if (!user || !user.isActive) throw unauthorized();
    return this.users.profile(user);
  }
  assertOrigin(origin?: string) {
    const expected = process.env.APP_ORIGIN ?? 'http://localhost:3000';
    try { if (!origin || new URL(origin).origin !== new URL(expected).origin) throw new Error('origin'); }
    catch { throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Origine della richiesta non consentita' }); }
  }
  isSecureRequest(forwardedProto?: string) { return process.env.COOKIE_SECURE === 'true' || forwardedProto?.split(',')[0].trim() === 'https'; }
  get roles(): AppRole[] { return ['VISITOR', 'OPERATOR', 'ADMIN']; }
}

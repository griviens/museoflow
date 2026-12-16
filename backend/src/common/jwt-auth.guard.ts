import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import type { AuthenticatedUser, AppRole } from './auth.types';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}
  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<Request & { user?: AuthenticatedUser }>();
    const value = req.header('authorization');
    if (!value?.startsWith('Bearer ')) throw new UnauthorizedException();
    try {
      const payload = await this.jwt.verifyAsync<{ sub: string; role: AppRole }>(value.slice(7));
      if (!payload.sub || !['VISITOR', 'OPERATOR', 'ADMIN'].includes(payload.role)) throw new Error('Invalid claims');
      req.user = { id: payload.sub, role: payload.role, email: '', displayName: '' };
      return true;
    } catch { throw new UnauthorizedException(); }
  }
}

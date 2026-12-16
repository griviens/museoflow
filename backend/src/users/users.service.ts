import { ConflictException, Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';
import { PrismaService } from '../prisma/prisma.service';
import type { AppRole } from '../common/auth.types';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}
  normalizeEmail(email: string) { return email.trim().toLocaleLowerCase('en-US'); }
  async findByEmail(email: string) {
    return this.prisma.user.findFirst({ where: { email: { equals: this.normalizeEmail(email), mode: 'insensitive' } } });
  }
  async findById(id: string) { return this.prisma.user.findUnique({ where: { id } }); }
  profile(user: { id: string; email: string; displayName: string; role: string }) {
    return { id: user.id, email: user.email, displayName: user.displayName, role: user.role as AppRole };
  }
  async register(input: { email: string; displayName: string; password: string }) {
    const email = this.normalizeEmail(input.email);
    if (await this.findByEmail(email)) throw new ConflictException({ code: 'CONFLICT', message: 'Indirizzo email già registrato' });
    const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });
    try {
      const user = await this.prisma.user.create({ data: { email, displayName: input.displayName.trim(), passwordHash, role: 'VISITOR' } });
      return this.profile(user);
    } catch (error) {
      if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002') throw new ConflictException({ code: 'CONFLICT', message: 'Indirizzo email già registrato' });
      throw error;
    }
  }
  verifyPassword(hash: string, password: string) { return argon2.verify(hash, password).catch(() => false); }
}

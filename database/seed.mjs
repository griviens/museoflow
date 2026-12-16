import { createRequire } from 'node:module';
const require = createRequire(new URL('../backend/package.json', import.meta.url));
const { PrismaClient } = require('@prisma/client');
const argon2 = require('argon2');
const prisma = new PrismaClient();
const roles = [{ role: 'ADMIN', prefix: 'ADMIN' }, { role: 'OPERATOR', prefix: 'OPERATOR' }];
try {
  for (const { role, prefix } of roles) {
    const email = process.env[`${prefix}_EMAIL`]?.trim().toLowerCase();
    const displayName = process.env[`${prefix}_DISPLAY_NAME`]?.trim();
    const password = process.env[`${prefix}_PASSWORD`];
    if (!email && !displayName && !password) continue;
    if (!email || !displayName || !password || password.length < 12) {
      throw new Error(`${prefix}: configurare EMAIL, DISPLAY_NAME e PASSWORD (minimo 12 caratteri) insieme`);
    }
    const existing = await prisma.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' } } });
    if (existing) {
      const samePassword = await argon2.verify(existing.passwordHash, password).catch(() => false);
      const data = {};
      if (existing.email !== email) data.email = email;
      if (existing.displayName !== displayName) data.displayName = displayName;
      if (existing.role !== role) data.role = role;
      if (!existing.isActive) data.isActive = true;
      if (!samePassword) data.passwordHash = await argon2.hash(password, { type: argon2.argon2id });
      if (Object.keys(data).length) await prisma.user.update({ where: { id: existing.id }, data });
      console.log(`${role} verificato: ${email}`);
    } else {
      const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
      await prisma.user.create({ data: { email, displayName, passwordHash, role } });
      console.log(`${role} creato: ${email}`);
    }
  }
  console.log('Seed Identity completato.');
} finally { await prisma.$disconnect(); }

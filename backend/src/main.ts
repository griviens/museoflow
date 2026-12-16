import 'reflect-metadata';
import { ConsoleLogger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { setup } from './setup';
import { ApiErrorFilter } from './common/api-error.filter';

async function bootstrap() {
  for (const name of ['DATABASE_URL', 'JWT_ACCESS_SECRET']) if (!process.env[name]) throw new Error(`${name} non configurato`);
  if ((process.env.JWT_ACCESS_SECRET?.length ?? 0) < 32) throw new Error('JWT_ACCESS_SECRET deve contenere almeno 32 caratteri');
  if (process.env.QR_HMAC_SECRET && process.env.QR_HMAC_SECRET.length < 32) throw new Error('QR_HMAC_SECRET deve contenere almeno 32 caratteri');
  const port = Number(process.env.PORT ?? 3001);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT non valida');
  const app = await NestFactory.create(AppModule, { logger: new ConsoleLogger({ json: true }) });
  setup(app);
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true, transformOptions: { enableImplicitConversion: false } }));
  app.useGlobalFilters(new ApiErrorFilter());
  await app.listen(port, '0.0.0.0');
}
void bootstrap().catch(() => { console.error('Avvio backend fallito: verificare la configurazione.'); process.exitCode = 1; });

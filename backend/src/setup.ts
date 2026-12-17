import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export function setup(app: INestApplication) {
  app.setGlobalPrefix('api/v1');
  app.enableShutdownHooks();
  const config = new DocumentBuilder().setTitle('MuseoFlow REST API').setVersion('1.4.0')
    .setDescription('API MuseoFlow v1.4.0. Le 25 operazioni attive sono documentate secondo il contratto versionato; API-005 e API-006 sono ritirate.')
    .addServer('/api/v1')
    .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, 'bearerAuth')
    .addCookieAuth('mf_refresh', { type: 'apiKey', in: 'cookie' }, 'refreshCookie')
    .build();
  const document = SwaggerModule.createDocument(app, config, { ignoreGlobalPrefix: true });
  document.components ??= {};
  document.components.schemas ??= {};
  document.components.schemas.CheckInRequest = {
    oneOf: [
      { $ref: '#/components/schemas/CheckInByQr' },
      { $ref: '#/components/schemas/CheckInById' },
    ],
    description: 'Fornire qrPayload per scansione o bookingId per verifica manuale.',
  };
  for (const schema of Object.values(document.components?.schemas ?? {})) {
    if ('type' in schema && schema.type === 'object') schema.additionalProperties = false;
  }
  if (process.env.APP_ENV !== 'production' && process.env.SWAGGER_ENABLED === 'true') {
    SwaggerModule.setup('api/v1/docs', app, document, { jsonDocumentUrl: '/api/v1/docs/openapi.json' });
  }
  return document;
}

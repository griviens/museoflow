import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export function setup(app: INestApplication) {
  app.setGlobalPrefix('api/v1');
  app.enableShutdownHooks();
  const config = new DocumentBuilder().setTitle('MuseoFlow REST API').setVersion('1.4.0')
    .setDescription('Contratto incrementale: API-001–004, API-007–016, API-022–024, API-026–027 sono implementate. API-025 e il check-in restano nell’INC-04; il ranking Smart Booking resta nell’INC-05.')
    .addServer('/api/v1')
    .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, 'bearerAuth')
    .addCookieAuth('mf_refresh', { type: 'apiKey', in: 'cookie' }, 'refreshCookie')
    .build();
  const document = SwaggerModule.createDocument(app, config, { ignoreGlobalPrefix: true });
  for (const schema of Object.values(document.components?.schemas ?? {})) {
    if ('type' in schema && schema.type === 'object') schema.additionalProperties = false;
  }
  if (process.env.APP_ENV !== 'production' && process.env.SWAGGER_ENABLED === 'true') {
    SwaggerModule.setup('api/v1/docs', app, document, { jsonDocumentUrl: '/api/v1/docs/openapi.json' });
  }
  return document;
}

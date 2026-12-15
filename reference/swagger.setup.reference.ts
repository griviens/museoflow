// Scheletro d'integrazione nel bootstrap di NestJS, non applicazione completa.
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { INestApplication } from '@nestjs/common';

export function installSwagger(app: INestApplication) {
  if (process.env.APP_ENV === 'production' || process.env.SWAGGER_ENABLED !== 'true') return;
  const config = new DocumentBuilder()
    .setTitle('MuseoFlow REST API')
    .setDescription('Documentazione live dei controller NestJS')
    .setVersion('1.4.0')
    .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, 'bearerAuth')
    .addCookieAuth('mf_refresh', { type: 'apiKey', in: 'cookie' }, 'refreshCookie')
    .build();
  const document = () => SwaggerModule.createDocument(app, config, { operationIdFactory: (_c, methodKey) => methodKey });
  SwaggerModule.setup('api/v1/docs', app, document, {
    jsonDocumentUrl: '/api/v1/docs/openapi.json',
    yamlDocumentUrl: '/api/v1/docs/openapi.yaml',
  });
}
// Controller: @ApiOperation({ operationId: 'api027_registrazione_visitatore', summary: 'API-027 · ...' })
// DTO: @ApiProperty(), @ApiResponse(), @ApiBearerAuth('bearerAuth') per route JWT.

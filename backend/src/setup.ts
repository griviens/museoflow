import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export function setup(app: INestApplication) {
  app.setGlobalPrefix('api/v1');
  app.enableShutdownHooks();
  const config = new DocumentBuilder().setTitle('MuseoFlow REST API').setVersion('1.5.1')
    .setDescription('API MuseoFlow v1.5.1. Le 25 operazioni attive sono documentate secondo il contratto versionato; API-005 e API-006 sono ritirate.')
    .addServer('/api/v1')
    .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, 'bearerAuth')
    .addCookieAuth('mf_refresh', { type: 'apiKey', in: 'cookie' }, 'refreshCookie')
    .build();
  const document = SwaggerModule.createDocument(app, config, { ignoreGlobalPrefix: true });
  document.openapi = '3.0.3';
  const requiredRoles: Record<string, string[]> = {
    api004_crea_prenotazione: ['VISITOR'], api023_elenco_e_storico_personale: ['VISITOR'],
    api024_dettaglio_prenotazione_propria: ['VISITOR'], api025_recupero_qr: ['VISITOR'], api026_annullamento_personale: ['VISITOR'],
    api011_visite_backoffice: ['OPERATOR', 'ADMIN'], api012_crea_visita: ['ADMIN'], api013_aggiorna_visita_e_stato: ['ADMIN'],
    api014_fasce_backoffice: ['OPERATOR', 'ADMIN'], api015_crea_fascia: ['ADMIN'], api016_aggiorna_fascia: ['ADMIN'],
    api017_ricerca_prenotazioni: ['OPERATOR', 'ADMIN'], api018_annullamento_operativo: ['OPERATOR', 'ADMIN'],
    api019_verifica_qr: ['OPERATOR', 'ADMIN'], api020_registra_ingresso: ['OPERATOR', 'ADMIN'], api021_dashboard: ['ADMIN'],
    api010_profilo_autenticato: ['VISITOR', 'OPERATOR', 'ADMIN'],
  };
  for (const path of Object.values(document.paths)) {
    for (const operation of Object.values(path ?? {})) {
      if (operation && typeof operation === 'object' && 'operationId' in operation) {
        const roles = requiredRoles[String(operation.operationId)];
        if (roles) (operation as Record<string, unknown>)['x-required-roles'] = roles;
      }
    }
  }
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

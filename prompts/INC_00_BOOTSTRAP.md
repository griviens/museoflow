# INC-00 — Bootstrap dell'ambiente MuseoFlow

**Obiettivo.** Rendere il repository avviabile e riproducibile, predisponendo le basi tecniche senza sviluppare ancora i flussi applicativi.

## Attività

- Predisponi il workspace TypeScript con `frontend/` Next.js/React e `backend/` NestJS, separati per responsabilità e con moduli di dominio inizialmente vuoti.
- Introduci Prisma con PostgreSQL, gestione delle migration e un meccanismo di seed; considera `docs/database/schema.reference.sql` modello di progetto, **non** script da eseguire oltre alle migration.
- Configura Dockerfile e `compose.yaml` con soli tre servizi `frontend`, `backend`, `db`; database persistente in volume, rete interna, healthcheck, frontend come punto d'ingresso, instradamento same-origin `/api/v1`.
- Implementa **API-022**, `GET /api/v1/health/ready`, distinguendo lo stato del backend e della connessione al database secondo OpenAPI. Predisponi una homepage minima.
- Fornisci `.env.example` senza valori segreti, `.gitignore`, README e comandi di installazione, migration, seed, build, test e avvio/arresto Docker.
- Predisponi l'integrazione con `@nestjs/swagger` e l'accesso a Swagger UI su `/api/v1/docs` nello sviluppo locale; la copertura degli altri controller sarà completata nei successivi incrementi.

## Accettazione

- `docker compose up --build -d` avvia i tre servizi nell'ambiente disponibile; verifica frontend e `GET /api/v1/health/ready` attraverso il punto d'ingresso applicativo.
- Migration Prisma applicabili da database vuoto e rieseguibili correttamente secondo il workflow documentato.
- Build, lint e test base eseguiti; healthcheck verificato anche quando il database non risponde, se tecnicamente riproducibile.
- Non sono ancora implementati autenticazione, catalogo, prenotazioni, QR o dashboard.

## Perimetro

Non introdurre servizi IAM esterni, broker, code, pagamenti, cloud provider, funzionalità applicative o UI avanzata. I file `reference/` sono esempi da adattare, non configurazioni da considerare già eseguibili.

## Regole comuni di esecuzione

1. Leggi `AGENTS.md`, `docs/implementation/IMPLEMENTATION_PLAN.md`, `docs/specs/Analisi_Funzionale_v1.5.md`, `docs/specs/Progettazione_Tecnica_v1.8.md`, `docs/api/openapi.yaml` e i riferimenti pertinenti in `docs/diagrams/` e `docs/traceability.csv`. In caso di discordanza consulta i DOCX approvati in `docs/specs/`; non cambiare arbitrariamente i requisiti.
2. Ispeziona **prima** il repository e il lavoro già realizzato. Procedi in modo incrementale; non rigenerare né sovrascrivere codice funzionante o modifiche locali. Non eseguire incrementi già completati, se non per correggere problemi verificati.
3. Mantieni frontend Next.js/React, backend NestJS organizzato per moduli, PostgreSQL/Prisma e Docker Compose (`frontend`, `backend`, `db`), con unico origin HTTP per il browser e portabilità cloud-agnostic.
4. Rispetta gli identificativi `UC`, `RF`, `RB`, `TA` e `API`; il contratto `docs/api/openapi.yaml` prevale per route, payload, response, errori, sicurezza e `operationId`. Evita endpoint o funzionalità extra non giustificati.
5. Completa insieme logica, UI pertinente, migrazioni quando necessarie, DTO/Swagger, test automatici e documentazione essenziale. Non inserire segreti nel repository e non usare `localStorage` per i token.
6. Se emergono decisioni tecniche non definite o conflitti fra specifiche, scegli la soluzione più semplice compatibile con i requisiti, segnala la decisione e aggiornane i riferimenti tecnici. **Non** adattare l'analisi funzionale a un'implementazione incompleta.
7. Concludi riportando: file modificati; API e casi d'uso coperti; migration e comandi di avvio; test eseguiti con esiti verificabili; limiti o scostamenti. Non dichiarare superato un test che non hai eseguito.

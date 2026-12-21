# Riepilogo finale di consegna MuseoFlow

Data collaudo: 17/12/2026. L’incremento 6 consolida e documenta il prototipo degli incrementi 0–5, senza aggiungere funzionalità applicative o modificare le specifiche funzionali.


Questo rapporto descrive il collaudo del 17 dicembre. Per i risultati successivi consultare il [documento Word di collaudo](../specs/MuseoFlow_Collaudo_v1.3.docx), la [matrice corrente TA-01–TA-20](../evidence/ta-execution-matrix.md) e l’[indice delle evidenze](../evidence/evidence-index.md).

## Struttura e componenti

- `frontend/` contiene l’app Next.js/React e il proxy browser `/api/v1`.
- `backend/` contiene i moduli NestJS di dominio, DTO, controller, servizi e test Jest/Supertest.
- `database/` contiene schema Prisma, seed e migration.
- `compose.yaml` avvia `frontend`, `backend` e `db` PostgreSQL sulla rete privata, con un solo ingresso browser.
- `docs/api/` contiene OpenAPI versionato e indice API. Swagger UI live è esposto via proxy su `/api/v1/docs/`, JSON su `/api/v1/docs/openapi.json`.
- `scripts/` contiene smoke test HTTP, E2E Playwright e validatori OpenAPI.
- `docs/evidence/ta-execution-matrix.md` registra i 19 test di accettazione. `docs/evidence/evidence-index.md` cataloga gli screenshot selezionati.

## Versioni rilevate

- Node.js host 20.19.2, npm 10.8.2.
- Docker usa immagini `node:22-bookworm-slim` e `postgres:17-bookworm`.
- Next.js 16.5.1, React 19.2, NestJS 11, Prisma 6.19.3.
- Versioni da `package.json` e immagini Compose del collaudo, non da un lock di piattaforma Docker remoto.

## Migrazioni, seed e avvio pulito

Migration versionate presenti:

1. `database/migrations/20261215000000_bootstrap`
2. `database/migrations/20261216000000_refresh_token_history`

Nell’incremento 6 non è stata necessaria una nuova migration. Ho avviato un progetto Compose isolato (`museoflow-inc06-clean`) con porta 3010 e volume PostgreSQL vuoto. Frontend, backend e database sono diventati healthy. All’avvio il backend ha applicato entrambe le migration. Prisma ha indicato `No pending migrations to apply`. `smoke_bootstrap.py` e il confronto OpenAPI live sono passati. Il seed è stato eseguito due volte, creando prima e verificando poi gli account ADMIN e OPERATOR configurati nell’ambiente. Infine è stato rimosso soltanto il progetto di test usa-e-getta e il relativo volume.

Avvio riproducibile da checkout pulito, dopo configurazione locale di `.env` seguendo il README:

```bash
cp .env.example .env
# valorizzare database, segreto JWT e account interni nel file locale .env
docker compose up --build -d --wait
docker compose ps
python3 scripts/smoke_bootstrap.py http://localhost:3000
docker compose run --rm backend npm run db:seed
```

## Verifiche eseguite

- `npm run lint` — superato, ESLint e typecheck frontend/backend.
- `npm run build` — superato; il backend è stato ricostruito anche nell’immagine Compose. La build Next.js 16.5.1 è passata nello stack isolato.
- `npm test --workspace @museoflow/backend -- --runInBand` — 6 suite, 35 test superati.
- `npm run verify:contracts` — superato, 25 operationId e riferimenti/tracciabilità verificati.
- `npm run verify:contracts:live` — superato, YAML/JSON coerenti e 25 operazioni Swagger live allineate su route, metodo, operationId, parametri, payload, response, status, header e sicurezza.
- Tutti gli smoke HTTP — superati: `smoke_bootstrap.py`, `smoke_identity.py`, `smoke_catalog.py`, `smoke_bookings.py`, `smoke_checkin.py`, `smoke_inc05.py`.
- `node scripts/e2e_inc04.mjs`, `node scripts/e2e_inc05.mjs`, `node scripts/e2e_inc06.mjs` — superati con Chrome headless, senza errori JavaScript rilevati; screenshot acquisiti/aggiornati in `docs/evidence/screenshots/`.
- Docker Compose corrente e stack isolato — servizi healthy. Migration e seed verificati sul database pulito.
- `git diff --check` — superato nell’ultima verifica documentale.

La matrice [TA-01–TA-19](../evidence/ta-execution-matrix.md) riporta per ogni scenario attore, riferimenti UC/RF, prerequisiti/azioni, atteso, osservato ed evidenza. TA-13 è misurato in test backend con tempo controllato, non mediante attesa reale browser. Le verifiche browser sono Playwright/Chrome headless, non sessione interattiva dell’in-app browser. La scansione fotocamera QR non è automatizzata, il test verifica il percorso di inserimento manuale del payload.

## API e conformità

Il contratto attivo contiene 25 operazioni. API-005 e API-006 restano ritirate. Le correzioni in questo incremento hanno allineato i metadati Swagger NestJS ai tipi OpenAPI già approvati, completato documentazione degli errori 500 previsti, associato lo schema request `CheckInRequest` e aggiornato la descrizione del documento live. Non sono cambiati path, semantica funzionale, payload approvati o operationId; `docs/api/openapi.yaml` non è stato alterato.

È stato aggiunto `scripts/verify_live_contract.mjs` e il test `backend/test/bootstrap.spec.ts` ora confronta l’esportazione live con la baseline. Lo script bootstrap controlla inoltre l’intero conteggio delle operazioni invece di assumere che Swagger contenga solo gli endpoint iniziali.

## Rischi e limiti residui

- Durante `npm ci` nei build container npm ha segnalato 23 vulnerabilità complessive (19 moderate, 4 high). Dopo `npm prune --omit=dev` l’immagine backend segnala 4 high. Ho mantenuto le versioni nel perimetro di hardening e non ho lanciato aggiornamenti potenzialmente incompatibili. Il tentativo di `npm audit --omit=dev` dall’host non ha potuto raggiungere `registry.npmjs.org` per DNS assente, quindi manca il dettaglio advisory aggiornato.
- Sono presenti avvisi di deprecazione per dipendenze indirette `inflight`, `glob` ed ESLint durante installazione. Valutare upgrade lockfile dedicato.
- Il rate limit login/registrazione è in memoria e dimensionato per l’istanza locale singola, come già documentato nel README. Una futura topologia multi-replica necessita di valutazione architetturale.
- Alcune prove di browser sono integrate e automatizzate, ma non sostituiscono verifiche manuali su dispositivi reali, camera e permessi.

## File Incremento 6

- Swagger: DTO e controller di `auth`, `bookings`, `check-in`, `dashboard`, `slots`, `visits`; `backend/src/setup.ts`.
- Collaudo/contratto: `backend/test/bootstrap.spec.ts`, `scripts/verify_live_contract.mjs`, aggiornamento `scripts/smoke_bootstrap.py`, `scripts/smoke_catalog.py`, `scripts/e2e_inc04.mjs`, nuovo `scripts/e2e_inc06.mjs`.
- Documentazione: `README.md`, `docs/evidence/evidence-index.md`, `docs/evidence/ta-execution-matrix.md`, questo report.
- Nessun file `.env`, credenziale, token o dato di produzione è stato aggiunto.

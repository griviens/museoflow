# Report incremento 1 — Identity & Access Management

Data verifica: 16 dicembre 2026. Perimetro consegnato: API-027, API-007,
API-008, API-009 e API-010. Le specifiche funzionale, tecnica e OpenAPI statica
sono rimaste invariate.

## API operative

| ID | Metodo e percorso | Esito implementato |
| --- | --- | --- |
| API-027 | `POST /api/v1/auth/register` | `201 UserProfile`; crea solo VISITOR, nessuna sessione. |
| API-007 | `POST /api/v1/auth/login` | `200 AuthResponse`; JWT da 900 s e cookie refresh HttpOnly. |
| API-008 | `POST /api/v1/auth/refresh` | `200 AuthResponse`; verifica Origin e ruota token in transazione. |
| API-009 | `POST /api/v1/auth/logout` | `204`; revoca sessione e cancella cookie. |
| API-010 | `GET /api/v1/auth/me` | `200 UserProfile`; richiede Bearer JWT e verifica account attivo. |

Swagger live include i cinque operationId stabili, i DTO, gli schemi, gli status
code e i security scheme Bearer/cookie. I test confrontano operationId, status,
riferimenti request/response e modalità di autenticazione con la baseline JSON
OpenAPI.

## Persistenza e decisioni tecniche

Migration aggiunta: `database/migrations/20261216000000_refresh_token_history/migration.sql`.
La tabella `refresh_token_history` registra hash SHA-256 univoco dei token
sostituiti, sessione proprietaria e timestamp. Il token corrente resta in
`auth_sessions.refresh_token_hash`; il token in chiaro non viene persistito.
La relazione usa `ON DELETE CASCADE`, quindi la cronologia segue il ciclo di vita
della sessione. Al refresh PostgreSQL blocca la riga della sessione (`FOR UPDATE`);
la stessa transazione archivia il vecchio hash e aggiorna hash, rotazione e
scadenza. Se un hash storico viene presentato, la sessione associata viene revocata.

Le password sono hash Argon2id. I refresh sono 32 byte casuali codificati
base64url; gli access JWT HS256 hanno TTL 15 minuti e claim `sub`, `role`, `iss`,
`aud`, `iat`, `exp` e `jti`. Il `jti` rende distinti due token emessi nello stesso
secondo. L’access JWT già emesso resta valido fino alla propria scadenza, in linea
con la progettazione.

Il rate limit registra al massimo cinque tentativi per email e finestra di 15
minuti; una richiesta riuscita azzera il contatore. La soluzione è in memoria e
il limite è quindi locale alla singola istanza. Per il prototipo a istanza singola
non è stata introdotta infrastruttura ulteriore; più repliche richiederanno uno
store condiviso.

Il cookie è HttpOnly, SameSite=Lax, Path `/api/v1/auth`, TTL sette giorni e Secure
quando `COOKIE_SECURE=true` o il proxy comunica `X-Forwarded-Proto: https`.
Refresh e logout confrontano `Origin` con `APP_ORIGIN` e rifiutano origine mancante
o diversa.

Il seed usa esclusivamente variabili `ADMIN_*` e `OPERATOR_*`; crea o aggiorna i
ruoli interni e conserva l’hash già valido alle riesecuzioni, così da essere
idempotente. La registrazione non accetta un ruolo dal client. Il file `.env`
locale generato durante i controlli è ignorato da Git e non è incluso nel diff.

## Verifiche eseguite

| Comando/controllo | Esito |
| --- | --- |
| `npm ci` e installazione dipendenze Identity | Superati; lockfile aggiornato. |
| `npm run db:generate` | Superato con Prisma Client 6.19.3. |
| `npm run lint` | Superato: ESLint e typecheck dei due workspace. |
| `npm test` | Superato: 12 test in 2 suite, tutti verdi. |
| `npm run build` | Superato per Next.js e NestJS. |
| `npm run verify:contracts` | Superato: baseline OpenAPI e tracciabilità documentale. |
| `docker compose config --quiet` | Superato. |
| `docker compose up --build -d --wait --wait-timeout 180` | Superato; frontend, backend e PostgreSQL healthy. |
| Migration su PostgreSQL | Superata; migration Identity applicata e nessuna migration pendente al controllo successivo. |
| `docker compose run --rm backend npm run db:seed` | Superato due volte: account ADMIN/OPERATOR creati, poi verificati senza duplicati. |
| `python3 scripts/smoke_bootstrap.py http://localhost:3000` | Superato: homepage, readiness e Swagger attraverso il frontend. |
| `python3 scripts/smoke_identity.py http://localhost:3000` | Superato su PostgreSQL reale: registrazione, duplicato, validazione, login, profilo, refresh, riuso/revoca, logout, Origin, confronto live OpenAPI e due refresh simultanei (un 200, un 401). |
| `git diff --check` | Superato. |

I test Jest avviano NestJS via HTTP e simulano il repository Prisma per rendere
ripetibili i casi applicativi. Lo script `smoke_identity.py` completa la verifica
con PostgreSQL e tutti i container reali. TA-03, TA-04 e TA-18 sono coperti nei
test; l’endpoint admin del prossimo incremento resta assente, mentre `RolesGuard`
è verificato direttamente per un VISITOR che richiede ADMIN.

## File implementati

- Backend Identity: `backend/src/auth/` (controller, servizio, DTO e modulo) e
  `backend/src/users/` (servizio profili/registrazione e modulo).
- Sicurezza condivisa: `backend/src/common/` (JWT guard, guard ruoli, decoratori,
  rate limit e filtro errori); bootstrap applicazione aggiornato.
- Frontend: `frontend/app/auth/` (registrazione, accesso, profilo, logout e
  rinnovo automatico) e link dalla pagina iniziale.
- Database/seed: `database/schema.prisma`, migration Identity, `database/seed.mjs`.
- Configurazione: `compose.yaml`, `.env.example`, package manifest/lockfile.
- Test e documenti: `backend/test/auth.integration.spec.ts`, test bootstrap
  aggiornato, `scripts/smoke_identity.py`, `scripts/smoke_bootstrap.py`, `README.md`.

## Limiti residui

- `npm audit` continua a segnalare quattro vulnerabilità high nella dependency
tree runtime Prisma 6.19.3 già presente nel bootstrap (`prisma`, `@prisma/config`,
`deepmerge-ts`, `effect`). L’aggiornamento indicato è Prisma 7, major upgrade che
richiede migrazione della configurazione e non è stato introdotto in questo
incremento.
- Il throttling in memoria non coordina più processi/repliche e si resetta al
riavvio del backend. Il comportamento per singola istanza è verificato.
- Nessun endpoint di catalogo o backoffice è stato aggiunto; le prove dei ruoli
usano la guard senza creare una route futura.

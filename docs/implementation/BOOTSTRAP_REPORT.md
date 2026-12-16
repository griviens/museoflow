# Report incremento 0 — Bootstrap

Data verifica: 16 dicembre 2026. Perimetro: esclusivamente incremento 0. API-022
è l’unica API implementata. I moduli Auth/Users, Visits/Slots, Bookings,
SmartBooking, CheckIn e Dashboard sono predisposti senza route o comportamento.
Nessun test TA-01–TA-19 è dichiarato completato.

## Esiti verificati

| Controllo | Esito |
| --- | --- |
| `npm ci` | Superato; 553 pacchetti installati dal lockfile. |
| `npm run db:generate` | Superato con Prisma Client 6.19.3. |
| `npm run lint` | Superato: ESLint e typecheck frontend/backend. |
| `npm run build` | Superato per Next.js 16.5.1 e NestJS. |
| `npm test` | Superato: 6 test su API-022, Swagger, errore DB e assenza di route successive. |
| `npm run verify:contracts` | Superato: 25 operazioni nella baseline, indici, schemi e tracciabilità documentale. |
| `npm run db:seed` | Superato: il seed bootstrap non inserisce account o dati applicativi. |
| `docker compose config --quiet` | Superato. |
| `docker compose up --build -d --wait --wait-timeout 180` | Superato. DB, backend e frontend healthy. |
| Migration PostgreSQL | Superata: migration `20261215000000_bootstrap` registrata e applicata. |
| `python3 scripts/smoke_bootstrap.py` | Superato: homepage, API-022 con query PostgreSQL e Swagger UI/asset/JSON attraverso il solo ingresso HTTP `localhost:3000`. |
| `git diff --check` | Superato. |

Il test HTTP è stato eseguito con accesso locale autorizzato, poiché il sandbox
non consente ai test Supertest di aprire una porta. Anche la generazione Prisma ha
richiesto accesso alla cache Prisma dell’utente. Il build Docker ha eseguito una
seconda installazione pulita tramite `npm ci` e compilato entrambi i servizi.

## File introdotti o aggiornati

- Root: `.dockerignore`, `.env.example`, `.gitignore`, `compose.yaml`, `package.json`, `package-lock.json`, `eslint.config.mjs`, `README.md`.
- Frontend: `frontend/Dockerfile`, `frontend/package.json`, configurazione Next/TypeScript, pagina iniziale, stile e proxy runtime `frontend/app/api/v1/[...path]/route.ts`.
- Backend: `backend/Dockerfile`, pacchetto e configurazione TypeScript/Jest, bootstrap Nest, setup Swagger, API-022, DTO health, Prisma service/module e `backend/test/bootstrap.spec.ts`.
- Moduli predisposti senza logica: `auth`, `users`, `visits`, `slots`, `bookings`, `smart-booking`, `check-in`, `dashboard` sotto `backend/src/`.
- Database: `database/schema.prisma`, migration `database/migrations/20261215000000_bootstrap/migration.sql`, lock migration e seed vuoto `database/seed.mjs`.
- Verifica/documentazione: `scripts/smoke_bootstrap.py`, `docs/implementation/BOOTSTRAP_REPORT.md`.

`docs/api/openapi.yaml`, specifiche funzionale e tecnica, `docs/database/schema.reference.sql`, diagrammi e matrice di tracciabilità non sono stati alterati. La documentazione Swagger live riporta la sola API-022, coerente con la superficie effettivamente avviata.

## Problemi residui e punti aperti

- `npm audit` ha rilevato 23 vulnerabilità nella dependency tree completa (19 moderate e 4 high); l’audit runtime segnala 4 high nei pacchetti Prisma 6.19.3 (`prisma`, `@prisma/config`, `deepmerge-ts`, `effect`). L’audit indica come correzione Prisma 7, un salto di versione maggiore che richiede migrazione della configurazione e verifica prima dell’adozione. Le dipendenze di test includono inoltre avvisi di deprecazione (`inflight`, `glob`, ESLint 9.39.x). Build e test sono riusciti, ma l’aggiornamento della catena vulnerabile resta da pianificare.
- In Prisma 6 il modello non esprime tutti i vincoli del DDL: CHECK, indice case-insensitive su `lower(email)` e indice parziale delle sessioni restano nel SQL della migration. Non usare `prisma db push` per applicare lo schema e rivedere il DDL ad ogni futura migration.
- Prima dell’incremento Identity va definito il meccanismo che collega refresh token già ruotati alla sessione, poiché lo schema baseline conserva solo l’hash corrente. Il punto è già evidenziato in `AGENTS.md` e nel piano.
- Il frontespizio della progettazione tecnica DOCX riporta “1.7”; la baseline approvata continua a essere la v1.8 già identificata nella documentazione del repository.

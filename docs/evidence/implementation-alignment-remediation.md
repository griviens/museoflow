# Rapporto di remediation dell’allineamento

**Data verifica:** 18 dicembre 2026  
**Baseline:** Analisi Funzionale v1.7, Progettazione Tecnica v2.0, OpenAPI 3.0.3 / API 1.5.1.  
**Esito:** `PARZIALMENTE COMPLETATO` — i rilievi correttivi inclusi nella baseline sono stati applicati e le verifiche eseguite passano. Resta non dimostrata con PostgreSQL una prova di concorrenza per TA-06 e non è stata ripetuta l’intera suite E2E degli use case.

## Ambito e stato Git

Sono stati letti `AGENTS.md`, `prompts/AUDIT_02_ALLINEAMENTO_IMPLEMENTAZIONE.md`, il rapporto [implementation-alignment-audit.md](implementation-alignment-audit.md), le specifiche funzionali e tecniche, l’OpenAPI, gli schemi, le migration e la matrice di tracciabilità.

Il worktree risultava già modificato prima della remediation. In particolare `docs/api/api_catalog.json`, `docs/api/api_index.csv`, `docs/api/openapi.json`, `docs/api/openapi.yaml` e il prompt di audit avevano cambiamenti locali, alcuni staged. Questi contenuti sono stati conservati e allineati alla baseline indicata dall’utente. Nessun commit Git è stato creato.

## Matrice finding → intervento

| Finding | Intervento applicato | File e componenti interessati | Tracciabilità | Stato ed evidenza |
|---|---|---|---|---|
| A-01 Versioni e contratto Swagger | Allineati metadata Swagger live e documentazione al contratto 1.5.1 / OpenAPI 3.0.3. Aggiornate le estensioni ruolo per le operazioni protette e i controlli automatici. YAML e JSON sono identici e il confronto live controlla 25 operazioni, ID, route, parametri, DTO, status e sicurezza. | `AGENTS.md`, `backend/src/setup.ts`, `backend/src/health/*`, `scripts/verify_contract.py`, `scripts/verify_live_contract.mjs`, `docs/api/openapi.yaml`, `.json`, `api_catalog.json`, `api_index.csv` | Tutte le API; TA-15, TA-20 | **Completato.** `verify:contracts` e `verify:contracts:live` passano. Swagger live non produce più l’avviso di schema `ErrorResponse` duplicato dopo la condivisione del DTO health. |
| A-02 API-011 negata a OPERATOR | `GET /admin/visits` ammette OPERATOR e ADMIN. Creazione e modifica rimangono ADMIN-only. La pagina operatore legge l’elenco backoffice completo. | `backend/src/visits/visits.controller.ts`, `frontend/app/operator/availability/page.tsx`, test catalogo e bootstrap | UC-05, RF-27, TA-15/20, API-011/012/013 | **Completato.** Test di autorizzazione automatici passano; UI controllata. |
| A-03 API-018 ruolo non allineato | Annullamento operativo allineato al contratto 1.5.1 e alle regole documentate per OPERATOR/ADMIN, con verifica server-side e comando disponibile all’interfaccia operativa prevista. | `backend/src/check-in/check-in.controller.ts`, `frontend/app/admin/check-in/page.tsx`, `docs/api/*`, test | UC-05, RF-16, TA-14/20, API-018 | **Completato** rispetto alla baseline approvata. Test backend superati. |
| A-04 Consultazione operatore incompleta | API-014 e pagina operatore ora includono fasce pertinenti per visita e stato, capienza, posti impegnati, residui e percentuale di occupazione. La pagina non offre modifiche alle visite o alle fasce. | `backend/src/slots/*`, `frontend/app/operator/availability/page.tsx`, test catalogo | UC-05, RF-27, TA-16/20, API-011/014 | **Completato.** Verificato nel browser Codex con il giorno 19/12/2026 e screenshot Playwright. VISITOR respinto dai controlli automatici. |
| A-05 Intervallo della fascia non interamente verificato | La validazione controlla inizio e fine calcolata della fascia rispetto al periodo della visita, anche in creazione/modifica e quando si restringe il periodo. Il seed porta gli estremi in timestamp UTC. | `backend/src/slots/slots.service.ts`, `backend/src/visits/visits.service.ts`, `database/schema.prisma`, `database/seed.mjs`, nuova migration `20261218110000_visit_availability_timestamps` | UC-04, RF-12, TA-08, API-013/015/016 | **Completato.** Test del limite di fine visita superato; migration applicata in Compose e nessuna migration pendente. |
| A-06 Fasce visibili solo dopo il filtro iniziale | API-003 rende facoltativi `date` e `participants`. Senza gruppo restituisce disponibilità futura con residuo senza marcare una proposta. La pagina visita carica subito le fasce e poi consente di filtrare e chiedere suggerimenti per il gruppo. | `backend/src/slots/dto/*`, `backend/src/smart-booking/smart-booking.service.ts`, `frontend/app/visits/[id]/page.tsx`, OpenAPI e test | UC-01, RF-02–05, TA-02, API-003 | **Completato.** Test API e verifica live del contratto superati. |
| A-07 Schema logico e diagramma arretrati | Aggiornati modello di riferimento e diagramma con availability range timestamp e storia persistente dei refresh token. La nuova migration conserva i giorni precedentemente inclusivi convertendo il termine in limite superiore esclusivo a mezzanotte UTC. Le migration Prisma restano l’unica fonte applicata. | `database/schema.prisma`, `database/migrations/20261218110000_visit_availability_timestamps/`, `docs/database/schema.reference.sql`, `docs/diagrams/04_er.dot` | RF-12, RF-24, TA-08/18 | **Completato.** Stato Prisma in PostgreSQL: schema aggiornato, zero migration pendenti. |
| A-08 Segreti demo in `.env.example` | Rimosse password e segreti riutilizzabili dall’esempio. Lo script di avvio crea valori locali casuali in `.env` ignorato da Git e stampa le credenziali demo generate; README e script helper spiegano come recuperarle. | `.env.example`, `scripts/start-local.sh`, `scripts/show-local-credentials.sh`, `README.md`, `.gitignore` | RF-10, RF-23/24, TA-18 | **Completato.** Controllo shell e Compose superati. `.env` non è stato aggiunto al repository. |
| A-09 TA-06 concorrenza PostgreSQL reale | Il locking transazionale esistente è stato preservato. I test disponibili esercitano servizi con provider Prisma mock; non è stato aggiunto né eseguito un test di carico concorrente isolato contro PostgreSQL. | `backend/src/bookings/bookings.service.ts`, suite esistente | UC-02, RF-07, TA-06 | **PENDING.** La correttezza concorrente deve essere dimostrata con richieste simultanee in DB di test dedicato. |
| A-10 Migration/seed e DB live non disponibili nell’audit precedente | Compose è stato ricostruito e avviato. Migration status e seed sono stati eseguiti tramite entrypoint applicativo; seed idempotente verifica i tre account e lascia il dataset coerente. | `compose.yaml`, backend Docker entrypoint, `database/migrations/*`, `database/seed.mjs` | UC-01/04/08, TA-01/07/15/18 | **Completato.** PostgreSQL, backend e frontend healthy; 4 migration applicate, 3 utenti, 6 visite pubblicate e 144 fasce. Una seconda esecuzione del seed ha creato zero nuove fasce. |

## OpenAPI, Swagger e persistenza

- Baseline API mantenuta a **1.5.1**, senza rinumerare gli operationId o alterare le 25 operazioni. Il runtime è esposto dal punto d’ingresso applicativo e il confronto automatico con OpenAPI versionato è passato.
- API-003 ora documenta parametri facoltativi e supporta la prima consultazione delle disponibilità senza gruppo. API-014 mantiene `from` e `to` facoltativi e consente la lettura delle fasce nel contesto della visita. API-018 riflette i ruoli approvati OPERATOR/ADMIN.
- API-021 include filtro facoltativo per `visitTypeId` e aggregati `distributionByVisit` e `dailyTrend`. `SlotOccupancy` è stato ridotto alle proprietà definite nel contratto.
- Visite, fasce e dati dashboard usano i nomi e i tipi temporali stabiliti dal contratto. La migration `20261218110000_visit_availability_timestamps` converte il vecchio intervallo DATE inclusivo in `timestamptz(3)`, preservando l’ultimo giorno attraverso un estremo superiore esclusivo.
- Migration presenti e applicate: `20261215000000_bootstrap`, `20261216000000_refresh_token_history`, `20261218000000_visit_availability_range`, `20261218110000_visit_availability_timestamps`.

## Verifiche effettivamente eseguite

| Verifica | Comando o modalità | Esito |
|---|---|---|
| Lint, ESLint e typecheck | `npm run lint` | **PASS** |
| Build Next.js e NestJS | `npm run build` | **PASS** |
| Test automatici backend | `npm test -- --runInBand` | **PASS**, 6 suite, 38 test |
| Contratto statico | `npm run verify:contracts` | **PASS**, 25 operazioni, riferimenti, indice API, 9 UC e baseline |
| Contratto runtime | `npm run verify:contracts:live` | **PASS**, 25 operazioni live confrontate con YAML/JSON |
| Controllo YAML/JSON | incluso nel verificatore live | **PASS**, contenuti equivalenti |
| Compose | `docker compose config --quiet` | **PASS** |
| Avvio e health | `docker compose up --build -d --wait --wait-timeout 180`; `docker compose ps` | **PASS**, `db`, `backend`, `frontend` healthy |
| Migration | `docker compose exec -T backend node backend/docker-entrypoint.mjs node node_modules/prisma/build/index.js migrate status --schema database/schema.prisma` | **PASS**, database aggiornato, nessuna migration pendente |
| Seed ripetibile | `docker compose exec -T backend node backend/docker-entrypoint.mjs node database/seed.mjs` | **PASS**, account verificati, sei visite curate, zero nuove fasce duplicate |
| Conteggi PostgreSQL in sola lettura | Prisma client nel container | **PASS**, 1 ADMIN + 1 OPERATOR + 1 VISITOR, 6 visite pubblicate, 144 fasce |
| Smoke API | `GET /api/v1/health/ready`, `GET /api/v1/public/visits` via `localhost:3000` | **PASS**, health 200, catalogo 200 con 6 visite |
| Browser integrato | Codex, pagina `/operator/availability` e accesso OPERATOR a `/admin/dashboard` | **PASS** per consultazione/stato fasce e blocco dashboard riservata ad ADMIN |
| Browser automatizzato | Playwright Chrome headless, test UI locale per OPERATOR e ADMIN | **PASS**, schermate nuove acquisite, nessun errore `pageerror` |
| Controllo patch whitespace | `git diff --check` | **PASS** |
| Controllo shell bootstrap | `bash -n scripts/start-local.sh scripts/show-local-credentials.sh` | **PASS** |
| Test TA-06 concorrenza su PostgreSQL | Non implementato in questa remediation | **NOT_RUN**; residuo A-09 |
| E2E completi per tutte le nove UC e viewport mobile in questa remediation | Non rieseguiti integralmente | **NOT_RUN**; le evidenze precedenti restano archiviate, gli screenshot nuovi sono limitati ai flussi qui riverificati |

Le prime prove host-side del contratto runtime non potevano aprire socket locali e il primo `migrate status` invocato senza il bootstrap container non aveva `DATABASE_URL`. Sono state ripetute con i servizi autorizzati e con l’entrypoint che compone la connessione; gli esiti finali riportati sopra sono quelli riusciti. Non è stato eseguito alcun reset del database.

## Evidenze browser

- [UC-05 operator availability remediation](screenshots/UC-05_operator-availability-remediation.png) — OPERATOR consulta le fasce e l’occupazione per le sei visite pubblicate. La schermata mostra lo stato `OPEN`, capienza, residuo e percentuale; non espone azioni di modifica.
- [UC-06 dashboard filter remediation](screenshots/UC-06_dashboard-filter-remediation.png) — ADMIN usa il filtro visita e consulta KPI, grafici e fasce. Il database verificato non contiene prenotazioni di prova, quindi i valori sono zero. Non sono stati inseriti dati fittizi per rendere artificialmente popolati i grafici.

Le righe corrispondenti sono state aggiunte a `docs/evidence/evidence-index.md`. Playwright ha controllato le eccezioni JavaScript della pagina. Non è stata fatta un’ispezione approfondita delle richieste di rete in DevTools, né una nuova prova della camera QR o di prenotazione end-to-end.

## Scostamenti e residui

1. **TA-06 resta da dimostrare** con un test che lanci prenotazioni concorrenti in un database PostgreSQL isolato e verifichi il limite di capienza. I test attuali coprono la logica applicativa, ma Prisma viene sostituito con mock nella suite d’integrazione.
2. **La suite E2E completa non è stata rilanciata.** La verifica UI qui svolta si concentra su consultazione operatore e filtro dashboard; flusso di registrazione/prenotazione, camera QR, annullamento reale e viewport mobile non sono attestati da nuove esecuzioni.
3. Durante la ricostruzione il processo `npm prune --omit=dev` ha segnalato **4 vulnerabilità high** nel dependency tree. Non è stata eseguita una risoluzione automatica che potrebbe introdurre aggiornamenti incompatibili. È necessaria una revisione mirata delle dipendenze.
4. Il warning DTO duplicato è stato risolto riusando `ErrorResponseDto` per il healthcheck; dopo il rebuild il controllo dei log ha confermato che l’avviso non compare più.

## Riproduzione minima

```bash
npm run lint
npm run build
npm test -- --runInBand
npm run verify:contracts
docker compose up --build -d --wait --wait-timeout 180
npm run verify:contracts:live
docker compose exec -T backend node backend/docker-entrypoint.mjs node node_modules/prisma/build/index.js migrate status --schema database/schema.prisma
docker compose exec -T backend node backend/docker-entrypoint.mjs node database/seed.mjs
docker compose ps
```

Per il confronto Swagger e i controlli che usano `localhost`, eseguire i comandi in un ambiente che consenta connessioni ai servizi Docker locali. Nessun commit Git è stato creato automaticamente.

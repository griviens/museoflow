# Audit di coerenza tra implementazione e specifiche

**Data:** 18 dicembre 2026  
**Esito complessivo:** `NON_CONFORME` rispetto alla documentazione aggiornata.  
**Perimetro:** audit in sola lettura. Non sono state apportate modifiche al codice, alle migration, ai seed o alle specifiche. Questo rapporto è l'unico file creato nel repository durante l'audit.

## Sintesi esecutiva

Sono state confrontate l'Analisi Funzionale v1.7 (DOCX e Markdown), la Progettazione Tecnica v2.0 (DOCX e Markdown), il contratto `docs/api/openapi.yaml` presente nel worktree, il codice NestJS/Next.js, Prisma e migration, test, seed, Compose, documentazione e interfaccia disponibile. Il worktree era già modificato all'inizio: risultavano modificati/staged `docs/api/api_catalog.json`, `docs/api/api_index.csv`, `docs/api/openapi.json` e `docs/api/openapi.yaml`. Tali modifiche non sono state create né alterate dall'audit. I DOCX sono stati estratti in file temporanei esterni al repository per controllarne versione e contenuto.

L'implementazione copre gli use case principali fino alla gestione operativa, dashboard e hardening. Lint, typecheck e build passano. La suite test e il verificatore contratto falliscono dopo l'aggiornamento del contratto nel worktree a 1.5.1, poiché runtime e asserzioni di test sono ancora sulla baseline 1.4.0. Restano scostamenti su consultazione operatore, annullamento operativo, disponibilità mostrata prima dell'inserimento partecipanti e vincolo temporale delle fasce. Le verifiche che richiedono database Docker e Playwright non sono state completate per limiti dell'ambiente.

### Versioni e fonti effettivamente verificate

| Fonte | Versione rilevata | Esito |
|---|---:|---|
| `docs/specs/MuseoFlow_Analisi_Funzionale_v1.7.docx` e `Analisi_Funzionale_v1.7.md` | 1.7 | Presenti; i contenuti pertinenti a RF-27/TA-20 sono coerenti. |
| `docs/specs/MuseoFlow_Progettazione_Tecnica_v2.0.docx` e `Progettazione_Tecnica_v2.0.md` | 2.0 | Presenti; prescrive OpenAPI 1.5.1 e accesso operatore in sola lettura ad API-011/API-014. |
| `docs/api/openapi.yaml` | `info.version: 1.5.1` nel worktree | Versione richiesta presente nel file aggiornato; OpenAPI dichiarato 3.0.3. |
| Swagger live `/api/v1/docs/openapi.json` | `info.version: 1.4.0`, OpenAPI 3.0.0, 22 path | Non allineato a 1.5.1; descrizione riferisce 25 operazioni, incluse due ritirate. |
| `docs/api/api_index.csv` | matrice aggiornata nel worktree | Indica OPERATOR/ADMIN per API-011, API-014 e API-018; backend non ancora allineato su API-011/API-018. |
| `docs/database/schema.reference.sql` | intestazione progettazione v1.8 | Non riflette il modello tecnico v2.0 e le evoluzioni di schema presenti nelle migration. |

Prompt e contratto YAML nel worktree identificano OpenAPI 1.5.1; `AGENTS.md` e Swagger generato dal backend dichiarano ancora 1.4.0.

## Difformità e rilievi

### A-01 — Versioni OpenAPI e Swagger runtime non allineate — ALTO

- **Atteso:** contratto 1.5.1 coerente con documentazione tecnica e Swagger live.
- **Osservato:** `docs/api/openapi.yaml` nel worktree dichiara 1.5.1; `backend/src/setup.ts` e Swagger live dichiarano 1.4.0. `AGENTS.md` descrive ancora il riferimento come API 1.4.0.
- **Evidenza:** `docs/api/openapi.yaml:1-4`; `backend/src/setup.ts:7-8`; Progettazione v2.0:249; `AGENTS.md`, sezione Documentazione di riferimento; Swagger live letto su `/api/v1/docs/openapi.json`.
- **Conseguenza:** contratto versionato e documentazione runtime non coincidono; verificatore e test contengono aspettative della baseline 1.4.0.
- **Adeguamento proposto:** formalizzare la baseline approvata, quindi riallineare configurazione runtime, test e istruzioni.

### A-02 — Consultazione visite operatore: API-011 negata dal backend — ALTO

- **Atteso:** OPERATOR e ADMIN possono consultare le visite e le fasce in sola lettura (RF-27/TA-20, API-011/API-014); le mutazioni restano ADMIN-only. VISITOR deve essere respinto.
- **Osservato:** `GET /admin/visits` è protetta da `@Roles('ADMIN')`, dunque nega l'elenco visite al ruolo OPERATOR. Il frontend operatore aggira la lacuna usando `/public/visits`, che espone soltanto visite pubblicate e non costituisce consultazione backoffice completa. L'endpoint API-014 accetta OPERATOR/ADMIN. Il contratto 1.5.1 aggiornato descrive OPERATOR/ADMIN, ma il test TA-15 continua ad asserire 403 per OPERATOR su API-011 e codifica il comportamento difforme.
- **Evidenza:** `backend/src/visits/visits.controller.ts:27`; `frontend/app/operator/availability/page.tsx:14-21`; `backend/test/catalog.integration.spec.ts:69-76`; `backend/src/slots/slots.controller.ts:24-28`.
- **Adeguamento proposto:** dopo approvazione, consentire lettura API-011 ai due ruoli, conservare le mutazioni esclusivamente ADMIN e sostituire l'asserzione del test con casi OPERATOR=200, VISITOR=403, mutazioni OPERATOR=403.

### A-03 — API-018 annullamento operativo escluso per OPERATOR — ALTO

- **Atteso:** RF-16 definisce annullamento operativo per OPERATOR/ADMIN; la tabella attori aggiornata va verificata in parallelo con la progettazione e OpenAPI.
- **Osservato:** Il contratto 1.5.1 e l'index CSV aggiornati indicano OPERATOR/ADMIN; controller e test restano ADMIN-only. Il frontend mostra il comando solo ad ADMIN.
- **Evidenza:** `backend/src/check-in/check-in.controller.ts:17-31`; `docs/api/openapi.yaml:1129-1135`; `backend/test/bootstrap.spec.ts:202-210`; `frontend/app/admin/check-in/page.tsx:21,28`.
- **Nota:** RF-16, Progettazione v2.0 e contratto 1.5.1/index aggiornato concordano su OPERATOR/ADMIN; la discrepanza residua è nell'implementazione e nei test.
- **Adeguamento proposto:** confermare il ruolo previsto per API-018 con i responsabili della baseline; quindi aggiornare contratto, guard, UI e test insieme. Non è stato assunto autonomamente il comportamento desiderato.

### A-04 — Stato fascia assente dalla consultazione operatore e lista incompleta — MEDIO

- **Atteso:** RF-27/TA-20 richiede data, orario, stato, capienza, posti impegnati, residui e percentuale occupazione. L'operatore deve consultare le fasce della visita.
- **Osservato:** la pagina carica visite pubbliche e mostra soltanto gli slot OPEN futuri. Non presenta lo stato delle fasce, né fasce chiuse/non aperte. I dati mostrati includono posti prenotati, capienza e percentuale.
- **Evidenza:** `frontend/app/operator/availability/page.tsx:14-21,27`.
- **Adeguamento proposto:** usare l'endpoint backoffice read-only coerente con i ruoli approvati e rendere visibili tutte le fasce e il loro stato, mantenendo i campi di occupazione richiesti.

### A-05 — Fasce non verificate integralmente entro il periodo della visita — MEDIO

- **Atteso:** RF-12 e regole di business richiedono che l'intero intervallo della fascia, considerando la durata della visita, ricada nel periodo di disponibilità.
- **Osservato:** la validazione confronta la data di inizio (`startsAt`) con il range, ma non verifica che `endsAt` rimanga entro il termine del range. Una fascia che inizi nell'ultimo giorno e finisca oltre il limite può passare.
- **Evidenza:** `backend/src/slots/slots.service.ts:29-42,65,76-80`; validazione delle fasce esistenti in `backend/src/visits/visits.service.ts:89-94`.
- **Adeguamento proposto:** validare l'intervallo completo `[startsAt, endsAt]` sia in creazione/modifica fascia sia quando il range visita viene ristretto; aggiungere test per il confine temporale e per la durata configurata.

### A-06 — RF-02: fasce non mostrate immediatamente e filtro non corrispondente — MEDIO

- **Atteso:** dopo la selezione visita, mostrare direttamente fasce future disponibili nel periodo, con residui e filtro facoltativo per giorno; acquisire poi i partecipanti e aggiornare le opzioni.
- **Osservato:** la pagina dettaglio visita carica fasce solo dopo submit del form, che richiede data e numero partecipanti (preimpostato a 1), e limita la vista a una data selezionata. L'utente non vede subito l'elenco delle fasce future.
- **Evidenza:** `frontend/app/visits/[id]/page.tsx:13`.
- **Adeguamento proposto:** separare la consultazione iniziale dall'affinamento per data/partecipanti; mantenere il calcolo di capienza e suggerimento deterministico lato server.

### A-07 — Modello dati di riferimento e diagrammi arretrati — MEDIO

- **Atteso:** documentazione schema/diagrammi coerente con il modello Prisma e migration approvati.
- **Osservato:** schema di riferimento porta intestazione tecnica v1.8 e non documenta `refresh_token_history`; il diagramma ER non include il range di disponibilità delle visite né la storia dei refresh token. Prisma e migration contengono queste evoluzioni.
- **Evidenza:** `docs/database/schema.reference.sql:1`; `docs/diagrams/04_er.dot`; `database/migrations/20261216000000_refresh_token_history/migration.sql`; `database/migrations/20261218000000_visit_availability_range/migration.sql`; `database/schema.prisma`.
- **Adeguamento proposto:** aggiornare schema logico e diagrammi dopo approvazione delle evoluzioni; mantenere le migration Prisma come unica fonte applicata al database.

### A-08 — Credenziali demo/segreti in `.env.example` tracciato — ALTO

- **Atteso:** AGENTS.md vieta credenziali o chiavi nel codice/repository; `.env.example` deve contenere solo valori non segreti.
- **Osservato:** README pubblica password delle utenze demo; `.env.example` è tracciato e contiene password/segreti preimpostati. `.env` è ignorato e non risulta tracciato.
- **Evidenza:** `README.md:44-50`; `.env.example`; `git ls-files .env .env.example` (risulta tracciato `.env.example`, non `.env`).
- **Impatto:** valori appropriati per uso strettamente locale diventano riutilizzabili da chiunque ottenga il repository e possono essere scambiati per credenziali sicure.
- **Adeguamento proposto:** decidere un metodo di bootstrap locale che non presenti segreti riutilizzabili come sicuri; documentare chiaramente la natura solo locale e impedire l'uso in ambienti condivisi. Rotazione eventuale prima di esposizione pubblica.

### A-09 — Verifica TA-06/concorrenza non eseguita su PostgreSQL — MEDIO

- **Atteso:** prenotazioni simultanee non devono eccedere capienza; transaction/lock e test riproducibili su PostgreSQL.
- **Osservato:** il servizio acquisisce lock sulla riga della fascia, rilegge lo stato e ricalcola l'occupazione nella transazione; i test automatici usano mock/in-memory Prisma e non provano la concorrenza PostgreSQL reale. Avvio Docker impedito dall'accesso al socket.
- **Evidenza:** `backend/src/bookings/bookings.service.ts:28-40`; `docker compose ps` fallito per permission denied sul socket Docker.
- **Adeguamento proposto:** eseguire TA-06 contro database di test isolato con richieste concorrenti e verifica capienza, senza riutilizzare dati persistenti di sviluppo.

### A-10 — Verifica migrazioni/seed e stato live DB non disponibile — MEDIO

- **Atteso:** migration applicate e seed iniziale dimostrati su PostgreSQL avviato tramite Compose.
- **Osservato:** `docker compose config --quiet` passa, ma Docker daemon non è accessibile. Migration status e conteggi seed non verificati.
- **Evidenza:** `docker compose ps` permission denied; `npm exec prisma migrate status -- --schema database/schema.prisma` fallisce P1012 poiché l'ambiente host non espone `DATABASE_URL` (il Compose la compone da variabili POSTGRES).
- **Adeguamento proposto:** ripetere migration deploy, seed idempotente, verifica account/visite/fasce e smoke API in ambiente Docker disponibile.

### Contraddizioni documentali separate dai difetti

1. `AGENTS.md` e Swagger runtime descrivono API 1.4.0; prompt/Progettazione v2.0 e YAML nel worktree sono a 1.5.1. Va riallineata la documentazione runtime alla baseline approvata.
2. RF-16, Progettazione v2.0 e OpenAPI/index aggiornati assegnano API-018 a OPERATOR/ADMIN; controller/UI/test non lo consentono.
3. OpenAPI/index aggiornati riflettono i ruoli OPERATOR per API-011/014 e API-018, ma backend e test non sono interamente allineati.

## Matrice UC → RF → API/componente → test → esito

Stati: `IMPLEMENTATO_E_VERIFICATO` indica evidenza di test pertinente realmente eseguito; `IMPLEMENTATO_NON_VERIFICATO` indica codice presente senza verifica sufficiente in questo ambiente; `PARZIALE` indica copertura incompleta o comportamento difforme; `MANCANTE` indica funzione attesa assente; `NON_APPLICABILE_ALL_INCREMENTO` distingue attività non previste dal livello raggiunto. Un test unitario superato non equivale a verifica end-to-end con PostgreSQL/browser.

| UC | Tracciabilità | Componenti/API principali | Test/evidenza | Stato |
|---|---|---|---|---|
| UC-01 Catalogo e scelta visita | RF-01–05 | catalogo, `/public/visits`, `/public/slots`, `/public/smart-booking` | TA-01–02; test suite pass; browser catalogo disponibile ma non rifatto nell'audit | `PARZIALE` — RF-02 non mostra subito tutte le fasce |
| UC-02 Prenotazione | RF-06–08, RF-19–20 | bookings service, slot lock, area personale, QR | TA-05 parziale; TA-06 senza PostgreSQL concorrente; test suites pass | `PARZIALE` — concorrenza reale non verificata |
| UC-03 Annullamento prenotazione | RF-09, RF-26 | API prenotazione proprietario, FSM | test backend superati | `IMPLEMENTATO_E_VERIFICATO` a livello automatico; DB live non verificato |
| UC-04 Backoffice visite/fasce | RF-11–13, RF-27 | API-011/012/013/014/015/016 | TA-15 attesta erroneamente OPERATOR=403; TA-16 copertura di capacità parziale | `PARZIALE` — operatore non legge API-011; controllo range incompleto |
| UC-05 Ricerca e check-in | RF-14–16, RF-22, RF-27 | API-017–020, QR/manuale, availability operatore | TA-11–14, TA-19 copertura non integrale; TA-20 assente/non conforme | `PARZIALE` — annullamento e consultazione divergono |
| UC-06 Dashboard | RF-17–18 | dashboard service e grafici frontend | aggregation tests pass; browser/E2E non eseguito nell'audit | `IMPLEMENTATO_NON_VERIFICATO` nel browser attuale |
| UC-07 QR personale | RF-20–21, RF-26 | dettaglio prenotazione e QR visitor | servizio presente; verifica live non eseguita | `IMPLEMENTATO_NON_VERIFICATO` |
| UC-08 Identità | RF-10, RF-23–24 | Auth/Users, JWT, refresh, guard | test auth/bootstrap inclusi nelle suite pass | `IMPLEMENTATO_E_VERIFICATO` a livello test automatici; Compose non verificato |
| UC-09 Storico e navigazione | RF-19, RF-25–26 | area personale, menu per ruolo e proprietà | suite pass; evidenze screenshot repository datate 17–18/12 | `IMPLEMENTATO_NON_VERIFICATO` nel browser durante questo audit |

## Matrice completa requisiti funzionali

| RF | UC | Evidenza implementativa/test | Stato |
|---|---|---|---|
| RF-01 | UC-01 | catalogo filtra pubblicate/archiviate; test catalog suite | `IMPLEMENTATO_E_VERIFICATO` |
| RF-02 | UC-01 | `frontend/app/visits/[id]/page.tsx:13`; fasce caricate solo dopo submit | `PARZIALE` |
| RF-03 | UC-01 | calcolo residuo su prenotazioni CONFIRMED/CHECKED_IN nei servizi slot; test suite | `IMPLEMENTATO_E_VERIFICATO` |
| RF-04 | UC-01 | filtro disponibilità in base a partecipanti nel flusso di prenotazione; TA-02 parziale | `PARZIALE` |
| RF-05 | UC-01 | ordinamento per occupazione nel servizio smart booking; UI consente selezione alternativa; test suite | `IMPLEMENTATO_E_VERIFICATO` |
| RF-06 | UC-02 | booking assegnata all'utente autenticato; guard/proprietà; test backend | `IMPLEMENTATO_E_VERIFICATO` |
| RF-07 | UC-02 | transazione con lock, stato/futura/capienza; test mock, TA-06 reale non eseguito | `IMPLEMENTATO_NON_VERIFICATO` su PostgreSQL |
| RF-08 | UC-02 | booking CONFIRMED e riepilogo/QR area personale; test backend | `IMPLEMENTATO_E_VERIFICATO` |
| RF-09 | UC-03 | annullamento proprietario fino all'inizio, FSM; test backend | `IMPLEMENTATO_E_VERIFICATO` |
| RF-10 | UC-08 | login rifiuta credenziali/account inattivi, ruoli e guard; test auth | `IMPLEMENTATO_E_VERIFICATO` |
| RF-11 | UC-04 | CRUD visite ADMIN e archive; test catalog | `IMPLEMENTATO_E_VERIFICATO` per ADMIN |
| RF-12 | UC-04 | fascia contestuale visita e durata; controllo solo data inizio | `PARZIALE` |
| RF-13 | UC-04 | controllo capienza contro posti impegnati nel service; test backend | `IMPLEMENTATO_E_VERIFICATO` nei test eseguiti |
| RF-14 | UC-05 | ricerca prenotazioni manuale API-017 OPERATOR/ADMIN | `IMPLEMENTATO_E_VERIFICATO` a livello test |
| RF-15 | UC-05 | check-in intero gruppo, unicità e registrazione modalità/operatore | `IMPLEMENTATO_E_VERIFICATO` nei test service; DB live non verificato |
| RF-16 | UC-05 | API-018 ADMIN-only, UI cancel solo ADMIN | `NON_CONFORME` rispetto ad AF v1.7; conflitto con documenti tecnici/API |
| RF-17 | UC-06 | KPI, grafici di ripartizione/andamento/occupazione presenti | `IMPLEMENTATO_NON_VERIFICATO` in browser nell'audit |
| RF-18 | UC-06 | filtri dashboard nel service/UI; test aggregazione | `IMPLEMENTATO_NON_VERIFICATO` in browser nell'audit |
| RF-19 | UC-02/09 | backend guard/RBAC/proprietà e menu filtrato per ruolo | `IMPLEMENTATO_E_VERIFICATO` nei test automatici; revisione browser incompleta |
| RF-20 | UC-02/07 | QR opaco/verificabile, niente PII nel payload; test QR | `IMPLEMENTATO_E_VERIFICATO` nei test automatici |
| RF-21 | UC-07 | dettaglio titolare con QR e stato; route protetta | `IMPLEMENTATO_NON_VERIFICATO` nel browser corrente |
| RF-22 | UC-05 | QR e ricerca manuale, validatore condiviso backend | `IMPLEMENTATO_E_VERIFICATO` a livello service; E2E non eseguito |
| RF-23 | UC-08 | registrazione VISITOR, validazione e email unica; test | `IMPLEMENTATO_E_VERIFICATO` |
| RF-24 | UC-08 | access JWT, refresh opaco rotante, revoca/storia token | `IMPLEMENTATO_E_VERIFICATO` a livello test; DB Compose non verificato |
| RF-25 | UC-09 | storico per proprietario e filtri; test backend | `IMPLEMENTATO_E_VERIFICATO` nei test automatici |
| RF-26 | UC-03/07/09 | vincoli proprietà backend | `IMPLEMENTATO_E_VERIFICATO` nei test automatici |
| RF-27 | UC-05 | API-014 e pagina operatore espongono solo OPEN, senza stato; API-011 negata | `NON_CONFORME`/`PARZIALE` |

## Matrice completa test di accettazione

| TA | Scenario verificato richiesto | Evidenza disponibile | Stato |
|---|---|---|---|
| TA-01 | catalogo visite pubblicate | catalog suite e screenshot già presenti in `docs/evidence/screenshots/UC-01_catalogo-visite-guidate.png` | `IMPLEMENTATO_E_VERIFICATO` nei test correnti |
| TA-02 | fasce, residuo, gruppo e alternative | test funzionali parziali; UI richiede prima data e partecipanti | `PARZIALE` |
| TA-03 | prenotazione confermata/riepilogo | backend booking test pass | `IMPLEMENTATO_E_VERIFICATO` |
| TA-04 | annullamento e rilascio posti | backend booking/FSM test pass | `IMPLEMENTATO_E_VERIFICATO` |
| TA-05 | capienza senza conferma parziale | test segnato parziale e uso di mock | `PARZIALE` |
| TA-06 | richieste simultanee non superano capienza | service usa row lock; nessun test Postgres concorrente eseguito | `IMPLEMENTATO_NON_VERIFICATO` |
| TA-07 | pubblicazione e gestione visite admin | test catalog pass | `IMPLEMENTATO_E_VERIFICATO` |
| TA-08 | fascia coerente con durata/range | durata verificata, limite finale del range non coperto | `PARZIALE` |
| TA-09 | modifica capienza sotto prenotato rifiutata | test servizio capacità pass | `IMPLEMENTATO_E_VERIFICATO` nei test |
| TA-10 | scansione QR operativa | UI scanner presente; Playwright non è partito | `IMPLEMENTATO_NON_VERIFICATO` |
| TA-11 | QR valido risolto | test validazione QR/service pass; screenshot QR disponibile | `IMPLEMENTATO_E_VERIFICATO` a livello service |
| TA-12 | QR invalido/non ammesso rifiutato | test QR/service pass | `IMPLEMENTATO_E_VERIFICATO` a livello service |
| TA-13 | finestra check-in | controllo comune nel service e test temporalità QR | `IMPLEMENTATO_E_VERIFICATO` a livello service, manuale non testato separatamente |
| TA-14 | check-in manuale con stessa validità/unicità | percorso UI/API e service condiviso; test integrazione limitato | `IMPLEMENTATO_NON_VERIFICATO` end-to-end |
| TA-15 | solo admin gestisce visite | test corrente verifica OPERATOR=403 su GET API-011; conforme alla regola mutazioni ADMIN-only, difforme al requisito aggiornato di consultazione | `NON_CONFORME` per lettura operatore; mutazioni admin-only verificate |
| TA-16 | operatori consultano fasce, nessuna gestione | API-014 autorizza ruolo, ma UI omette stati/slot non OPEN e API-011 nega elenco completo | `PARZIALE` |
| TA-17 | dashboard KPI e grafici/filtri | test aggregazione service pass; browser attuale non verificato | `IMPLEMENTATO_NON_VERIFICATO` |
| TA-18 | login, ruoli e sessione | suite auth/bootstrap pass | `IMPLEMENTATO_E_VERIFICATO` a livello test automatici |
| TA-19 | secondo check-in rifiutato | vincolo univoco e servizio condiviso; test QR/manuale completo non presente | `IMPLEMENTATO_NON_VERIFICATO` su PostgreSQL/E2E |
| TA-20 | OPERATOR consulta, VISITOR negato, mutazioni solo ADMIN | API-011 nega OPERATOR e test TA-15 lo codifica; API-014 role access test; UI parziale | `NON_CONFORME` |

## API: perimetro e riscontri

Il contratto YAML del worktree dichiara 1.5.1 e contiene 25 operationId; `scripts/verify_contract.py` fallisce perché asserisce esplicitamente la versione 1.4.0. `backend/test/bootstrap.spec.ts` fallisce confrontando Swagger runtime e contratto aggiornato: per API-003 il runtime rende obbligatori `date` e `participants` e include `preferredTime`, mentre il contratto li rende facoltativi e non include quel parametro. Swagger live mostra 22 path e `info.version` 1.4.0. I controller esaminati usano il prefisso globale `/api/v1`.

| API | Esito mirato |
|---|---|
| API-011 GET `/admin/visits` | `NON_CONFORME`: OpenAPI 1.5.1 nel worktree dichiara OPERATOR/ADMIN, controller resta ADMIN-only. |
| API-012/013 | ADMIN-only per modifiche visita, guard coerente. |
| API-014 GET `/admin/slots` | OPERATOR/ADMIN ammessi; OpenAPI 1.5.1 rende facoltativi `visitTypeId`, `from`, `to`; DTO/controller richiedono `from` e `to`. |
| API-015/016 | ADMIN-only per creazione/modifica fascia, coerente. |
| API-017 ricerca | OPERATOR/ADMIN ammessi; ricerca manuale presente. |
| API-018 annullamento | OpenAPI 1.5.1/index aggiornati dicono OPERATOR/ADMIN, codice/test/UI restano ADMIN-only. |
| API-019 verifica QR | OPERATOR/ADMIN ammessi; validazione server-side presente. |
| API-020 check-in | OPERATOR/ADMIN ammessi; servizio unico applica validazioni per ingresso QR/manuale. |
| Altre 17 operazioni | Il contratto 1.5.1 contiene le operazioni, ma la verifica automatica non passa per l'asserzione di versione 1.4.0; conformità puntuale payload/status/errori non attestata per ogni operation (`NON_VERIFICATO`). |

Il dettaglio di status/payload/errori è stato confrontato con il file OpenAPI 1.5.1 presente nel worktree, ma i controlli automatizzati che dovrebbero validarlo non passano perché contengono asserzioni 1.4.0. Per le operation non campionate puntualmente l'esito resta `NON_VERIFICATO`, non prova di conformità.

## Database, architettura e dati

- Prisma contiene utenti, sessioni, visite, fasce, prenotazioni, check-in, eventi e storico refresh. Le migration versionate creano tali strutture; la storia persistente consente di ricondurre un refresh già ruotato alla sessione e gestire il riuso.
- La logica prenotazione usa transazione con lock della fascia, ricalcolo dei posti e scrittura booking/evento (`backend/src/bookings/bookings.service.ts:28-40`). È coerente per ispezione; concorrenza PostgreSQL non provata nell'ambiente.
- Il check-in condivide controlli temporali/stato e prevenzione doppio ingresso; il DB ha vincolo di unicità. Verifica database live non eseguita.
- `database/seed.mjs` presenta sei visite con descrizioni realistiche e dodici fasce per visita su date future, e crea gli account dai valori configurati. Non è stato possibile verificare conteggi sul DB in esecuzione.
- `docker compose config --quiet` passa. L'accesso a daemon, status migration, seed live e healthcheck è bloccato dall'accesso negato al socket Docker.
- La disponibilità delle fasce verifica la data di inizio anziché contenere l'intero intervallo, rilievo A-05.
- `.env` non è tracciato. `.env.example` è tracciato ma contiene valori di password/segreti preimpostati, rilievo A-08.

## Frontend e browser

Il browser integrato Codex era accessibile su `http://localhost:3000`. È stata controllata la pagina operatore di disponibilità e la pagina check-in con QR/ricerca manuale. Dopo hard reload la pagina disponibilità mostrava la fascia futura con occupazione, ma filtrava gli slot OPEN e non visualizzava lo stato. La pagina check-in esponeva QR e ricerca manuale. La console browser non mostrava errori JavaScript/errori di rete registrati durante la lettura.

È stato letto lo Swagger JSON live: 22 path, OpenAPI 3.0.0 e `info.version` 1.4.0. Non sono stati acquisiti nuovi screenshot per questo audit. Gli screenshot già presenti sono elencati in `docs/evidence/screenshots/` e l'indice esistente ne riporta l'associazione; non sono trattati come nuove esecuzioni visuali dell'audit.

Playwright non è stato eseguibile: il processo browser Chrome è terminato con `SIGABRT` e il runner ha riportato `kill EPERM`; il percorso UI non è stato completato. Non è stata modificata la UI.

## Controlli eseguiti

| Comando/controllo | Esito | Limite |
|---|---|---|
| `npm run lint` | PASS | ESLint e typecheck frontend/backend. |
| `npm test` | FAIL, 5/6 suite e 35/36 test passati | Fallisce `backend/test/bootstrap.spec.ts` sul confronto Swagger/API-003 con il contratto aggiornato. |
| `npm run build` | PASS | Build Next.js e NestJS. |
| `npm run verify:contracts` | FAIL | Lo script asserisce `info.version == 1.4.0`, ma OpenAPI nel worktree dichiara 1.5.1. |
| `DATABASE_URL=postgresql://unused:unused@127.0.0.1:5432/unused npx prisma validate --schema database/schema.prisma` | PASS | Validazione schema Prisma, non connessione DB. |
| `docker compose config --quiet` | PASS | Valida configurazione Compose, non avvio servizi. |
| `docker compose ps` | BLOCCATO | Permission denied su `~/.docker/run/docker.sock`. |
| `npm exec prisma migrate status -- --schema database/schema.prisma` | FAIL/AMBIENTE | P1012: `DATABASE_URL` non impostata nell'ambiente host. Nessuna migration eseguita. |
| `npm run verify:contracts:live` | FAIL/AMBIENTE | EPERM sulle connessioni host loopback 127.0.0.1:3000/::1:3000. Swagger letto in browser integrato separatamente. |
| `npm run test:ui:navigation` | FAIL/AMBIENTE | Chrome SIGABRT; kill EPERM; nessun percorso Playwright completato. |
| Browser integrato | PARZIALE | Lettura UI operatore, check-in e Swagger; nessuna suite E2E, nessuno screenshot nuovo. |
| `git status --short` | Worktree già modificato prima dei controlli | Presenti modifiche/staging preesistenti nei quattro file `docs/api/*` sopra. L'audit non li ha toccati; il rapporto è l'unico file creato dall'audit. |

Non sono stati eseguiti `migrate deploy`, seed, reset o test che alterano un database persistente.

## Piano di adeguamento prioritizzato

### P0 — Allineare la baseline documentale prima delle correzioni

1. Allineare `AGENTS.md`, configurazione Swagger live, test e verificatore alla versione 1.5.1 già presente nel worktree e indicata dal prompt/Progettazione v2.0.
2. Adeguare guard/UI/test di API-018 a OPERATOR/ADMIN, come riportato da RF-16, Progettazione Tecnica e OpenAPI/index aggiornati.
3. Aggiornare matrice API index, schema di riferimento e diagrammi quando la baseline è formalizzata.

### P1 — Correggere requisiti aggiornati già implementati in parte

4. Abilitare OPERATOR in sola lettura per API-011, mantenendo API-012/013/015/016 ADMIN-only; verificare VISITOR negato.
5. Allineare API-018, interfaccia e permessi alla baseline aggiornata.
6. Completare RF-27/TA-20 mostrando stato e tutte le fasce pertinenti per visita, con numeri di capienza/residuo/occupazione; limitare nel frontend ogni comando mutativo a ADMIN.
7. Spostare la consultazione iniziale delle fasce davanti a inserimento data/partecipanti, prevedendo il filtro facoltativo richiesto da RF-02.
8. Validare che ogni fascia, inclusa la fine calcolata dalla durata, resti entro l'intero intervallo visita.
9. Rimuovere o sostituire valori sensibili riutilizzabili da `.env.example` e documentare il bootstrap locale in conformità ad AGENTS.md.

### P2 — Dimostrare conformità end-to-end e resilienza

10. Aggiungere/aggiornare test per i permessi API-011/014/012/013/015/016/018, stato fasce, accesso VISITOR, test manuale/QR condivisi, doppio check-in e confini temporali.
11. Eseguire TA-06 e le migration/seed su PostgreSQL di test isolato tramite Docker Compose; verificare idempotenza e dataset.
12. Eseguire i flussi browser operatore/visitor/admin, layout desktop/mobile, errori e rete; acquisire solo screenshot effettivi e aggiornare l'indice evidenze.
13. Ripetere confronto integrale delle 25 operation incluse payload, response, status, errori e operationId contro OpenAPI 1.5.1 approvata.

## Conclusione

L'audit non attesta la conformità generale. Nel worktree è presente OpenAPI 1.5.1 e indici aggiornati, ma Swagger runtime e controlli restano sulla baseline 1.4.0: verificatore e una suite test falliscono. Permangono difformità su API-011, RF-27/TA-20, API-018, RF-02 e controllo del range temporale delle fasce. Avvio Docker, migration/seed live e Playwright restano non verificati per limiti di accesso/ambiente. Nessuna correzione è stata applicata; si attende la revisione del rapporto.

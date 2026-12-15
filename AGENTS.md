# Istruzioni per Codex – MuseoFlow

## Documentazione di riferimento

- **Analisi funzionale**: `docs/specs/MuseoFlow_Analisi_Funzionale_v1.5.docx` (`Analisi_Funzionale_v1.5.md` come supporto testuale).
- **Progettazione tecnica**: `docs/specs/MuseoFlow_Progettazione_Tecnica_v1.8.docx` (`Progettazione_Tecnica_v1.8.md` come supporto testuale).
- **Contratto REST vincolante**: `docs/api/openapi.yaml` (OpenAPI 3.0.3; API version 1.4.0), con ID delle operazioni stabili.
- **Schema dati e diagrammi di riferimento**: `docs/database/schema.reference.sql`, `docs/diagrams/`, `docs/traceability.csv`.

La documentazione funzionale definisce il comportamento osservabile; quella tecnica definisce i vincoli architetturali. Il contratto OpenAPI prevale per le firme degli endpoint. In caso di conflitti, individuare e documentare il punto prima di modificarne il comportamento; non inventare requisiti.

## Stack e vincoli

- Frontend Next.js/React, TypeScript.
- Backend NestJS/TypeScript, organizzato per moduli di dominio con responsabilità definite.
- Database PostgreSQL; utilizzare Prisma con migration versionate per l'implementazione dello schema di riferimento.
- Docker Compose con servizi `frontend`, `backend`, `db`; un solo punto d'ingresso HTTP per il browser; portabilità cloud-agnostic.
- Swagger UI live con `@nestjs/swagger`, sul percorso `/api/v1/docs` nello sviluppo locale; JSON OpenAPI disponibile su `/api/v1/docs/openapi.json`.
- **Non** introdurre servizi IAM esterni, code, broker, pagamenti, IA generativa, servizi cloud proprietari o altre infrastrutture non specificate.

## Regole funzionali da preservare

- Il pubblico consulta catalogo e disponibilità. Il VISITOR registrato può prenotare, annullare, consultare storico e recuperare i QR delle proprie prenotazioni.
- Ruoli: `VISITOR`, `OPERATOR`, `ADMIN`. Il backend applica autenticazione, RBAC e verifica di proprietà delle risorse.
- JWT **solo per access token**, TTL 15 minuti; refresh token **opaco**, casuale e rotante, conservato in cookie HttpOnly; hash in PostgreSQL. Non introdurre refresh JWT.
- Stato di prenotazione e check-in secondo FSM; limitazioni temporali, capienza e concorrenza sono regole backend. Per confermare una prenotazione effettuare una transazione con lock della fascia e ricontrollo della disponibilità.
- QR senza PII né credenziali applicative; verifica server-side e prevenzione dei check-in doppi; alternativa di ricerca manuale per l'operatore.
- Smart Booking ordinamento deterministico delle fasce ammissibili per occupazione, con criteri di parità documentati; il visitatore conserva la scelta.
- Allineare DTO, controller, esempi e codici HTTP al contratto OpenAPI. Gli ID `API-xxx` vanno esposti anche in Swagger.

## Sicurezza e persistenza

- Password hash Argon2id; mai credenziali o chiavi nel codice o nel repository.
- Impostazioni locali tramite `.env`, da escludere da Git; inserire solo `.env.example` senza segreti.
- I token nella UI non vanno esposti tramite localStorage; access JWT in memoria, refresh via cookie HttpOnly; proteggere gli endpoint che usano il cookie dai CSRF.
- Logout e revoca delle sessioni interrompono il rinnovo; l'access JWT già emesso può restare valido fino alla propria scadenza.
- **Verificare prima di implementare la rilevazione di riutilizzo del refresh token**: lo schema di riferimento conserva soltanto l'hash corrente. Per ricondurre un token già ruotato alla sua sessione servirà una storia dei token o un meccanismo equivalente. Esplicitare l'eventuale evoluzione dello schema e aggiornare diagrammi/migration.
- Le migrazioni Prisma sono l'unica fonte applicata sul DB. `schema.reference.sql` è un modello logico e non va eseguito parallelamente alle migration.

## Metodo di lavoro

1. Lavorare per incrementi autonomi come nel piano `docs/implementation/IMPLEMENTATION_PLAN.md`, iniziando dal bootstrap.
2. Prima di ogni fase indicare i file e i contratti interessati; non modificare l'analisi funzionale per adattarla al codice.
3. Implementare insieme codice, test e documentazione essenziale; mantenere i casi di accettazione `TA-xx` tracciabili.
4. Eseguire i comandi di build, lint, test e verifica contratti disponibili; segnalare test non eseguibili invece di dichiararli superati.
5. Non fare commit di `.env`, password, token o DB di sviluppo. Evitare dipendenze inutili e componenti non richiesti.
6. Ogni modifica al contratto API richiede modifica motivata di OpenAPI, implementazione e test di conformità.

## Definizione di completamento del prototipo

I flussi dei nove use case, i 26 requisiti funzionali e i 19 test di accettazione devono essere verificabili. È necessaria un'installazione riproducibile con Docker Compose, migration/seed, documentazione Swagger live e README con comandi di avvio e test. Nessun risultato va dichiarato completato senza esecuzione dei controlli pertinenti.

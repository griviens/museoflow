# MuseoFlow

Il presente documento definisce le direttive tecniche, metodologiche e qualitative adottate durante lo **sviluppo assistito da agenti di coding** del prototipo MuseoFlow.

## Documentazione di riferimento

- **Analisi funzionale**: `docs/specs/MuseoFlow_Analisi_Funzionale_v1.7.docx` (`Analisi_Funzionale_v1.7.md` come supporto testuale).
- **Progettazione tecnica**: `docs/specs/MuseoFlow_Progettazione_Tecnica_v2.0.docx` (`Progettazione_Tecnica_v2.0.md` come supporto testuale).
- **Contratto REST vincolante**: `docs/api/openapi.yaml` (OpenAPI 3.0.3; API version 1.5.2), con ID delle operazioni stabili.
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

1. Lavorare per incrementi autonomi come nel piano `docs/implementation/IMPLEMENTATION_PLAN.md`, senza ripetere gli incrementi già completati.
2. Prima di ogni fase indicare i file e i contratti interessati; non modificare l'analisi funzionale per adattarla al codice.
3. Implementare insieme codice, test e documentazione essenziale; mantenere i casi di accettazione `TA-xx` tracciabili.
4. Eseguire i comandi di build, lint, test, verifica contratti e, per i flussi frontend implementati, verifiche browser; segnalare test non eseguibili invece di dichiararli superati.
5. Non fare commit di `.env`, password, token o DB di sviluppo. Evitare dipendenze inutili e componenti non richiesti.
6. Ogni modifica al contratto API richiede modifica motivata di OpenAPI, implementazione e test di conformità.

## Verifiche browser ed evidenze visive

### Strumenti e modalità di verifica

- Per le verifiche interattive dell'interfaccia usare **preferibilmente il browser integrato nell'app Codex**, quando è disponibile e accessibile alla sessione di lavoro. **Non richiedere l'estensione Chrome**.
- Prima delle verifiche avviare l'applicazione con Docker Compose e accertare la disponibilità di frontend, backend e database. Accedere all'applicazione tramite l'URL locale effettivamente configurato.
- Verificare nel browser i percorsi utente già implementati, confrontandoli con i casi d'uso `UC-xx`, i requisiti `RF-xx` e i test di accettazione `TA-xx` pertinenti all'incremento.
- Controllare navigazione, moduli, validazione, messaggi di errore, autenticazione, autorizzazioni e corretto aggiornamento delle informazioni mostrate. Verificare i layout alle principali dimensioni desktop e mobile quando pertinente.
- Esaminare errori JavaScript e richieste di rete fallite quando gli strumenti di ispezione del browser lo consentono.
- Utilizzare **Playwright** per automatizzare i flussi end-to-end riproducibili e acquisire screenshot. Preferire test deterministici, con dati sintetici e condizioni iniziali controllate.
- Se il browser integrato non è accessibile agli strumenti di Codex, usare Playwright come alternativa e descrivere la limitazione nel riepilogo. Non dichiarare effettuata una verifica nel browser integrato se non è stata realmente eseguita.

### Acquisizione e organizzazione degli screenshot

- Acquisire screenshot **durante gli incrementi** per i percorsi completati; nell'incremento finale consolidare le evidenze e integrare quelle mancanti.
- Salvare le immagini in `docs/evidence/screenshots/`, con nomi descrittivi e riferimento al caso d'uso, ad esempio `UC-08_login_success.png`, `UC-02_booking_confirmation.png`, `UC-05_checkin_valid.png`.
- Acquisire schermate rappresentative di passaggi e risultati significativi; includere condizioni di errore solo quando utili a dimostrare un requisito o un test. Evitare immagini duplicate o prive di valore documentale.
- Registrare le evidenze in `docs/evidence/evidence-index.md`, riportando per ciascuna: file, caso d'uso `UC-xx`, requisito `RF-xx`, test `TA-xx`, scenario verificato, esito, modalità di acquisizione e data dell'esecuzione.
- Usare esclusivamente dati di prova sintetici. Non includere screenshot con password, token, cookie, segreti, dati personali reali o informazioni sensibili.
- Non versionare tracce di test, file di sessione del browser, `storageState`, cookie o altri artefatti contenenti credenziali; aggiornare `.gitignore` ove necessario.
- Conservare nel repository solo le evidenze selezionate e utili al Project Work; mantenere gli output temporanei e i report voluminosi fuori dal versionamento.

### Reporting delle verifiche

- Al termine di ogni incremento indicare quali flussi browser sono stati verificati, con quale strumento e con quale risultato.
- Elencare gli screenshot effettivamente acquisiti e il percorso dei file; associare ogni evidenza ai relativi `UC-xx` e `TA-xx`.
- Segnalare problemi riscontrati, verifiche rimandate e limitazioni dell'ambiente.
- Non dichiarare superato un test, completato un percorso o acquisito uno screenshot senza averne verificato l'esito effettivo.

## Definizione di completamento del prototipo

I flussi dei nove use case, i 27 requisiti funzionali e i 20 test di accettazione devono essere verificabili. È necessaria un'installazione riproducibile con Docker Compose, migration/seed, documentazione Swagger live e README con comandi di avvio e test. Devono inoltre essere disponibili evidenze browser e screenshot rappresentativi dei flussi implementati, correlati ai casi d'uso e ai test di accettazione. Nessun risultato va dichiarato completato senza esecuzione dei controlli pertinenti.

# AUDIT_02 – Allineamento dell'implementazione alle specifiche MuseoFlow

## Obiettivo

Leggi `../../../AGENTS.md` e il rapporto di audit disponibile in `docs/evidence/implementation-alignment-audit.md` (se il percorso è diverso, individuane il file effettivo nel repository). Esegui le correzioni necessarie per allineare l'implementazione di MuseoFlow alle specifiche approvate, aggiornando coerentemente codice, modello dati, test, OpenAPI, Swagger e documentazione operativa.

Questa attività **non è un nuovo audit soltanto descrittivo**: applica le correzioni, esegui le verifiche e produci un rapporto finale basato su evidenze effettive.

## Fonti e criteri di coerenza

1. `../../../AGENTS.md` e convenzioni di progetto.
2. Analisi Funzionale **v1.7**, Word e Markdown in `docs/specs/`.
3. Progettazione Tecnica **v2.0**, Word e Markdown in `docs/specs/`, con diagrammi collegati.
4. `docs/api/openapi.yaml` e `docs/api/openapi.json`, contratto **OpenAPI 3.0.3 / API 1.5.1**; `api_catalog.json` e `api_index.csv` sono indici derivati.
5. `docs/database/schema.reference.sql`, diagrammi, matrice `docs/traceability.csv`, piano in `docs/implementation/IMPLEMENTATION_PLAN.md`.
6. Rapporto di audit: riscontri, evidenze, gravità, lacune e incrementi cui appartengono.

Le specifiche funzionali stabiliscono il comportamento atteso; la progettazione tecnica stabilisce le scelte architetturali; OpenAPI stabilisce i contratti HTTP approvati. Se le fonti differiscono, **non adattare le specifiche al codice esistente**: identifica la contraddizione, adotta una soluzione coerente con i requisiti approvati quando non ambigua e aggiorna tutti gli artefatti interessati. Segnala esplicitamente le contraddizioni che richiedono una decisione, senza inventare requisiti. Non rinumerare gli identificativi `UC`, `RF`, `TA` e `API-xxx`.

## Fase 1 – Ricognizione e piano

- Verifica stato Git e incrementi realmente completati; non perdere modifiche locali e non sovrascrivere codice valido senza analizzarlo.
- Rileggi ogni finding dell'audit e controlla se sia ancora valido sul codice attuale.
- Crea una checklist con: finding, UC/RF/TA/API correlati, file coinvolti, intervento previsto, priorità e criterio di verifica.
- Distingui **difformità su funzionalità implementate**, **regressioni** e **funzionalità appartenenti a incrementi futuri**. Correggi le prime due; non anticipare interi incrementi futuri solo per chiudere formalmente l'audit. Riporta le ultime come `PENDING/PLANNED`, non come errori risolti.
- Esegui le correzioni per gruppi coerenti, limitando modifiche e dipendenze non necessarie.

## Fase 2 – Allineamento funzionale e di sicurezza

Per i moduli già implementati, verifica e correggi dove necessario:

- Consultazione pubblica del catalogo; navigazione e menu visibili solo in base al ruolo autenticato. Landing post-login e navigazione coerenti con il profilo. Rimuovi dalla home i link a stato del servizio e documentazione API, mantenendoli nel README. Non esporre in UI la dicitura tecnica “Smart Booking”.
- Visite con periodo di disponibilità; fasce specifiche per visita, coerenti con durata e intervallo temporale; dataset/seed di fasce per ciascuna visita. Backoffice ADMIN: modifica, archiviazione e gestione fasce.
- Flusso VISITOR: scelta della visita, numero partecipanti, visualizzazione delle fasce ammissibili e suggerite, possibilità di scegliere liberamente tra le fasce disponibili; storico prenotazioni e recupero dei propri QR.
- OPERATOR: check-in da QR e ricerca manuale; lettura delle visite e delle relative fasce con capienza, posti impegnati, residuo e occupazione prevista. **Nessuna modifica o archiviazione delle visite o delle fasce**. Conserva i controlli di autorizzazione lato backend, non solo nella UI.
- Dashboard: KPI e grafici significativi (ripartizioni e andamento per giorno, visita e fascia), derivati da aggregazioni verificabili; non inserire dati fittizi presentati come reali.
- Autenticazione: access JWT 15 minuti, refresh token opaco rotante in cookie HttpOnly, hash persistito e revoca; controlli RBAC, proprietà delle risorse e protezioni dei flussi basati su cookie.
- Prenotazione e check-in: capienza e concorrenza protette da transazioni PostgreSQL, FSM e vincoli di business; prevenzione dei check-in doppi; QR senza dati personali o credenziali applicative.

Non introdurre funzionalità extra rispetto alle specifiche.

## Fase 3 – Allineamento tecnico e contrattuale

- Allinea Prisma schema e migration versionate allo schema logico approvato. Non eseguire in parallelo `schema.reference.sql` sul database applicativo; preserva dati esistenti, quando presenti, e definisci migrazioni sicure.
- Controlla endpoint, metodi, parametri, DTO, validazioni, serializzazione, esempi, errori HTTP, ID delle operazioni e security scheme. Non rompere le firme delle 25 operazioni senza motivazione approvata.
- Mantieni **`docs/api/openapi.yaml` come specifica versionata di riferimento** e genera/aggiorna `docs/api/openapi.json`, `docs/api/api_catalog.json` e `docs/api/api_index.csv` in modo coerente; conserva identificativi e riferimenti storici previsti.
- Allinea gli endpoint NestJS e le annotazioni `@nestjs/swagger` alla specifica. Verifica che la Swagger UI locale sia accessibile su `/api/v1/docs` e il documento live su `/api/v1/docs/openapi.json` secondo la configurazione del progetto.
- Confronta automaticamente il documento OpenAPI live con quello versionato, almeno per operazioni, `operationId`, metodi/path, schemi principali, status code e security. Risolvi le discrepanze; differenze puramente di ordinamento non sono problemi. Se per un intervento serve cambiare il contratto approvato, documenta chiaramente causa ed effetto e aggiorna tutte le sue rappresentazioni.
- Conserva architettura Next.js/React, NestJS modulare, PostgreSQL/Prisma, Docker Compose e portabilità cloud-agnostic.

## Fase 4 – Verifica ed evidenze

- Esegui realmente i controlli disponibili: typecheck, lint, test unitari/integrati, migration e seed, build e avvio Docker Compose, healthcheck, test API e controlli di conformità OpenAPI/Swagger.
- Usa il browser integrato di Codex, se disponibile, per i percorsi interattivi; altrimenti Playwright. Acquisisci screenshot significativi in `docs/evidence/screenshots/`, con dati sintetici e senza esporre segreti. Aggiorna `docs/evidence/evidence-index.md` con UC, RF, TA, scenario ed esito.
- Per ogni caso di test pertinente, evidenzia `PASS`, `FAIL`, `BLOCKED` o `NOT_RUN`, con comando, evidenza e motivazione; non confondere verifiche statiche del contratto con test dell'applicazione avviata.
- Non sopprimere test o controlli per ottenere un esito positivo. Correggi le regressioni prodotte dalle modifiche.

## Output finale obbligatorio

Aggiorna `docs/evidence/implementation-alignment-audit.md` oppure crea `docs/evidence/implementation-alignment-remediation.md`, senza perdere il rapporto originale. Il documento finale deve contenere:

1. Baseline documentale e stato Git esaminato.
2. Tabella **finding → intervento → file modificati → UC/RF/TA/API → stato → evidenza**.
3. Elenco dei contratti OpenAPI/Swagger e delle migration aggiornati, con motivazione delle modifiche.
4. Comandi eseguiti ed esiti effettivi di build, test, Docker e browser.
5. Differenze residue, blocchi e funzionalità pianificate per incrementi successivi.
6. Istruzioni minime per riprodurre le verifiche.

Nel riepilogo della risposta indica sinteticamente ciò che hai corretto, ciò che resta da fare e quali test sono stati effettivamente eseguiti. **Non dichiarare conformità totale se rimangono finding aperti o test non eseguiti. Non creare commit Git automaticamente**, salvo indicazione esplicita.

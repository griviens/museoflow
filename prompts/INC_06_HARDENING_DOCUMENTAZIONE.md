# INC-06 — Consolidamento, collaudo e documentazione finale

**Obiettivo.** Chiudere il prototipo e raccogliere evidenze verificabili per il Project Work, senza ampliare il perimetro funzionale approvato.

## Revisione complessiva

- Riesamina i **9 use case (UC-01–UC-09)**, i **26 requisiti funzionali**, le regole di business e i **19 test di accettazione TA-01–TA-19** di `docs/specs/Analisi_Funzionale_v1.7.md`.
- Confronta API effettive e `docs/api/openapi.yaml`: path, method, operationId/`API-xxx`, parametri, DTO, autenticazione, response, status code, errori. Verifica che il catalogo includa le **25 operazioni attive** e non reintroduca **API-005/006**, ritirate.
- Verifica Swagger live in sviluppo su `/api/v1/docs` e il documento JSON su `/api/v1/docs/openapi.json`, raggiungibili secondo la configurazione Docker; la specifica generata va confrontata con quella versionata.
- Esegui test sicurezza per JWT, refresh rotation/replay, RBAC, ownership, CSRF delle API con cookie; nessun segreto o PII nei QR/log.
- Verifica concorrenza sulle prenotazioni e sul check-in, integrità dei dati e idempotenza delle procedure di bootstrap.

## Collaudo end-to-end

- Percorso ADMIN: crea visita/fascia, pubblica, modifica con vincoli, consulta dashboard.
- Percorso VISITOR: registra account, login, consulta catalogo, riceve suggerimento, prenota, consulta e recupera QR, storico, annulla quando consentito.
- Percorso OPERATOR: ricerca prenotazione, convalida QR, check-in QR/manuale, rifiuto di QR alterato, scaduto, annullato o già usato.
- Requisiti non funzionali: avvio Docker pulito, migrazioni e seed, healthcheck, portabilità, errori user-friendly, responsive, logging senza segreti.

## Documentazione e prove

- Predisponi una matrice di esecuzione **TA-01–TA-19** con ID, attore, requisito e use case, prerequisiti, dati/azioni, atteso, osservato, esito ed evidenza. Utilizza dati di prova e risultati **effettivamente misurati**, senza inventare esiti.
- Completa test unitari, integrazione e Playwright E2E; raccogli screenshot rappresentativi (visitatorе, operatore e amministratore) dopo avvio effettivo.
- Aggiorna `README.md` con prerequisiti, setup, variabili di configurazione senza segreti, avvio Docker, migration, seed, credenziali demo da ambiente, comandi test e indirizzi frontend, Swagger e healthcheck.
- Documenta decisioni tecniche e scostamenti rispetto ai contratti, indicando cosa è stato risolto e cosa rimane aperto. Non riscrivere analisi funzionale e tecnica solo per adeguarle al codice.
- Crea un riepilogo di consegna con struttura repo, risultati test, versioni, comandi riproducibili e limiti residui, utile per redigere l'elaborato UniPegaso.

## Accettazione finale

- Da un checkout pulito, un utente può seguire README e avviare i tre servizi, database compreso, senza piattaforme cloud proprietarie.
- Tutti i flussi previsti sono usabili da frontend e/o API, documentati in Swagger, e i test necessari sono eseguiti o registrati esplicitamente come non superati con motivazione.
- Ogni test TA-xx ha stato verificabile; non apporre il marchio 'completato' a controlli senza evidenze.
- Non introdurre nuove funzionalità per compensare problemi di qualità o incompletezze.

## Regole comuni di esecuzione

1. Leggi `AGENTS.md`, `docs/implementation/IMPLEMENTATION_PLAN.md`, `docs/specs/Analisi_Funzionale_v1.7.md`, `docs/specs/Progettazione_Tecnica_v2.0.md`, `docs/api/openapi.yaml` e i riferimenti pertinenti in `docs/diagrams/` e `docs/traceability.csv`. In caso di discordanza consulta i DOCX approvati in `docs/specs/`; non cambiare arbitrariamente i requisiti.
2. Ispeziona **prima** il repository e il lavoro già realizzato. Procedi in modo incrementale; non rigenerare né sovrascrivere codice funzionante o modifiche locali. Non eseguire incrementi già completati, se non per correggere problemi verificati.
3. Mantieni frontend Next.js/React, backend NestJS organizzato per moduli, PostgreSQL/Prisma e Docker Compose (`frontend`, `backend`, `db`), con unico origin HTTP per il browser e portabilità cloud-agnostic.
4. Rispetta gli identificativi `UC`, `RF`, `RB`, `TA` e `API`; il contratto `docs/api/openapi.yaml` prevale per route, payload, response, errori, sicurezza e `operationId`. Evita endpoint o funzionalità extra non giustificati.
5. Completa insieme logica, UI pertinente, migrazioni quando necessarie, DTO/Swagger, test automatici e documentazione essenziale. Non inserire segreti nel repository e non usare `localStorage` per i token.
6. Se emergono decisioni tecniche non definite o conflitti fra specifiche, scegli la soluzione più semplice compatibile con i requisiti, segnala la decisione e aggiornane i riferimenti tecnici. **Non** adattare l'analisi funzionale a un'implementazione incompleta.
7. Concludi riportando: file modificati; API e casi d'uso coperti; migration e comandi di avvio; test eseguiti con esiti verificabili; limiti o scostamenti. Non dichiarare superato un test che non hai eseguito.

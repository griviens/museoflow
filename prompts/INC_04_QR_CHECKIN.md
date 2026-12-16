# INC-04 — Titoli QR, verifica e check-in

**Obiettivo.** Consentire al visitatore di mostrare un QR valido per la propria prenotazione e al personale del museo di convalidare l'ingresso dell'intero gruppo una sola volta.

## API e flussi

- **API-025** `GET /api/v1/me/bookings/{id}/qr` — recupero del QR della prenotazione propria (`VISITOR`).
- **API-017** `GET /api/v1/admin/bookings` — ricerca e riepilogo prenotazioni per personale autenticato (`OPERATOR`, `ADMIN`).
- **API-018** `POST /api/v1/admin/bookings/{id}/cancel` — annullamento operativo consentito (`OPERATOR`, `ADMIN`).
- **API-019** `POST /api/v1/admin/qr/resolve` — convalida server-side QR (`OPERATOR`, `ADMIN`).
- **API-020** `POST /api/v1/admin/check-ins` — registrazione dell'ingresso tramite QR o verifica manuale (`OPERATOR`, `ADMIN`).

Implementa vista QR nell'area personale e schermata operatore con acquisizione camera da browser e alternativa di ricerca manuale, senza dipendenze da lettori hardware specializzati.

## Regole di sicurezza e consistenza

- QR **non** contiene PII, password o access JWT; usa token/riferimento autenticato tramite HMAC-SHA256 e verifica lato backend. Specifica formato, firma e identificazione coerenti con il documento tecnico e l'OpenAPI. Non utilizzare il QR per autorizzare accessi alle API.
- Solo il proprietario VISITOR può recuperare il titolo attivo; QR non riutilizzabile per prenotazioni cancellate o già registrate. La disponibilità del QR non costituisce da sola conferma del check-in.
- **RB-07, RB-10–13, RB-18**: consentire check-in soltanto su prenotazione `CONFIRMED`, da 30 minuti prima di `startsAt` fino a `endsAt` incluso; convalida QR e ricerca manuale seguono le stesse condizioni.
- La risoluzione QR visualizza i dati necessari all'operatore, ma il backend **rivalida** al momento della conferma. Inserimento `check_ins` e aggiornamento prenotazione a `CHECKED_IN` avvengono in una transazione unica; vincolo `UNIQUE` su `check_ins.booking_id` impedisce doppio ingresso anche per richieste concorrenti.
- Registra l'operatore, la modalità (`QR`/`MANUAL`) e l'evento `CHECK_IN_CONFIRMED` in `booking_events`. Rispetta privacy, RBAC ed errori previsti dall'OpenAPI.

## Test e accettazione

- **UC-05, UC-07**, con completamento del flusso **UC-02**; **RF-14–16, RF-20–22, RF-26**; **TA-10–14, TA-19**; completa anche la verifica QR di **TA-05**.
- Testa QR valido/alterato, prenotazione altrui, annullata o già usata, finestra temporale prima/durante/dopo, ricerca manuale, annullamento operativo, doppio check-in sequenziale e concorrente.
- Verifica via UI il flusso da account VISITOR a scansione e conferma con OPERATOR, incluse risposta e aggiornamento stato; aggiorna Swagger, migration, test e documentazione.

## Perimetro

Nessun ingresso parziale del gruppo, hardware esterno o pagamenti. Non spostare logiche di sicurezza nel solo frontend.

## Regole comuni di esecuzione

1. Leggi `AGENTS.md`, `docs/implementation/IMPLEMENTATION_PLAN.md`, `docs/specs/Analisi_Funzionale_v1.5.md`, `docs/specs/Progettazione_Tecnica_v1.8.md`, `docs/api/openapi.yaml` e i riferimenti pertinenti in `docs/diagrams/` e `docs/traceability.csv`. In caso di discordanza consulta i DOCX approvati in `docs/specs/`; non cambiare arbitrariamente i requisiti.
2. Ispeziona **prima** il repository e il lavoro già realizzato. Procedi in modo incrementale; non rigenerare né sovrascrivere codice funzionante o modifiche locali. Non eseguire incrementi già completati, se non per correggere problemi verificati.
3. Mantieni frontend Next.js/React, backend NestJS organizzato per moduli, PostgreSQL/Prisma e Docker Compose (`frontend`, `backend`, `db`), con unico origin HTTP per il browser e portabilità cloud-agnostic.
4. Rispetta gli identificativi `UC`, `RF`, `RB`, `TA` e `API`; il contratto `docs/api/openapi.yaml` prevale per route, payload, response, errori, sicurezza e `operationId`. Evita endpoint o funzionalità extra non giustificati.
5. Completa insieme logica, UI pertinente, migrazioni quando necessarie, DTO/Swagger, test automatici e documentazione essenziale. Non inserire segreti nel repository e non usare `localStorage` per i token.
6. Se emergono decisioni tecniche non definite o conflitti fra specifiche, scegli la soluzione più semplice compatibile con i requisiti, segnala la decisione e aggiornane i riferimenti tecnici. **Non** adattare l'analisi funzionale a un'implementazione incompleta.
7. Concludi riportando: file modificati; API e casi d'uso coperti; migration e comandi di avvio; test eseguiti con esiti verificabili; limiti o scostamenti. Non dichiarare superato un test che non hai eseguito.

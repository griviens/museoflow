# INC-03 — Prenotazioni, annullamento e storico personale

**Obiettivo.** Consentire al visitatore autenticato di confermare posti, visualizzare tutte le proprie prenotazioni e annullare quelle ammissibili, senza overbooking.

## Funzioni e API

Realizza il modulo `Bookings` e le pagine Next.js dell'area personale:

- **API-004** `POST /api/v1/me/bookings` — creazione prenotazione per l'utente nel JWT (`VISITOR`).
- **API-023** `GET /api/v1/me/bookings` — elenco paginato/storico con filtri previsti (`VISITOR`).
- **API-024** `GET /api/v1/me/bookings/{id}` — dettaglio di prenotazione propria (`VISITOR`).
- **API-026** `POST /api/v1/me/bookings/{id}/cancel` — annullamento personale (`VISITOR`).

Il sistema genera riferimento univoco e prenotazione `CONFIRMED`, associandola **esclusivamente** all'identità autenticata. I servizi personali non accettano il proprietario fornito dal client. Non includere ancora la rappresentazione QR: **API-025** e check-in sono nell'INC-04.

## Persistenza e regole

- Crea/aggiorna `bookings` e `booking_events` secondo schema e **FSM-01** (`CONFIRMED`, `CANCELLED`, `CHECKED_IN`); eventi `BOOKING_CREATED` e `BOOKING_CANCELLED` registrati coerentemente. Lo stato `CHECKED_IN` sarà attivato dall'INC-04.
- **RB-01–06, RB-14–17**: verifica visita pubblicata, fascia futura aperta, partecipanti positivi, disponibilità e regole temporali di annullamento. I partecipanti delle prenotazioni `CONFIRMED`/`CHECKED_IN` occupano posti; `CANCELLED` li libera.
- Garantire **consistenza con accessi concorrenti**: transazione PostgreSQL, lock `SELECT ... FOR UPDATE` sulla riga della fascia, ricalcolo dei posti impegnati nella transazione, commit atomico o rollback. Anche il cambio di capienza amministrativo deve seguire un protocollo compatibile.
- Verifica la proprietà di ogni risorsa su backend; per l'utente non proprietario usa i codici di accesso/risorsa previsti dal contratto, senza rivelare dati altrui.
- Non cancellare fisicamente le prenotazioni: mantenere storico futuro, passato e annullato.

## Test e accettazione

- **UC-02, UC-03, UC-09**; **RF-06–09, RF-19, RF-25–26**; **TA-06–09**. Copri **TA-05** per creazione, ownership e riferimento, ma segnala **QR ancora da completare nell'INC-04**.
- Esegui test paralleli sull'ultimo posto disponibile, transazioni fallite, annullamento consentito/vietato, storico filtrato, accesso incrociato fra due VISITOR, refresh delle disponibilità e codici HTTP/response OpenAPI.
- Verifica la UI end-to-end con due account e il comportamento durante sessione scaduta; testa anche l'invariante della capienza dopo annullamento e nuove prenotazioni.

## Perimetro

Nessuna API per check-in, verifica QR, dashboard, ranking Smart Booking. Non dichiarare TA-05 completo prima dell'INC-04. Non modificare la FSM o aggiungere stati senza motivazione documentata.

## Regole comuni di esecuzione

1. Leggi `AGENTS.md`, `docs/implementation/IMPLEMENTATION_PLAN.md`, `docs/specs/Analisi_Funzionale_v1.7.md`, `docs/specs/Progettazione_Tecnica_v2.0.md`, `docs/api/openapi.yaml` e i riferimenti pertinenti in `docs/diagrams/` e `docs/traceability.csv`. In caso di discordanza consulta i DOCX approvati in `docs/specs/`; non cambiare arbitrariamente i requisiti.
2. Ispeziona **prima** il repository e il lavoro già realizzato. Procedi in modo incrementale; non rigenerare né sovrascrivere codice funzionante o modifiche locali. Non eseguire incrementi già completati, se non per correggere problemi verificati.
3. Mantieni frontend Next.js/React, backend NestJS organizzato per moduli, PostgreSQL/Prisma e Docker Compose (`frontend`, `backend`, `db`), con unico origin HTTP per il browser e portabilità cloud-agnostic.
4. Rispetta gli identificativi `UC`, `RF`, `RB`, `TA` e `API`; il contratto `docs/api/openapi.yaml` prevale per route, payload, response, errori, sicurezza e `operationId`. Evita endpoint o funzionalità extra non giustificati.
5. Completa insieme logica, UI pertinente, migrazioni quando necessarie, DTO/Swagger, test automatici e documentazione essenziale. Non inserire segreti nel repository e non usare `localStorage` per i token.
6. Se emergono decisioni tecniche non definite o conflitti fra specifiche, scegli la soluzione più semplice compatibile con i requisiti, segnala la decisione e aggiornane i riferimenti tecnici. **Non** adattare l'analisi funzionale a un'implementazione incompleta.
7. Concludi riportando: file modificati; API e casi d'uso coperti; migration e comandi di avvio; test eseguiti con esiti verificabili; limiti o scostamenti. Non dichiarare superato un test che non hai eseguito.

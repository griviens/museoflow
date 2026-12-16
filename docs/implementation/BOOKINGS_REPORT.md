# Incremento 3 — Prenotazioni e area personale

## Perimetro consegnato

Implementate API-004, API-023, API-024 e API-026 con gli `operationId` della baseline OpenAPI. Il proprietario è sempre `sub` del JWT: nessun DTO accetta `visitorUserId`. Le guard consentono solo `VISITOR`; dettaglio e annullamento filtrano per id prenotazione e proprietario, rispondendo 404 per prenotazioni altrui per non rivelarne l’esistenza. La UI aggiunge la prenotazione dalla pagina della visita e l’area `/account/bookings` con filtri, pagine, dettaglio, messaggi di stato e annullamento confermato.

## Transazioni, eventi e regole

- API-004 acquisisce `SELECT ... FOR UPDATE` sulla riga `visit_slots`, rilegge slot e visita, convalida `OPEN`, `PUBLISHED`, futuro e residuo, poi inserisce prenotazione `CONFIRMED` e `BOOKING_CREATED` nella stessa transazione.
- API-026 filtra prima per proprietario, acquisisce lo stesso lock dello slot e ricontrolla prenotazione, stato `CONFIRMED` e `startsAt` futuro; aggiorna `CANCELLED`/`cancelledAt` e registra `BOOKING_CANCELLED` nello stesso commit. Un annullamento non rimuove la riga, quindi lo storico resta conservato.
- `CONFIRMED` e `CHECKED_IN` occupano posti; `CANCELLED` no. API-023 supporta scope `all`, `upcoming`, `history`, `cancelled`, paginazione `page` e `pageSize` (massimo 100), ordinamento cronologico deterministico e risultati limitati al VISITOR corrente.
- Il protocollo lock è compatibile con API-016: entrambe le operazioni acquisiscono il lock `visit_slots` prima di controllare/variare la capienza. Un accesso con posto esaurito risponde 409; API-003 riflette il residuo aggiornato dopo commit o annullamento.
- Il riferimento è `MF-YY-` più 16 cifre esadecimali casuali; l’indice UNIQUE in PostgreSQL tutela l’univocità. `qrAvailable` rispetta lo schema BookingDetail (vero solo su `CONFIRMED`), ma nessun payload QR è restituito e API-025 resta all’INC-04.

## Persistenza e OpenAPI

Nessuna nuova migration: `bookings` e `booking_events`, i vincoli di stato, la colonna `cancelled_at`, la chiave unica reference code e gli indici proprietario/fascia sono già inclusi nella migration Bootstrap. Nessun campo o stato FSM nuovo è stato introdotto. Swagger espone i contratti e le risposte delle quattro API secondo `docs/api/openapi.yaml`.

## Verifiche

- Jest completo: 23/23 test superati; include creazione/riferimento/ownership, input non valido, rifiuto slot non prenotabile, rollback su errore evento, accesso incrociato, annullamento e posti liberati, scope/paginazione, catalogo e guard.
- `npm run lint`, `npm run build`, `npm run verify:contracts` e `git diff --check` superati; Compose avviato con `--wait`; le route `/auth`, `/visits` e `/account/bookings` hanno risposto HTTP 200.
- `scripts/smoke_bookings.py` eseguito su PostgreSQL via proxy Next: due VISITOR hanno conteso l’ultimo posto, una conferma e una risposta 409; ownership, API-023/024/026, disponibilità aggiornata dopo annullamento verificate.

## Limiti

API-025, payload e rendering QR, check-in e ranking Smart Booking non sono implementati. API-004 comunica `qrAvailable` in base allo stato prenotazione ma non restituisce la rappresentazione QR; TA-05 non è dichiarato completo fino all’INC-04. La UI rinnova l’access token tramite il client auth in memoria; il refresh continua a passare dal cookie HttpOnly sul proxy same-origin.

La verifica interattiva tramite browser non è stata eseguibile in questa sessione: l’host browser CUA ha risposto `The browser access host is unavailable`. La build Next e le tre route sono state verificate via HTTP e i flussi API reali tramite smoke test; non si dichiara quindi un test manuale E2E nel browser.

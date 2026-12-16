# Incremento 4 — QR e check-in

## Decisioni tecniche

- Il payload segue il formato già esemplificato da OpenAPI: `MF1.<booking UUID>.<HMAC-SHA256 base64url>`. La firma copre la stringa `MF1.<UUID>` e si verifica con confronto a tempo costante. Il payload non include dati personali né credenziali API.
- `QR_HMAC_SECRET` consente di configurare una chiave dedicata di almeno 32 caratteri. Se non è impostata, il backend deriva una chiave HMAC con etichetta specifica dalla radice `JWT_ACCESS_SECRET`; la chiave derivata è distinta da quella usata per firmare JWT. L’opzione è esposta in `.env.example` e Compose.
- Lo schema già implementato contiene `check_ins.booking_id UNIQUE`, `booking_events` e gli stati richiesti. Non serve una nuova migration. Il check-in blocca prima la fascia e poi la prenotazione, rilegge lo stato e scrive record, stato ed evento nella stessa transazione; il vincolo univoco resta protezione ulteriore contro richieste concorrenti.
- Le ricerche per data usano il calendario del museo (`Europe/Rome`), in coerenza con il catalogo.

## Implementazione

Attivate le API-017–020 e API-025 secondo i path e gli operationId OpenAPI. Il check-in è accessibile a `OPERATOR` e `ADMIN`; QR personale solo al proprietario VISITOR. La UI personale mostra e stampa il QR; la console operatore supporta acquisizione via `BarcodeDetector` del browser, inserimento payload, ricerca manuale tramite riferimento e annullamento operativo.

## Verifica

Nessuna migration aggiuntiva è necessaria; `docker compose` e `prisma migrate deploy` confermano che le due migration già presenti sono applicate. Il seed idempotente è stato eseguito nel container backend.

- `npm run lint`: superato (ESLint e typecheck dei due workspace).
- `npm run build --workspace @museoflow/backend` e build frontend: superati.
- `npm run verify:contracts`: superato (25 operationId univoci e baseline completa).
- `npm run test --workspace @museoflow/backend -- --runInBand`: 26 test superati in 5 suite.
- `python3 scripts/smoke_checkin.py`: superato contro Compose; copre ownership/ruoli, firma alterata, risoluzione QR, modalità QR e manuale, doppio check-in sequenziale e concorrente, cancellazione e QR di prenotazione annullata.
- `npm run test:ui:inc04`: superato con Chrome headless; catturati gli screenshot elencati in `docs/evidence/evidence-index.md`. Il browser integrato Codex non era disponibile.
- Migration Prisma: `No pending migrations to apply`; seed Identity completato.

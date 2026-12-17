# MuseoFlow — Prototipo incrementi 0–6

Bootstrap Next.js/React, NestJS, PostgreSQL 17 e Prisma, con autenticazione e
profili applicativi, catalogo pubblico, backoffice, prenotazioni personali,
check-in tramite QR o verifica manuale, ranking Smart Booking e dashboard
amministrativa. Gli account pubblici sono sempre `VISITOR`.

## Configurazione e avvio

Prerequisiti: Docker Engine/Desktop attivo con Compose v2+, Node.js 22 LTS, npm e
Python 3 per i controlli locali.

```bash
cp .env.example .env
```

Impostare nel file `.env` una password PostgreSQL e una chiave JWT casuale di
almeno 32 caratteri, generate ad esempio con `openssl rand -hex 32`. Configurare
anche le credenziali iniziali `ADMIN_*` e `OPERATOR_*` (email, nome visualizzato e
password di almeno 12 caratteri). Il file `.env` è ignorato da Git. Nessun segreto
è fornito o predefinito. In locale usare `COOKIE_SECURE=false`; dietro HTTPS
impostare `COOKIE_SECURE=true` oppure inoltrare `X-Forwarded-Proto: https`.
`APP_ORIGIN` deve essere l’origine pubblica esatta, ad esempio
`https://museo.example.it`. In sviluppo il valore predefinito è
`http://localhost:3000`.

```bash
docker compose up --build -d --wait
docker compose ps
python3 scripts/smoke_bootstrap.py http://localhost:3000
python3 scripts/smoke_identity.py http://localhost:3000
python3 scripts/smoke_catalog.py http://localhost:3000
python3 scripts/smoke_bookings.py http://localhost:3000
python3 scripts/smoke_checkin.py http://localhost:3000
python3 scripts/smoke_inc05.py http://localhost:3000
npm run verify:contracts
npm run verify:contracts:live
npm run test:ui:inc04
npm run test:ui:inc05
npm run test:ui:inc06
```

- Portale: <http://localhost:3000>
- Area di registrazione/accesso: <http://localhost:3000/auth>
- Catalogo pubblico: <http://localhost:3000/visits>
- Backoffice catalogo: <http://localhost:3000/admin/catalog>
- Area personale: <http://localhost:3000/account/bookings>
- Check-in operatore: <http://localhost:3000/admin/check-in>
- Dashboard affluenza: <http://localhost:3000/admin/dashboard>
- Readiness: <http://localhost:3000/api/v1/health/ready>
- Swagger UI: <http://localhost:3000/api/v1/docs/>
- OpenAPI live: <http://localhost:3000/api/v1/docs/openapi.json>

Il frontend Next.js è l’unico ingresso HTTP del browser; backend e database
restano sulla rete privata Compose. Il proxy inoltra `/api/v1` a NestJS a runtime.
L’access JWT resta nella memoria JavaScript della pagina e non viene scritto in
localStorage. Il refresh è un cookie `mf_refresh` HttpOnly, SameSite=Lax,
Path=/api/v1/auth, Secure su HTTPS. Le chiamate refresh/logout richiedono
`Origin` uguale a `APP_ORIGIN`.

## Migration e seed

Il backend attende PostgreSQL healthy, applica tutte le migration Prisma e avvia
NestJS. La migration Identity crea `refresh_token_history`: contiene gli hash
SHA-256 dei token ruotati e il riferimento alla sessione. Questo consente al
backend di riconoscere il riuso e revocare la sessione, mentre la tabella conserva
solo hash e mai token in chiaro. Gli hash storici sono eliminati insieme alla
sessione (`ON DELETE CASCADE`). La migration iniziale e le successive sono
l’unica fonte applicata sul DB; non eseguire il file SQL di riferimento e non
usare `prisma db push`.

Il seed degli account interni è idempotente e legge `ADMIN_EMAIL`,
`ADMIN_DISPLAY_NAME`, `ADMIN_PASSWORD`, `OPERATOR_EMAIL`,
`OPERATOR_DISPLAY_NAME` e `OPERATOR_PASSWORD` dal file `.env`:

```bash
docker compose run --rm backend npm run db:seed
```

Se tutte le variabili di un ruolo sono vuote, quel ruolo è saltato; se sono
configurate solo alcune o la password è più corta di 12 caratteri il seed fallisce.
La riesecuzione aggiorna account e hash password invece di creare duplicati.
La registrazione pubblica non accetta un ruolo e non crea una sessione.

```bash
docker compose run --rm backend node node_modules/prisma/build/index.js migrate deploy --schema database/schema.prisma
npm run db:generate
npm run lint
npm run build
npm test
npm run verify:contracts
npm run verify:contracts:live
```

Il backend applica le migration all’avvio. Il comando `docker compose run` sopra
usa l’entrypoint che costruisce `DATABASE_URL` dalla configurazione Compose; i
comandi Prisma eseguiti direttamente dall’host richiedono invece `DATABASE_URL`
esplicito e un database raggiungibile dall’host. Rivedere il SQL delle future migration per conservare i vincoli non esprimibili
in Prisma (CHECK, indice case-insensitive e indice parziale). Il seed non crea
utenze di esempio se non configurate.

## Test e controlli

`npm test` esegue Jest/Supertest contro NestJS con il database simulato. Copre
TA-01, TA-03, TA-04, TA-15, TA-16, TA-18, riuso token, Origin, rate limit,
TA-01–TA-18, TA-19, Swagger e guard di ruolo. La matrice di consegna distingue
test unitari/integration, smoke HTTP e flussi browser ed è in
`docs/evidence/ta-execution-matrix.md`.
`smoke_identity.py` percorre anche i flussi HTTP reali attraverso Compose e quindi
usa PostgreSQL e il proxy Next, inclusa una rotazione refresh concorrente. `verify:contracts` controlla la baseline OpenAPI
statica e la tracciabilità documentale; le API non implementate restano fuori
perimetro.
`smoke_bookings.py` crea due visitatori temporanei e verifica sul database la
contesa dell’ultimo posto: una richiesta ha 201, l’altra 409; poi prova ownership,
storico, annullamento e disponibilità aggiornata.

`smoke_checkin.py` verifica API-017–020 e API-025 contro Compose: QR firmato e
ownership, RBAC, firma alterata, risoluzione, check-in QR/manuale, doppio
check-in sequenziale e concorrente (201/409), annullamento operativo e QR
associato a una prenotazione annullata. `npm run test:ui:inc04` esegue con Chrome
headless il flusso VISITOR→QR→OPERATOR e aggiorna gli screenshot di evidenza.
`smoke_inc05.py` verifica API-003 e API-021 con dati sintetici, inclusi
preferenza oraria, cancellazioni escluse dai KPI e accesso ADMIN.
`npm run test:ui:inc05` verifica nel browser la ricerca suggerita, la libertà di
scelta della fascia e la dashboard desktop/mobile. Le evidenze sono elencate in
`docs/evidence/evidence-index.md`.

`npm run verify:contracts` valida la baseline statica e la tracciabilità.
`npm run verify:contracts:live` confronta versione YAML/JSON e Swagger live per
tutte le 25 operazioni, inclusi parametri, request/response, codici HTTP e
autenticazione. Il test richiede che Compose sia avviato.

L’incremento 2 non richiede una nuova migration: `visit_types`, `visit_slots` e
`bookings` erano già state create dalla migration Bootstrap con i campi necessari.
Le fasce terminano all’orario calcolato dalla durata visita; la query backoffice
interpreta le date nel fuso `Europe/Rome` e restituisce timestamp ISO in UTC.
L’API pubblica calcola i posti residui sommando i partecipanti `CONFIRMED` e
`CHECKED_IN`. Smart Booking ordina per occupazione prevista crescente e, a
parità, per distanza da `preferredTime` (`HH:mm`, orario locale del museo), poi
per orario di inizio e ID. Senza preferenza usa orario di inizio e ID. Il
suggerimento non riserva posti e la conferma ricontrolla la capienza in
transazione. La dashboard aggrega i dati delle fasce nel periodo richiesto,
escludendo le prenotazioni annullate.
Le verifiche degli incrementi iniziali sono descritte nei rispettivi report in
`docs/implementation/`. Per l’incremento 5, comandi ed esiti sono riportati in
`docs/implementation/SMART_BOOKING_DASHBOARD_REPORT.md`.

L’incremento 3 non richiede migration aggiuntive: `bookings` e `booking_events`
erano già nella migration Bootstrap. Ogni creazione e annullamento salva evento e
stato in un’unica transazione; la conferma blocca la riga `visit_slots`, ricalcola
i posti `CONFIRMED`/`CHECKED_IN` e restituisce 409 se il residuo non basta. Lo
script `smoke_bookings.py` testa sul database Compose la contesa concorrente
sull’ultimo posto con due visitatori e verifica proprietà, storico e rilascio
dei posti dopo l’annullamento.

Il rate limit login/registrazione è per email, in memoria nel processo NestJS:
5 tentativi in 15 minuti; il conteggio si azzera al successo. È adeguato alla
singola istanza locale prevista dal prototipo; una futura distribuzione con più
repliche richiederà uno store condiviso, senza introdurre ora infrastrutture
esterne.

## Verifica manuale delle API

Dopo aver avviato Compose e completato il seed, registrare un visitatore e fare
login. Il cookie è gestito automaticamente da `curl -c/-b`:

```bash
curl -i http://localhost:3000/api/v1/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"email":"visitatore@example.test","displayName":"Giulia Rossi","password":"PasswordDiEsempio2026!"}'

curl -i -c /tmp/mf-cookies.txt http://localhost:3000/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"visitatore@example.test","password":"PasswordDiEsempio2026!"}'
```

Copiare `accessToken` dalla risposta per il profilo. Le operazioni refresh/logout
richiedono l’origine autorizzata; il refresh aggiorna il cookie nel cookie jar:

```bash
curl -i -b /tmp/mf-cookies.txt -c /tmp/mf-cookies.txt http://localhost:3000/api/v1/auth/refresh \
  -X POST -H 'Origin: http://localhost:3000'

curl -i -b /tmp/mf-cookies.txt http://localhost:3000/api/v1/auth/logout \
  -X POST -H 'Origin: http://localhost:3000'

curl -i http://localhost:3000/api/v1/auth/me \
  -H 'Authorization: Bearer <accessToken>'
```

Il client web rinnova l’access token alla ripresa della pagina o alla scadenza
stimata, ripete una volta la chiamata al profilo dopo un 401 e riporta gli errori
all’utente. Il logout revoca la sessione e svuota il token in memoria.

Per controllare a mano il catalogo e l’accesso ADMIN, ottenere prima un token
accesso usando le credenziali inizializzate dal seed e poi usarlo come Bearer:

```bash
curl -sS http://localhost:3000/api/v1/public/visits
curl -sS -X POST http://localhost:3000/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@example.test","password":"<password-configurata-nel-seed>"}'
curl -i http://localhost:3000/api/v1/admin/visits \
  -H 'Authorization: Bearer <accessToken-della-risposta-login>'
curl -i 'http://localhost:3000/api/v1/admin/slots?from=2026-12-18&to=2026-12-18' \
  -H 'Authorization: Bearer <accessToken-della-risposta-login>'
curl -i 'http://localhost:3000/api/v1/public/visits/<id-visita>/slots?date=2026-12-18&participants=2&preferredTime=10%3A00'
curl -i 'http://localhost:3000/api/v1/admin/dashboard?from=2026-12-18&to=2026-12-18' \
  -H 'Authorization: Bearer <accessToken-della-risposta-login>'
```

`preferredTime` è facoltativo e usa `HH:mm` nell’orario locale del museo. API-021
richiede il ruolo ADMIN e restituisce valori calcolati sulle fasce del periodo.

Con accesso di un VISITOR, le prenotazioni si verificano così:

```bash
VISITOR_TOKEN='<accessToken-visitatore>'
BOOKING_SLOT_ID='<id-fascia>'
curl -i -X POST http://localhost:3000/api/v1/me/bookings \
  -H "Authorization: Bearer $VISITOR_TOKEN" \
  -H 'Content-Type: application/json' \
  -d "{\"slotId\":\"$BOOKING_SLOT_ID\",\"participants\":2}"
curl -i 'http://localhost:3000/api/v1/me/bookings?scope=upcoming&page=1&pageSize=20' \
  -H "Authorization: Bearer $VISITOR_TOKEN"
BOOKING_ID='<id-prenotazione>'
curl -i "http://localhost:3000/api/v1/me/bookings/$BOOKING_ID" \
  -H "Authorization: Bearer $VISITOR_TOKEN"
curl -i -X POST "http://localhost:3000/api/v1/me/bookings/$BOOKING_ID/cancel" \
  -H "Authorization: Bearer $VISITOR_TOKEN"
curl -i "http://localhost:3000/api/v1/me/bookings/$BOOKING_ID/qr" \
  -H "Authorization: Bearer $VISITOR_TOKEN"
```

Per il personale, fare login come `OPERATOR` o `ADMIN`, copiare il `qrPayload`
dalla risposta del VISITOR e risolverlo/confermarlo con il token operatore:

```bash
ADMIN_TOKEN='<accessToken-operatore-o-admin>'
QR_PAYLOAD='<MF1.<bookingId>.<firma>>'
curl -i -X POST http://localhost:3000/api/v1/admin/qr/resolve \
  -H "Authorization: Bearer $ADMIN_TOKEN" -H 'Content-Type: application/json' \
  -d "{\"qrPayload\":\"$QR_PAYLOAD\"}"
curl -i -X POST http://localhost:3000/api/v1/admin/check-ins \
  -H "Authorization: Bearer $ADMIN_TOKEN" -H 'Content-Type: application/json' \
  -d "{\"method\":\"QR\",\"qrPayload\":\"$QR_PAYLOAD\"}"
```

## Struttura

- `frontend/`: Next App Router, catalogo pubblico, backoffice, Identity e proxy same-origin.
- `frontend/app/account/bookings/`: riepilogo, filtri, dettagli e annullamento personale.
- `frontend/app/admin/check-in/`: acquisizione QR browser e ricerca/check-in manuali.
- `backend/src/bookings/`: creazione atomica, storico, dettagli, annullamento e DTO.
- `backend/src/check-in/`: ricerca, annullamento operativo, risoluzione e check-in transazionale.
- `backend/src/common/qr-token.service.ts`: payload MF1 firmato HMAC-SHA256.
- `backend/src/visits/`, `backend/src/slots/`: gestione visite, FSM e disponibilità.
- `backend/src/auth/`, `backend/src/users/`: controller, servizi, DTO e moduli.
- `backend/src/common/`: JWT guard, ruoli, throttling e formato errori.
- `database/`: modelli Prisma, migration versionate e seed ruoli interni.
- `compose.yaml`: frontend, backend, PostgreSQL su rete privata.
- `docs/implementation/IDENTITY_REPORT.md`: migration, test, scelte e limiti.
- `docs/implementation/CATALOG_REPORT.md`: regole catalogo, contratti, verifiche e limiti.
- `docs/implementation/BOOKINGS_REPORT.md`: concorrenza, ownership, FSM, test e limiti.
- `docs/implementation/CHECKIN_REPORT.md`: formato QR, consistenza, API e verifiche.
- `docs/implementation/FINAL_DELIVERY_REPORT.md`: esiti collaudo, versioni, comandi e limiti residui.
- `docs/evidence/evidence-index.md`: evidenze screenshot per gli use case verificati.
- `docs/evidence/ta-execution-matrix.md`: matrice di esecuzione TA-01–TA-19.
- `docs/specs/`, `docs/api/openapi.yaml`: baseline funzionale e contratto REST.

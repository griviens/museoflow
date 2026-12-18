# MuseoFlow

MuseoFlow permette di consultare visite guidate, controllare le disponibilità, prenotare ingressi e gestire le operazioni del museo.

## Avvio locale senza configurazione manuale

### Prerequisiti

Installa e avvia Docker Desktop oppure Docker Engine con Docker Compose v2. Serve inoltre una shell Bash e `openssl`, normalmente già disponibili su macOS e Linux. Non è necessario installare Node.js o PostgreSQL sull’host.

### Avvia tutto con un comando

Dalla cartella del progetto esegui:

```bash
./scripts/start-local.sh
```

Lo script fa automaticamente quanto segue:

1. Crea `.env` dal modello se non esiste.
2. Genera password casuali per PostgreSQL e chiavi JWT/QR. Gli account demo usano credenziali locali fisse indicate sotto.
3. Conserva `.env` con permessi privati e senza aggiungerlo a Git.
4. Costruisce e avvia frontend, backend e database con Docker Compose.
5. Attende che i servizi risultino disponibili, applica le migration e importa il seed.
6. Crea o aggiorna gli account ADMIN, OPERATOR e VISITOR.

Puoi rieseguire lo stesso comando in seguito per riavviare o aggiornare l’applicazione. I segreti PostgreSQL e JWT/QR casuali rimangono in `.env`. Le credenziali fisse sotto sono esclusivamente per lo sviluppo locale e non vanno riutilizzate in produzione o su sistemi esposti in rete.

Il seed pubblica sei visite guidate con descrizioni in italiano e prepara fasce disponibili nei giorni successivi. Ogni visita ha un periodo di disponibilità e fasce associate alla singola visita, con durata calcolata dalla durata prevista. Il catalogo permette di scegliere data e numero di visitatori, vedere le fasce prenotabili e selezionare una fascia consigliata o un’altra disponibilità. In backoffice la visita selezionata può essere modificata, archiviata e programmata. Le fixture di collaudo riconosciute vengono archiviate, preservando prenotazioni e storico. Le password sono memorizzate con Argon2id.

La dashboard amministrativa affianca agli indicatori grafici di distribuzione delle presenze, andamento giornaliero, confronto tra visite e fasce più occupate. L’intervallo temporale scelto determina tutti i grafici.

Per riportare il database al solo dataset dimostrativo, mantenendo i tre account configurati, esegui:

```bash
docker compose run --build --rm backend npm run db:reset-demo
```

Questo comando elimina tutte le prenotazioni, gli ingressi, gli eventi e gli account diversi dai tre account impostati in `.env`, quindi ricrea le sei visite e le relative fasce future. L’operazione è distruttiva e non reversibile. Il normale avvio non esegue il reset.

### Account creati

| Ruolo | Email | Password | Funzioni |
|---|---|---|---|
| ADMIN | `admin@localhost.it` | `MuseoFlowAdmin2026!` | Gestione visite e fasce, dashboard |
| OPERATOR | `operator@localhost.it` | `MuseoFlowOperator2026!` | Consultazione fasce e gestione ingressi |
| VISITOR | `visitor@localhost.it` | `MuseoFlowVisitor2026!` | Catalogo, prenotazioni e area personale |

Queste sono credenziali demo fisse per l’uso locale. `scripts/start-local.sh` copia `.env.example` in `.env` se necessario e importa gli account tramite seed. Se `.env` esiste già, lo script conserva i valori presenti. Per riallineare gli account già presenti al database esegui `docker compose run --rm backend npm run db:seed`. Le credenziali sono solo per sviluppo, sono visibili in questo README e non vanno usate in produzione o su sistemi esposti in rete.

## Indirizzi locali

Lo script usa la porta 3000, salvo una diversa porta già presente nella configurazione `.env`.

- Portale e catalogo — [http://localhost:3000](http://localhost:3000)
- Visite guidate — [http://localhost:3000/visits](http://localhost:3000/visits)
- Accesso e registrazione — [http://localhost:3000/auth](http://localhost:3000/auth)
- Prenotazioni visitatore — [http://localhost:3000/account/bookings](http://localhost:3000/account/bookings)
- Gestione catalogo — [http://localhost:3000/admin/catalog](http://localhost:3000/admin/catalog)
- Verifica ingressi — [http://localhost:3000/admin/check-in](http://localhost:3000/admin/check-in)
- Dashboard — [http://localhost:3000/admin/dashboard](http://localhost:3000/admin/dashboard)

### Healthcheck e documentazione API

- Healthcheck — [http://localhost:3000/api/v1/health/ready](http://localhost:3000/api/v1/health/ready)
- Swagger UI — [http://localhost:3000/api/v1/docs/](http://localhost:3000/api/v1/docs/)
- OpenAPI JSON — [http://localhost:3000/api/v1/docs/openapi.json](http://localhost:3000/api/v1/docs/openapi.json)

## Arresto

Per fermare i container mantenendo i dati:

```bash
docker compose down
```

Per riavviare, esegui di nuovo `./scripts/start-local.sh`. Per eliminare anche il database e tutti i dati locali:

```bash
docker compose down -v
```

La rimozione del volume è irreversibile. Le password rimangono nel file `.env` anche dopo l’eliminazione del volume, così il successivo avvio ricrea gli stessi account demo.

## Test e controlli

Dopo l’avvio puoi verificare servizi, API e flussi con:

```bash
python3 scripts/smoke_bootstrap.py http://localhost:3000
python3 scripts/smoke_identity.py http://localhost:3000
python3 scripts/smoke_catalog.py http://localhost:3000
python3 scripts/smoke_bookings.py http://localhost:3000
python3 scripts/smoke_checkin.py http://localhost:3000
python3 scripts/smoke_inc05.py http://localhost:3000
npm run verify:contracts:live
```

Per eseguire lint, build e test automatici serve Node.js 20.19 o successivo e npm:

```bash
npm ci
npm run lint
npm run build
npm test --workspace @museoflow/backend -- --runInBand
npm run verify:contracts
```

I test UI Playwright richiedono Google Chrome disponibile sul sistema:

```bash
npm run test:ui:inc04
npm run test:ui:inc05
npm run test:ui:inc06
```

Le evidenze screenshot sono catalogate in `docs/evidence/evidence-index.md`; la matrice di test è in `docs/evidence/ta-execution-matrix.md`.

## Note di sicurezza e architettura

- Next.js serve l’interfaccia e inoltra `/api/v1` a NestJS sullo stesso origin. PostgreSQL resta nella rete privata Docker.
- Le registrazioni pubbliche creano account VISITOR. Gli account interni vengono inizializzati dal seed usando i valori locali in `.env`.
- L’access token resta in memoria nel browser. Il refresh usa cookie HttpOnly, SameSite=Lax e Secure su HTTPS.
- Le migration Prisma sono l’unica fonte applicata al database. Non eseguire `schema.reference.sql` sul database e non usare `prisma db push`.
- Non committare `.env`, password, token o dati locali.

## Struttura

- `frontend/` — interfaccia Next.js/React.
- `backend/` — API NestJS e test.
- `database/` — schema Prisma, migration e seed.
- `docs/specs/` — specifiche funzionali e tecniche.
- `docs/api/` — contratto OpenAPI e indice delle API.
- `docs/evidence/` — risultati di test e schermate.

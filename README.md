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
2. Genera password casuali per PostgreSQL e chiavi JWT/QR. Genera anche le password degli account demo.
3. Conserva `.env` con permessi privati e senza aggiungerlo a Git.
4. Costruisce e avvia frontend, backend e database con Docker Compose.
5. Attende che i servizi risultino disponibili, applica le migration e importa il seed.
6. Crea o aggiorna gli account ADMIN, OPERATOR e VISITOR.

Puoi rieseguire lo stesso comando in seguito per riavviare o aggiornare l’applicazione. I segreti PostgreSQL e JWT/QR casuali rimangono in `.env`. Le credenziali fisse sotto sono esclusivamente per lo sviluppo locale e non vanno riutilizzate in produzione o su sistemi esposti in rete.

Il seed pubblica sei visite guidate con descrizioni in italiano e prepara fasce disponibili nei giorni successivi. Ogni visita ha un periodo di disponibilità e fasce associate alla singola visita, con durata calcolata dalla durata prevista. Il catalogo permette di scegliere data e numero di visitatori, vedere le fasce prenotabili e selezionare una fascia consigliata o un’altra disponibilità. In backoffice la visita selezionata può essere modificata, archiviata e programmata. Le password sono memorizzate con Argon2id.

La dashboard amministrativa affianca agli indicatori grafici di distribuzione delle presenze, andamento giornaliero, confronto tra visite e fasce più occupate. L’intervallo temporale scelto determina tutti i grafici.

Per riportare il database al solo dataset dimostrativo, mantenendo i tre account configurati, esegui:

```bash
docker compose run --build --rm backend npm run db:reset-demo
```

Questo comando elimina tutte le prenotazioni, gli ingressi, gli eventi e gli account diversi dai tre account impostati in `.env`, quindi ricrea le sei visite e le relative fasce future. L’operazione è distruttiva e non reversibile. Il normale avvio non esegue il reset.

### Account creati

| Ruolo | Email | Password | Funzioni |
|---|---|---|---|
| ADMIN | `admin@localhost.it` | Generata al primo avvio | Gestione visite e fasce, dashboard |
| OPERATOR | `operator@localhost.it` | Generata al primo avvio | Consultazione fasce e gestione ingressi |
| VISITOR | `visitor@localhost.it` | Generata al primo avvio | Catalogo, prenotazioni e area personale |

Lo script genera le password mancanti nel file locale `.env`. Per rileggere le credenziali usa `./scripts/show-local-credentials.sh`. Le installazioni esistenti conservano la configurazione locale. Il seed popola il catalogo quando è vuoto e preserva le visite configurate.

## Indirizzi locali

Lo script usa la porta 3000, salvo una diversa porta già presente nella configurazione `.env`.


Caddy espone il frontend e le API sullo stesso indirizzo HTTPS. NestJS e PostgreSQL comunicano sulla rete privata di Compose. L’origine ammessa segue `APP_PORT` e il cookie di rinnovo usa l’attributo `Secure`.

Lo script di avvio esporta la CA locale di Caddy in `museoflow-local-ca.crt`. Al primo avvio importala tra le autorità attendibili del sistema usato dal browser. Su macOS puoi importarla nel Portachiavi e abilitarne l’attendibilità per SSL. Verifica che il certificato provenga dal container locale prima di considerarlo attendibile.

Per riesportare la CA e verificare la connessione TLS usa i comandi seguenti.

```bash
docker compose cp gateway:/data/caddy/pki/authorities/local/root.crt ./museoflow-local-ca.crt
curl --cacert ./museoflow-local-ca.crt https://localhost:3000/api/v1/health/ready
```

Per eseguire le prove HTTP e il confronto con Swagger live con questa CA, imposta:

```bash
export SSL_CERT_FILE="$PWD/museoflow-local-ca.crt"
export NODE_EXTRA_CA_CERTS="$SSL_CERT_FILE"
export APP_ORIGIN=https://localhost:3000
export BASE_URL="$APP_ORIGIN"
```

Il volume `gateway_data` conserva la CA tra gli avvii. Se viene rimosso, occorre importare il nuovo certificato. Per un deployment pubblico usa un dominio, un certificato attendibile e un’origine backend corrispondente al dominio.

- Portale e catalogo — [https://localhost:3000](https://localhost:3000)
- Visite guidate — [https://localhost:3000/visits](https://localhost:3000/visits)
- Accesso e registrazione — [https://localhost:3000/auth](https://localhost:3000/auth)
- Prenotazioni visitatore — [https://localhost:3000/account/bookings](https://localhost:3000/account/bookings)
- Gestione catalogo — [https://localhost:3000/admin/catalog](https://localhost:3000/admin/catalog)
- Verifica ingressi — [https://localhost:3000/admin/check-in](https://localhost:3000/admin/check-in)
- Dashboard — [https://localhost:3000/admin/dashboard](https://localhost:3000/admin/dashboard)

### Healthcheck e documentazione API

- Healthcheck — [https://localhost:3000/api/v1/health/ready](https://localhost:3000/api/v1/health/ready)
- Swagger UI — [https://localhost:3000/api/v1/docs/](https://localhost:3000/api/v1/docs/)
- OpenAPI JSON — [https://localhost:3000/api/v1/docs/openapi.json](https://localhost:3000/api/v1/docs/openapi.json)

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
python3 scripts/smoke_bootstrap.py https://localhost:3000
python3 scripts/smoke_identity.py https://localhost:3000
python3 scripts/smoke_catalog.py https://localhost:3000
python3 scripts/smoke_bookings.py https://localhost:3000
python3 scripts/smoke_checkin.py https://localhost:3000
python3 scripts/smoke_inc05.py https://localhost:3000
npm run verify:contracts:live
```

Per eseguire lint, build e test automatici serve Node.js 20.19 o successivo e npm:

```bash
npm ci
npm run db:generate
npm run lint
npm run build
npm test --workspace @museoflow/backend -- --runInBand
npm run verify:contracts
```

Gli smoke test e Playwright usano HTTPS per impostazione predefinita. Imposta `BASE_URL` se usi un indirizzo diverso e configura la CA come indicato sopra. Per gli smoke Python puoi anche passare l’indirizzo come primo argomento.

Playwright cerca Google Chrome nel percorso standard della piattaforma. Se Chrome è installato altrove, imposta `CHROME_EXECUTABLE_PATH`. Per acquisire una serie separata di schermate, imposta `EVIDENCE_DIR`.

```bash
npm run test:ui:inc04
npm run test:ui:inc05
npm run test:ui:inc06
npm run test:ui:navigation
```

Le evidenze screenshot sono catalogate in `docs/evidence/evidence-index.md`; la matrice di test è in `docs/evidence/ta-execution-matrix.md`.

Il [documento di collaudo](docs/specs/MuseoFlow_Collaudo_v1.3.docx) raccoglie i test eseguiti, la tracciabilità e le principali evidenze visive. Le schermate conservate provengono tutte dal [collaudo finale](docs/evidence/collaudo-finale.md) e sono raccolte in [collaudo](docs/evidence/screenshots/collaudo/).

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
- `docs/api/` — contratto OpenAPI in YAML e JSON.
- `docs/evidence/` — risultati di test e schermate.

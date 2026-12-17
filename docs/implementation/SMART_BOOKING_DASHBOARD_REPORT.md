# Report implementazione — Incremento 5

## Ambito

Sono implementati API-003 e API-021, i moduli NestJS SmartBooking e Dashboard,
la selezione delle fasce nella pagina visita e la dashboard riservata ad ADMIN.
Non sono state necessarie nuove migration. Si usano le tabelle `visit_types`,
`visit_slots` e `bookings` già create nelle migration esistenti.

## Regole applicate

API-003 considera visite `PUBLISHED`, fasce future `OPEN` e capienza residua
sufficiente per il gruppo. L’occupazione prevista è calcolata come
`(partecipanti CONFIRMED/CHECKED_IN + richiesti) / capienza`. L’ordinamento è
crescente per occupazione prevista. In caso di parità usa la distanza assoluta
dalla preferenza oraria, se presente. Se manca la preferenza ordina per inizio
della fascia. L’ID crescente risolve eventuali parità residue per mantenere
risultati deterministici. Solo la prima fascia è marcata `isRecommended` e la UI
mantiene prenotabili tutte le fasce ammissibili. La prenotazione continua a
ricontrollare disponibilità nella transazione esistente.

API-021 è accessibile esclusivamente ad ADMIN. Considera le fasce nell’intervallo
locale `Europe/Rome`; conta le prenotazioni `CONFIRMED` e `CHECKED_IN`, esclude
`CANCELLED`, e somma partecipanti per prenotazioni valide e ingressi. I tassi
sono espressi in percentuale; con denominatore zero sono `null` e la UI mostra
`N/D`.

## Scostamento contrattuale documentato

Le specifiche funzionali e i DOCX approvati richiedono un criterio di parità
basato sulla preferenza oraria. L’OpenAPI originario di API-003 non aveva un
parametro che consentisse di trasmetterla. È stato aggiunto il parametro query
opzionale `preferredTime` nel formato `HH:mm`, riferito all’ora locale del
museo. Route, `operationId`, parametri obbligatori e forma della risposta restano
invariati, quindi le richieste precedenti sono compatibili. Il documento tecnico
e le versioni YAML/JSON del contratto sono stati aggiornati. L’analisi funzionale
non è stata modificata.

## File interessati

- Backend: moduli `smart-booking` e `dashboard`, delega API-003 in `slots`, DTO,
  controller e test di integrazione/unità.
- Frontend: pagina dettaglio visita, nuova pagina `/admin/dashboard`, stili e
  collegamento dal portale.
- Contratti e documentazione: OpenAPI YAML/JSON, progettazione tecnica, README,
  indice evidenze.
- Verifica browser: `scripts/e2e_inc05.mjs`; smoke HTTP previsto in
  `scripts/smoke_inc05.py`.

## Verifiche

Verifiche eseguite il 16/12/2026:

- `npm run lint` — superato.
- `npm run build` — superato per frontend e backend.
- `npm test --workspace @museoflow/backend -- --runInBand` — superato, 6 suite e
  34 test. La prima esecuzione confinata è stata respinta dall’ambiente con
  `EPERM` sui listener HTTP locali; la ripetizione autorizzata è passata.
- `npm run verify:contracts` — superato, 25 operationId univoci e baseline
  documentale valida.
- `docker compose up --build -d --wait --wait-timeout 180` — superato; frontend,
  backend e PostgreSQL risultano healthy.
- `docker compose run --rm backend npm run db:seed` — superato; nessuna migration
  pendente e account seed verificati.
- `python3 scripts/smoke_inc05.py http://localhost:3000` — superato su Compose,
  incluse preferenza oraria, cancellazione e RBAC dashboard.
- `npm run test:ui:inc05` — superato con Playwright e Chrome headless per UC-01 e
  UC-06, desktop e viewport mobile; nessun errore JavaScript osservato.
- `git diff --check`, validazione JSON OpenAPI e compilazione Python smoke —
  superati.

Le schermate effettivamente acquisite sono registrate in
`docs/evidence/evidence-index.md`. Nessuna migration è stata creata perché lo
schema esistente contiene tutti i dati richiesti.

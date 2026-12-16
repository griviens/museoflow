# INC-02 — Catalogo pubblico, visite e fasce nel backoffice

**Obiettivo.** Permettere all'amministratore di configurare l'offerta del museo e al pubblico di consultare soltanto visite pubblicate e fasce prenotabili.

## Funzioni e API

Implementa il dominio `Visits/Slots`, le relative migration, DTO e pagine Next.js essenziali:

- **API-011** `GET /api/v1/admin/visits` — elenco backoffice (`ADMIN`).
- **API-012** `POST /api/v1/admin/visits` — creazione visita (`ADMIN`).
- **API-013** `PATCH /api/v1/admin/visits/{id}` — aggiornamento e transizioni della visita (`ADMIN`).
- **API-014** `GET /api/v1/admin/slots` — elenco fasce (`ADMIN`).
- **API-015** `POST /api/v1/admin/slots` — creazione fascia (`ADMIN`).
- **API-016** `PATCH /api/v1/admin/slots/{id}` — modifica e transizioni fascia (`ADMIN`).
- **API-001** `GET /api/v1/public/visits` — catalogo delle visite pubblicate.
- **API-002** `GET /api/v1/public/visits/{id}` — dettaglio visita pubblicata.
- **API-003** `GET /api/v1/public/visits/{id}/slots` — disponibilità per data e partecipanti. Implementa già i filtri di ammissibilità e il contratto dell'endpoint; il **ranking Smart Booking**, se ancora assente, sarà completato nell'INC-05 e va indicato esplicitamente come parziale.

## Regole di dominio

- Stati e transizioni della visita: `DRAFT`, `PUBLISHED`, `ARCHIVED`; della fascia: `OPEN`, `CLOSED`, `CANCELLED`. Applica **FSM-02/03** e **RB-01–03**, **RB-08**, **RB-19–21**.
- Visite non pubblicate non compaiono nel catalogo; fasce future `OPEN` associate a visita `PUBLISHED` sono prenotabili solo se il residuo è sufficiente.
- La modifica della capacità deve rifiutare valori inferiori ai posti già impegnati; la logica deve essere compatibile con il lock di fascia utilizzato nell'INC-03. Non permettere di annullare una fascia con prenotazioni valide; non modificare la durata della visita dopo la configurazione delle fasce.
- Usa timestamp UTC in DB e ISO 8601 nelle API; valida sovrapposizioni e condizioni previste dagli schemi. Fai rispettare gli accessi `ADMIN` lato backend, non solo nella UI.

## UI e accettazione

- Pagine pubbliche catalogo/dettaglio e pannello ADMIN per visita, pubblicazione e fasce; stati vuoti/errori comprensibili e layout responsive.
- **UC-01, UC-04**; **RF-01–04, RF-11–13, RF-19**; **TA-01**, **TA-15**, **TA-16**. Di **TA-02**, verifica ora selezione data, partecipanti, filtraggio e disponibilità; la parte di ordinamento Smart Booking è differita all'INC-05.
- Verifica 403 per `VISITOR` e `OPERATOR` sulle API ADMIN; verifica pubblicazione, archiviazione e regole di modifica dello slot, database e UI; build, lint, test e smoke Docker.

## Perimetro

Non implementare la creazione delle prenotazioni o il check-in in questo incremento. Non dichiarare **TA-02** integralmente completato finché non sarà verificato anche Smart Booking.

## Regole comuni di esecuzione

1. Leggi `AGENTS.md`, `docs/implementation/IMPLEMENTATION_PLAN.md`, `docs/specs/Analisi_Funzionale_v1.5.md`, `docs/specs/Progettazione_Tecnica_v1.8.md`, `docs/api/openapi.yaml` e i riferimenti pertinenti in `docs/diagrams/` e `docs/traceability.csv`. In caso di discordanza consulta i DOCX approvati in `docs/specs/`; non cambiare arbitrariamente i requisiti.
2. Ispeziona **prima** il repository e il lavoro già realizzato. Procedi in modo incrementale; non rigenerare né sovrascrivere codice funzionante o modifiche locali. Non eseguire incrementi già completati, se non per correggere problemi verificati.
3. Mantieni frontend Next.js/React, backend NestJS organizzato per moduli, PostgreSQL/Prisma e Docker Compose (`frontend`, `backend`, `db`), con unico origin HTTP per il browser e portabilità cloud-agnostic.
4. Rispetta gli identificativi `UC`, `RF`, `RB`, `TA` e `API`; il contratto `docs/api/openapi.yaml` prevale per route, payload, response, errori, sicurezza e `operationId`. Evita endpoint o funzionalità extra non giustificati.
5. Completa insieme logica, UI pertinente, migrazioni quando necessarie, DTO/Swagger, test automatici e documentazione essenziale. Non inserire segreti nel repository e non usare `localStorage` per i token.
6. Se emergono decisioni tecniche non definite o conflitti fra specifiche, scegli la soluzione più semplice compatibile con i requisiti, segnala la decisione e aggiornane i riferimenti tecnici. **Non** adattare l'analisi funzionale a un'implementazione incompleta.
7. Concludi riportando: file modificati; API e casi d'uso coperti; migration e comandi di avvio; test eseguiti con esiti verificabili; limiti o scostamenti. Non dichiarare superato un test che non hai eseguito.

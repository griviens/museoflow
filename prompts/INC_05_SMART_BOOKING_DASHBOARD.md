# INC-05 — Smart Booking e dashboard amministrativa

**Obiettivo.** Completare il suggerimento deterministico delle fasce e gli indicatori di affluenza, utilizzando esclusivamente i dati applicativi già registrati.

## Funzioni e API

- Completa **API-003** `GET /api/v1/public/visits/{id}/slots`: disponibilità per data e numero partecipanti, compreso **ranking Smart Booking** conforme ai payload/parametri OpenAPI.
- Implementa **API-021** `GET /api/v1/admin/dashboard`: KPI filtrati per intervallo temporale, accessibile solo a `ADMIN`.
- Integra nel frontend pubblico le fasce suggerite senza obbligare l'utente alla scelta della prima; crea dashboard Next.js essenziale e responsive con filtro periodo, valori e stati vuoti.

## Smart Booking

- Applica **RF-02–05, RB-01–03, RB-09**: considera soltanto fasce future `OPEN` di visite `PUBLISHED` con capienza residua sufficiente.
- Calcola l'occupazione **prevista** come `(partecipanti CONFIRMED/CHECKED_IN + partecipanti richiesti) / capienza`.
- Ordina per occupazione prevista crescente; a parità, usa la prossimità alla preferenza oraria indicata, oppure il primo orario di inizio se la preferenza manca. Mantieni un ordinamento stabile e documenta gli eventuali tie-break ulteriori solo se servono per determinismo tecnico.
- Il suggerimento **non riserva posti** e non sostituisce il ricontrollo transazionale al momento della prenotazione. Non introdurre AI, ML o servizi esterni.

## KPI e verifica

- **RF-17–18**: prenotazioni valide, partecipanti prenotati, ingressi registrati, occupazione per fascia e tasso di presenza. Calcola su `CONFIRMED`/`CHECKED_IN`, escludi `CANCELLED`; per ingressi somma i partecipanti delle prenotazioni `CHECKED_IN`. Associa i dati al periodo della fascia e gestisci il denominatore zero.
- **UC-01, UC-06**; verifica completa di **TA-02** e **TA-17**.
- Testa: fasce con occupazioni diverse, capienze differenti, richieste per gruppi, assenza di fasce idonee, parità con/senza preferenza oraria, capienza che cambia dopo il suggerimento; dashboard con periodo vuoto, cancellazioni e check-in.
- Implementa unit test per algoritmo/ranking e aggregazioni KPI, test integrazione API e almeno uno smoke test di ciascuna UI, mantenendo Swagger e OpenAPI coerenti.

## Perimetro

Non introdurre previsioni ML, notifiche push, pagamenti o analytics esterni. Non presentare ranking o KPI come misurazioni reali di un museo: sono calcoli sui dati applicativi presenti.

## Regole comuni di esecuzione

1. Leggi `AGENTS.md`, `docs/implementation/IMPLEMENTATION_PLAN.md`, `docs/specs/Analisi_Funzionale_v1.5.md`, `docs/specs/Progettazione_Tecnica_v1.8.md`, `docs/api/openapi.yaml` e i riferimenti pertinenti in `docs/diagrams/` e `docs/traceability.csv`. In caso di discordanza consulta i DOCX approvati in `docs/specs/`; non cambiare arbitrariamente i requisiti.
2. Ispeziona **prima** il repository e il lavoro già realizzato. Procedi in modo incrementale; non rigenerare né sovrascrivere codice funzionante o modifiche locali. Non eseguire incrementi già completati, se non per correggere problemi verificati.
3. Mantieni frontend Next.js/React, backend NestJS organizzato per moduli, PostgreSQL/Prisma e Docker Compose (`frontend`, `backend`, `db`), con unico origin HTTP per il browser e portabilità cloud-agnostic.
4. Rispetta gli identificativi `UC`, `RF`, `RB`, `TA` e `API`; il contratto `docs/api/openapi.yaml` prevale per route, payload, response, errori, sicurezza e `operationId`. Evita endpoint o funzionalità extra non giustificati.
5. Completa insieme logica, UI pertinente, migrazioni quando necessarie, DTO/Swagger, test automatici e documentazione essenziale. Non inserire segreti nel repository e non usare `localStorage` per i token.
6. Se emergono decisioni tecniche non definite o conflitti fra specifiche, scegli la soluzione più semplice compatibile con i requisiti, segnala la decisione e aggiornane i riferimenti tecnici. **Non** adattare l'analisi funzionale a un'implementazione incompleta.
7. Concludi riportando: file modificati; API e casi d'uso coperti; migration e comandi di avvio; test eseguiti con esiti verificabili; limiti o scostamenti. Non dichiarare superato un test che non hai eseguito.

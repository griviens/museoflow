# INC-01 — Identità, autenticazione e autorizzazioni

**Obiettivo.** Implementare la gestione degli account per `VISITOR`, `OPERATOR` e `ADMIN`, con access JWT per le API e refresh token opaco per il rinnovo della sessione.

## Funzioni e API

- **API-027** `POST /api/v1/auth/register`: registrazione pubblica del solo ruolo `VISITOR`; validazione, email univoca case-insensitive, nessuna autoassegnazione di ruoli privilegiati e nessun login automatico.
- **API-007** `POST /api/v1/auth/login`: autenticazione email/password, verifica account attivo, Argon2id, access JWT e refresh token.
- **API-008** `POST /api/v1/auth/refresh`: rinnovo tramite cookie del refresh token opaco, con rotazione.
- **API-009** `POST /api/v1/auth/logout`: revoca della sessione di refresh e cancellazione del cookie; response e status da OpenAPI.
- **API-010** `GET /api/v1/auth/me`: profilo dell'utente autenticato mediante access JWT Bearer.

Realizza `Auth` e `Users` con controller, service, repository Prisma, DTO, guard JWT e RBAC, così da poter riutilizzare i controlli negli incrementi successivi. Introduci pagina di registrazione, login e profilo/logout Next.js essenziali, senza implementare già i processi di prenotazione.

## Sicurezza e persistenza

- Memorizza password solo con Argon2id; crea `users` e `auth_sessions` tramite Prisma migration.
- Access JWT firmato, durata **15 minuti**, con claim e verifiche (`sub`, `role`, `iss`, `aud`, `iat`, `exp`) previsti nella progettazione.
- Refresh token **opaco** casuale, validità **7 giorni**, hash SHA-256 nel database; cookie `mf_refresh` HttpOnly, SameSite=Lax, Secure in HTTPS e Path coerente con le route dell'API. Il refresh **non è un JWT**.
- Rotazione atomica e revoca delle sessioni; proteggi refresh/logout dall'uso cross-origin non autorizzato. Gestisci e prova il riutilizzo di un token ruotato: lo schema di riferimento conserva solo l'hash corrente, quindi serve uno storico di token consumati o soluzione persistente equivalente, progettata e documentata prima dell'implementazione.
- Access token solo in memoria nel frontend; richieste riservate tramite `Authorization: Bearer`. Il logout impedisce nuovi refresh, ma non invalida retroattivamente access JWT già emessi: rispettare la scadenza nominale.
- Seed **idempotente** per `ADMIN` e `OPERATOR` con credenziali lette da ambiente; mai credenziali hardcoded o esposte nei log. Rate limiting del login e response error senza enumerazione degli utenti.

## Accettazione e test

- **UC-08**, **RF-10**, **RF-23–24**; **TA-03**, **TA-04**, **TA-18**.
- Testa registrazione valida/duplicata, login errato e account disabilitato, refresh e rotazione, replay del vecchio refresh, logout e revoca, JWT scaduto/assente, accesso non autorizzato per ruolo. Prova il comportamento via API e UI.
- Swagger documenta le cinque operazioni con identificativi/API ID e schemi del contratto. Esegui migration, seed, build, lint, test e smoke test Docker quando disponibili.
- Registra le modifiche allo schema rispetto a `schema.reference.sql` senza eseguire quel DDL direttamente.

## Perimetro

Non implementare ancora catalogo, prenotazioni, QR, dashboard. I controlli di proprietà delle prenotazioni saranno completati con le relative risorse nell'incremento 3.

## Regole comuni di esecuzione

1. Leggi `AGENTS.md`, `docs/implementation/IMPLEMENTATION_PLAN.md`, `docs/specs/Analisi_Funzionale_v1.5.md`, `docs/specs/Progettazione_Tecnica_v1.8.md`, `docs/api/openapi.yaml` e i riferimenti pertinenti in `docs/diagrams/` e `docs/traceability.csv`. In caso di discordanza consulta i DOCX approvati in `docs/specs/`; non cambiare arbitrariamente i requisiti.
2. Ispeziona **prima** il repository e il lavoro già realizzato. Procedi in modo incrementale; non rigenerare né sovrascrivere codice funzionante o modifiche locali. Non eseguire incrementi già completati, se non per correggere problemi verificati.
3. Mantieni frontend Next.js/React, backend NestJS organizzato per moduli, PostgreSQL/Prisma e Docker Compose (`frontend`, `backend`, `db`), con unico origin HTTP per il browser e portabilità cloud-agnostic.
4. Rispetta gli identificativi `UC`, `RF`, `RB`, `TA` e `API`; il contratto `docs/api/openapi.yaml` prevale per route, payload, response, errori, sicurezza e `operationId`. Evita endpoint o funzionalità extra non giustificati.
5. Completa insieme logica, UI pertinente, migrazioni quando necessarie, DTO/Swagger, test automatici e documentazione essenziale. Non inserire segreti nel repository e non usare `localStorage` per i token.
6. Se emergono decisioni tecniche non definite o conflitti fra specifiche, scegli la soluzione più semplice compatibile con i requisiti, segnala la decisione e aggiornane i riferimenti tecnici. **Non** adattare l'analisi funzionale a un'implementazione incompleta.
7. Concludi riportando: file modificati; API e casi d'uso coperti; migration e comandi di avvio; test eseguiti con esiti verificabili; limiti o scostamenti. Non dichiarare superato un test che non hai eseguito.

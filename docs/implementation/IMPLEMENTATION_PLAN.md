# Piano di implementazione – MuseoFlow

Il piano suddivide lo sviluppo in incrementi indipendentemente verificabili, in ordine di dipendenza. Le specifiche funzionale v1.5 e tecnica v1.8 sono la baseline; gli identificativi `RF`, `UC`, `TA`, `API` vanno preservati.

| Incremento | Deliverable | Verifica minima |
| --- | --- | --- |
| **0. Bootstrap** | Workspace frontend Next.js, backend NestJS, PostgreSQL, Dockerfile, Compose, Prisma, configurazione, healthcheck | `docker compose up --build` avvia i 3 servizi; frontend e `GET /api/v1/health/ready` raggiungibili |
| **1. Identity** | `users`, refresh sessions, registrazione, login, refresh, logout, `/auth/me`, RBAC | TA-03, TA-04, TA-18; test ownership separati; sessione revocata non rinnova |
| **2. Catalogo e backoffice** | Gestione visite, stati visita/fascia, catalogo pubblico, gestione slot | TA-01, TA-02 (parte catalogo), TA-15, TA-16 |
| **3. Prenotazioni** | Conferma, controllo capienza concorrente, riferimenti, storico e annullamento | TA-05–09; nessun overbooking in test paralleli |
| **4. QR e check-in** | QR firmato, consultazione visitatore, scansione, verifica, check-in manuale, tracciamento | TA-10–14, TA-19; nessun doppio ingresso |
| **5. Smart Booking e dashboard** | Ranking delle fasce, occupazione, filtri per data e KPI | TA-02 completo; TA-17; unit test su ranking e KPI |
| **6. Hardening e documentazione** | Test E2E completi, Swagger live, verifica OpenAPI, seed, README, evidenze screenshot | Tutti i 19 `TA-xx`; codice avviabile su ambiente pulito |

## Vincoli di coerenza da risolvere durante l'implementazione

1. **Storico dei refresh token ruotati**. La progettazione richiede di rifiutare i refresh token già usati e revocare la relativa sessione; la tabella `auth_sessions` di riferimento mantiene solo l'hash corrente. Prima di completare l'incremento 1, definire e documentare un meccanismo di conservazione della cronologia sufficiente a collegare il token riutilizzato alla sessione e verificare il caso mediante test automatici.
2. **Contratto Swagger**. La documentazione live generata dai DTO e dai controller deve mantenere la semantica, i path, gli ID delle 25 operazioni e le risposte previste nel contratto `docs/api/openapi.yaml`. L'export statico è la baseline; documentare eventuali differenze prima della pubblicazione.
3. **Seed**. Creare ruoli interni `ADMIN` e `OPERATOR` da segreti locali, senza hardcoding; i visitatori si registrano tramite API pubblica.

## Evidenze da raccogliere

- Esito test per `TA-01`–`TA-19` (ID, input, precondizioni, risultato atteso, osservato, esito).
- Screenshot principali dei percorsi visitatore, operatore e amministratore.
- Report di avvio Docker e versioni runtime utilizzate.
- Report di build/test e validazione del contratto OpenAPI.

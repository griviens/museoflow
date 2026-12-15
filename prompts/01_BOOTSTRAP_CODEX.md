# Primo incarico per Codex: Bootstrap MuseoFlow

Sei incaricato di implementare **esclusivamente l'incremento 0** descritto in `docs/implementation/IMPLEMENTATION_PLAN.md`.

Leggi prima `AGENTS.md`, l'Analisi Funzionale v1.5, la Progettazione Tecnica v1.8 e il contratto `docs/api/openapi.yaml`. Rispetta lo stack Next.js/React + NestJS + PostgreSQL, TypeScript, Prisma e Docker Compose; mantieni la separazione tra moduli del backend e la portabilità cloud-agnostic.

Obiettivo: creare un repository realmente avviabile con i container `frontend`, `backend` e `db`, una pagina iniziale Next.js, un backend NestJS funzionante, un endpoint `GET /api/v1/health/ready` coerente con API-022, database inizializzabile tramite migration Prisma, configurazione locale tramite `.env.example` senza segreti, e README con comandi di setup, start, stop, migration, seed e test.

Prevedi la struttura dei moduli applicativi ma **non implementare ancora** autenticazione, prenotazioni, QR o dashboard: saranno incrementi successivi. Non aggiungere servizi esterni e non considerare i file nella cartella `reference/` già pronti per l'esecuzione.

Attività finali richieste: esegui lint/build/test di quanto hai creato, prova Docker Compose se disponibile, riporta esattamente i controlli riusciti e quelli non eseguibili, e presenta l'elenco dei file modificati e gli eventuali punti aperti. Se Codex non ha Docker disponibile, non dichiarare l'avvio verificato; documenta il limite.

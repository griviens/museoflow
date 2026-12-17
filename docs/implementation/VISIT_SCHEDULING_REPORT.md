# Programmazione visite e fasce

## Comportamento implementato

Ogni visita ha un periodo di disponibilità persistente con data iniziale e finale. Le fasce sono associate a una visita specifica, devono ricadere nel periodo e hanno fine calcolata in base alla durata prevista della visita. Il backoffice consente di selezionare una visita, modificarne i dati, archiviarla e gestirne fasce e capienza. Una visita in bozza può essere pubblicata quando ha almeno una fascia futura aperta nel periodo.

Il catalogo pubblico mostra il periodo. Dalla pagina della visita si specificano data, numero di visitatori e, facoltativamente, orario preferito. Il risultato mostra le fasce prenotabili con l’ordinamento Smart Booking e lascia selezionare la fascia preferita dal visitatore.

Il seed contiene sei visite con descrizioni e sei giornate di fasce per ciascuna visita. Il database verificato dopo `db:reset-demo` contiene 3 utenti, 6 visite, 72 fasce e nessuna prenotazione, presenza, evento, sessione o token storico.

## Evoluzione tecnica

Lo schema approvato `schema.reference.sql` non conteneva un intervallo di disponibilità per `visit_types`. Per soddisfare il periodo esplicito richiesto per ogni visita, sono stati aggiunti `availability_start_date` e `availability_end_date`, entrambi obbligatori, con vincolo database che impedisce intervalli invertiti. La migration valorizza le visite esistenti usando le date locali delle fasce già configurate. Per visite prive di fasce usa come periodo iniziale la data corrente del database e come termine il trentesimo giorno successivo.

OpenAPI resta alla versione 1.4.0 e mantiene paths e operationId esistenti. `VisitPublic`, `VisitAdmin`, `UpsertVisitRequest` e `UpdateVisitRequest` espongono i due campi data. API-014 accetta il filtro opzionale `visitTypeId` per mostrare in backoffice solo le fasce della visita selezionata. I file YAML e JSON sono allineati e la verifica live confronta il contratto Swagger esposto.

## Verifiche

- Build, lint e typecheck completati.
- 6 suite Jest e 35 test superati.
- Verifica statica e live OpenAPI superate, con 25 operationId.
- Smoke API per catalogo, backoffice, Smart Booking e prenotazioni superati.
- Playwright su Chrome headless ha verificato la ricerca e la scelta delle fasce per il visitatore, oltre a creazione/pubblicazione della visita, gestione della fascia e dashboard nel backoffice.
- Gli screenshot sono registrati in `docs/evidence/evidence-index.md`.

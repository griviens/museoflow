# Riallineamento MuseoFlow del 20 dicembre 2026

Riferimenti di progetto: Analisi funzionale 1.7, Progettazione tecnica 2.0 aggiornata e contratto REST 1.5.2. I due nuovi parametri di query sono facoltativi e mantengono gli identificativi delle operazioni.

| Rilievi dell’audit | Intervento | Verifica |
|---|---|---|
| F-01–03 | Date di calendario in Europa/Roma. I timestamp espliciti si conservano se i giorni rimangono invariati. Il backoffice elenca le fasce della visita salvata e calcola i limiti a partire dai relativi timestamp. Il backend controlla la compatibilità con tutte le fasce esistenti e riapplica i vincoli al momento della prenotazione sotto lock di visita e fascia. | Smoke catalogo, prenotazioni e gestione calendario in Chrome. |
| F-04–06 | Ricerca staff per date, fascia, riferimento e stato con paginazione. Preferenza oraria in caso di parità nell’occupazione. Consultazione del calendario della visita scelta. Grafico a torta della distribuzione per visita. | API-003 e API-017, smoke di catalogo e dashboard, Playwright. |
| F-07, S-01 | Seed transazionale e primo popolamento del catalogo vuoto. Avvio con generazione locale dei valori mancanti. README e modello privi di password demo. | Due esecuzioni consecutive del seed nella stessa istanza. |
| D-01–07 | Gli identificatori fisici `availability_start_date` e `availability_end_date` sono mantenuti e documentati. Prisma aggiorna i campi `updated_at` sulle scritture applicative. La migration rinomina il timestamp dello storico refresh in `rotated_at`, preservandone i valori. Diagrammi e figure Word sincronizzati. | Cinque migration applicate in Docker e verifica del documento Word renderizzato. |
| T-01–03 | Fixture e selettori aggiornati, RF-27 e TA-20 tracciati, concorrenza ripetuta su PostgreSQL. | Jest 38/38, lint, build Docker, contratto statico e Swagger live 25/25, smoke HTTP di bootstrap, identità, catalogo, prenotazioni, check-in e dashboard. |

Il calendario espone giorni inclusivi. Il backoffice salva alla mezzanotte di Roma l’inizio dei giorni e usa la mezzanotte successiva come fine del periodo. L’intera durata della fascia deve rientrare nel periodo. Per un’ora locale ripetuta durante il cambio dell’ora, il form usa la prima occorrenza. I timestamp REST espliciti mantengono la precisione supportata dal database.

Le verifiche browser usano Playwright e Chrome su un progetto Compose isolato. Le schermate di check-in mascherano il contenuto del QR. La verifica del QR in Chrome usa l’inserimento del contenuto nel form, mentre il collaudo con fotocamera fisica resta da eseguire. Il volume di sviluppo e il file `.env` esistente sono stati preservati.

## Flussi browser

Sono passate le quattro suite Playwright di check-in, ricerca disponibilità e dashboard, gestione catalogo e navigazione per ruolo. La suite di disponibilità comprende anche registrazione, conferma della prenotazione, annullamento e consultazione dello storico. La ricerca staff è stata provata filtrando per fascia e stato CHECKED_IN. I riferimenti UC, RF e TA delle schermate sono nell’[indice delle evidenze](evidence-index.md).

Sono stati verificati il termine esplicito in orario di apertura, il confine alla mezzanotte di Roma e i casi di ora locale inesistente o ripetuta durante il cambio dell’ora. Il test di concorrenza per l’ultimo posto ha restituito una conferma e un conflitto. I test HTTP del check-in hanno verificato sia il percorso manuale sia il rifiuto di un secondo ingresso concorrente.

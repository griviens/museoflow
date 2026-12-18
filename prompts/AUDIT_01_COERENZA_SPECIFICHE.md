# MuseoFlow – Audit di coerenza tra implementazione e specifiche

## Obiettivo

Effettua una verifica di conformità dell'implementazione attualmente presente nel repository rispetto alle versioni approvate della documentazione, senza avviare nuovi incrementi funzionali e **senza correggere automaticamente il codice**. Produci un rapporto di scostamento, sostenuto da evidenze verificabili, e un piano di adeguamento prioritizzato.

## Documentazione vincolante

1. `../../../AGENTS.md` e le istruzioni permanenti del repository.
2. Analisi Funzionale **v1.7**: `docs/specs/MuseoFlow_Analisi_Funzionale_v1.7.docx` e relativa versione Markdown, se presente.
3. Progettazione Tecnica **v2.0**: `docs/specs/MuseoFlow_Progettazione_Tecnica_v2.0.docx` e relativa versione Markdown, se presente.
4. OpenAPI **1.5.1**: `docs/api/openapi.yaml` (verifica la versione dichiarata all'interno del file).
5. Schema dati, diagrammi e matrice di tracciabilità: `docs/database/`, `docs/diagrams/`, `docs/traceability.csv`.

Verifica prima che tutti i riferimenti puntino alle versioni effettivamente aggiornate. Se esistono soltanto i file Word, ricavane il contenuto in modo attendibile; non prendere per buone copie Markdown più vecchie. Se una fonte è mancante o contraddittoria, segnala il blocco, identificando precisamente i file coinvolti, senza inventare requisiti. L'analisi funzionale definisce il comportamento osservabile, quella tecnica la realizzazione, OpenAPI il contratto HTTP.

## Ambito della verifica

**1. Tracciabilità funzionale.** Esamina tutti i **9 use case (UC)**, **27 requisiti funzionali (RF)** e **20 test di accettazione (TA)** previsti dall'analisi funzionale v1.7. Per ciascuno identifica lo stato reale: `IMPLEMENTATO_E_VERIFICATO`, `IMPLEMENTATO_NON_VERIFICATO`, `PARZIALE`, `MANCANTE`, `NON_APPLICABILE_ALL_INCREMENTO`. Riporta il riferimento al codice e ai test, quando esistono. Distingui sempre le funzionalità non ancora previste dall'incremento raggiunto da veri difetti di quanto già implementato.

**2. Consultazione operatore e controllo ingressi (aggiornamenti più recenti).** Verifica in particolare:
- `RF-27` / `TA-20` / `UC-05`: l'utente `OPERATOR` può consultare le visite e le rispettive fasce con data, orario, stato, capienza, posti impegnati, posti residui e percentuale di occupazione prevista; non può creare, modificare né archiviare visite o fasce. Le restrizioni devono essere effettive **sia nel frontend sia nel backend**. Il ruolo `VISITOR` non può accedere alle API riservate del backoffice.
- `RF-14`, `RF-15`, `RF-22` / `TA-11–TA-14`, `TA-19` / `UC-05`: `OPERATOR` e `ADMIN` possono effettuare check-in tramite QR oppure ricerca manuale; entrambe le modalità applicano gli stessi controlli su prenotazione, titolo, finestra di ingresso e unicità del check-in.
- API interessate: `API-011` (`GET /admin/visits`), `API-014` (`GET /admin/slots`), `API-017` (ricerca prenotazioni), `API-019` (verifica QR), `API-020` (check-in). Verifica le autorizzazioni per `API-012/013/015/016`, riservate alle operazioni di modifica dell'amministratore. Tutte le route applicative hanno prefisso `/api/v1`.

**3. Restanti flussi applicativi.** Verifica secondo lo stato di avanzamento: registrazione/login/JWT e refresh opaco, catalogo pubblico, disponibilità e periodo di pubblicazione delle visite, fasce coerenti con durata e intervallo temporale, prenotazione concorrente e controllo capienza, storico e QR personali, annullamenti, suggerimento deterministico delle fasce (senza esporre “Smart Booking” come voce d'interfaccia), dashboard con KPI e grafici, menu per ruolo e landing dopo login. Controlla anche il dataset iniziale delle visite e delle fasce, ove già previsto dall'incremento implementato.

**4. Contratto API e Swagger.** Confronta tutte le **25 operazioni** della specifica OpenAPI 1.5.1 con controller, DTO, guard, payload, response, errori, status HTTP, esempi e `operationId`/identificativi `API-xxx`. Verifica la corrispondenza tra OpenAPI versionato e documentazione Swagger live. Non riscrivere il contratto per adeguarlo a un'implementazione difforme: segnala lo scostamento.

**5. Database e architettura.** Confronta schema Prisma, migration e seed con il modello dati e le regole del documento tecnico. Verifica relazioni, indici, vincoli e consistenza transazionale di prenotazioni/check-in; controlla la semantica dei token, la separazione dei ruoli e la proprietà delle risorse. Controlla l'avvio cloud-agnostic mediante `docker compose`, healthcheck e configurazioni prive di segreti nel repository.

**6. Frontend, browser ed evidenze.** Se il progetto e gli strumenti sono disponibili, esegui le verifiche di navigazione con browser integrato Codex; usa Playwright come alternativa per test riproducibili. Verifica visibilità dei menu, pagine autorizzate, flussi operatore, errori e consultazione fasce. Acquisisci screenshot soltanto di flussi realmente eseguiti e con dati sintetici, nei percorsi previsti da `../../../AGENTS.md`. Non generare immagini fittizie né dichiarare test visuali svolti se il browser non è accessibile.

## Metodo di esecuzione

1. Rileva l'incremento implementato e lo stato Git prima dei controlli; non modificare file tracciati senza richiesta esplicita.
2. Costruisci una matrice requisito → use case → API/componente → test → esito, privilegiando la matrice esistente.
3. Esegui i controlli disponibili (`build`, `lint`, test, verifica OpenAPI, migration, `docker compose`, test API ed E2E), registrando **comando, risultato e limitazioni**. Non avviare test distruttivi su dati persistenti non dedicati.
4. Per ogni scostamento indica severità (`CRITICO`, `ALTO`, `MEDIO`, `BASSO`), fonte documentale, comportamento atteso, comportamento osservato, file/percorso e possibilmente numero di riga, test a supporto e proposta di correzione.
5. Se scopri contraddizioni **tra i documenti**, registrale separatamente dai difetti del codice. Non prendere autonomamente decisioni funzionali non specificate.
6. **Non implementare correzioni in questo incarico.** Al termine proponi un piano di adeguamento ordinato, distinguendo adeguamenti dell'incremento corrente da attività degli incrementi futuri.

## Output richiesto

- Rapporto Markdown: `docs/evidence/implementation-alignment-audit.md` (è consentito creare questo solo file di report e le eventuali evidenze di test non sensibili).
- Sintesi con versioni realmente confrontate, incremento raggiunto, copertura e verifiche eseguite.
- Tabella di tracciabilità di tutti gli UC/RF/TA, con riferimenti puntuali e stato.
- Elenco delle difformità classificato per severità e relativo piano di correzione.
- Distinzione esplicita tra `CONFORME`, `NON_CONFORME`, `NON_VERIFICATO` e `NON_ANCORA_IMPLEMENTATO`.
- Riepilogo finale dei comandi eseguiti, dei test superati/falliti, degli screenshot acquisiti e degli impedimenti incontrati.

Non dichiarare la conformità generale in assenza delle verifiche pertinenti. **Fermati alla consegna del rapporto prima di applicare qualsiasi correzione.**

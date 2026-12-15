# MuseoFlow – Starter per sviluppo con Codex

**Stato:** solo documentazione e allegati di progetto. I servizi applicativi non sono ancora implementati: i Dockerfile, il `compose.yaml` eseguibile, il codice frontend/backend e le migration saranno generati durante lo sviluppo.

## Baseline approvata

- Analisi Funzionale **v1.5** (`docs/specs/`).
- Progettazione Tecnica **v1.8** (`docs/specs/`).
- API OpenAPI **1.4.0** (`docs/api/openapi.yaml`, 25 operazioni attive; API-005 e API-006 ritirate).

Nota redazionale: nel frontespizio del DOCX tecnico v1.8 è rimasta la dicitura “Versione 1.7”; il file approvato e la baseline di sviluppo sono v1.8.

I `.md` in `docs/specs/` sono trascrizioni leggibili dagli strumenti di sviluppo; i `.docx` approvati costituiscono la fonte originale. I diagrammi sono disponibili in `docs/diagrams` come immagini e sorgenti quando presenti.

## Avvio dello sviluppo con Codex

1. Estrarre questo archivio in una cartella locale e inizializzare un repository Git privato.
2. Aprire la cartella in Codex (app o estensione) oppure usarla come repository collegato su GitHub tramite Codex Cloud.
3. Leggere `AGENTS.md`, `docs/implementation/IMPLEMENTATION_PLAN.md` e `prompts/01_BOOTSTRAP_CODEX.md`.
4. Assegnare **solo il primo incremento** a Codex; verificare diff, avvio e test prima dell'incremento successivo.

Il progetto manterrà tre servizi Docker: frontend Next.js, backend NestJS e database PostgreSQL. Lo sviluppo implementerà Swagger UI live in ambiente locale all'indirizzo `/api/v1/docs`.

## Struttura

- `docs/specs/`: specifiche funzionale e tecnica, in Word e trascrizione Markdown.
- `docs/api/`: OpenAPI YAML/JSON, indice e catalogo delle operazioni.
- `docs/database/`: SQL logico di riferimento (non migration eseguibile).
- `docs/diagrams/`: diagrammi di riferimento con sorgenti modificabili dove disponibili.
- `docs/traceability.csv`: matrice UC → RF → UML → API → TA.
- `reference/`: esempi tecnici non eseguibili autonomamente (Docker Compose, proxy Next, Swagger, variabili).
- `frontend/`, `backend/`, `database/`: directory iniziali per i servizi e le migration.
- `AGENTS.md`: istruzioni persistenti per Codex; `prompts/`: primo incarico.

## Verifica statica degli allegati

```bash
python3 scripts/verify_contract.py
```

Il comando verifica coerenza strutturale tra OpenAPI JSON e catalogo, identificativi `API`, copertura `UC/RF/TA` e presenza dei file essenziali. Non sostituisce test dell'applicazione: al momento non esiste codice eseguibile da testare.

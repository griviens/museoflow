# Grafici della dashboard amministrativa

## Interfaccia

La dashboard mostra quattro visualizzazioni alimentate dall’intervallo selezionato:

- grafico ad anello delle presenze registrate rispetto alle persone prenotate
- colonne giornaliere con prenotazioni e ingressi registrati
- confronto per visita tra persone prenotate e ingressi
- classifica delle sei fasce con occupazione più alta

Resta disponibile il dettaglio testuale di tutte le fasce. Le visualizzazioni hanno etichette accessibili e stati vuoti espliciti. Sono realizzate con CSS e HTML, senza dipendenze grafiche aggiuntive.

## API-021

Ogni fascia della risposta contiene ora anche `visitTypeId`, `visitTitle` e `checkedInParticipants`. Questi dati permettono di aggregare per visita e giornata dal frontend, mantenendo l’operazione API-021 e l’identificativo `api021_dashboard`. OpenAPI YAML, JSON e Swagger live sono allineati.

## Verifiche

- Lint, typecheck, build e 35 test Jest superati.
- Contratto statico e Swagger live verificati, con 25 operationId.
- Docker Compose ricostruito e i servizi risultano healthy.
- Playwright/Chrome headless ha verificato i quattro grafici con dati sintetici contenenti prenotazioni e un ingresso registrato, su viewport desktop e mobile.
- Screenshot aggiornati e correlati a UC-06 e TA-17 in `docs/evidence/evidence-index.md`.

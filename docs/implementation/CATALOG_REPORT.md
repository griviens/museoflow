# Incremento 2 — Catalogo e backoffice

## Perimetro consegnato

Implementate API-001–003 e API-011–016 con i rispettivi `operationId`, DTO, autenticazione Bearer e guard `ADMIN`. Il catalogo pubblico mostra solo visite `PUBLISHED`. Il backoffice permette di creare visite in bozza, pubblicarle/archiviarle, configurare le fasce e cambiare lo stato/capienza. Le pagine Next sono `/visits`, `/visits/[id]` e `/admin/catalog`; le chiamate attraversano il proxy same-origin `/api/v1`.

## Regole applicate

- Visita `ARCHIVED` terminale; la durata non cambia dopo la prima fascia. Archiviare una visita non cancella né modifica le prenotazioni delle fasce esistenti.
- Fascia `CANCELLED` terminale; una fascia si riapre da `CLOSED` solo se futura e la visita è pubblicata. Annullamento vietato in presenza di posti impegnati.
- Posti impegnati calcolati dalla somma `participants` delle prenotazioni `CONFIRMED` e `CHECKED_IN`; capienza inferiore rifiutata.
- Creazione e rischedulazione bloccano la riga della visita e controllano intervalli sovrapposti per lo stesso tipo di visita. Si consente la sovrapposizione fra tipi di visita diversi: i riferimenti approvati non definiscono una risorsa condivisa che renda tali orari mutuamente esclusivi. Le API di prenotazione dovranno bloccare la riga slot nella medesima transazione quando verificheranno e aggiorneranno la capienza.
- Le date `from`, `to` e `date` rappresentano giorni di calendario `Europe/Rome`; i confini sono convertiti in UTC tenendo conto dell’ora legale. `startsAt`/`endsAt` persistono e transitano in ISO 8601 UTC.
- API-003 filtra le fasce future `OPEN` associate a visita pubblicata e con residuo sufficiente; calcola `projectedOccupancy`. `isRecommended` è `false` per tutte le fasce e non viene applicato un ranking prima dell’INC-05. TA-02 è quindi parziale.

## Database e OpenAPI

Nessuna nuova migration è necessaria: la migration Bootstrap aveva già creato `visit_types`, `visit_slots`, `bookings`, indici, chiavi esterne e campi richiesti. Le API usano Prisma come unica persistenza. OpenAPI statico YAML/JSON conserva i path e gli identificativi stabili; il limite `title <= 160` è documentato perché imposto da `visit_types.title VARCHAR(160)` nello schema già approvato. Le DTO lo validano per evitare un errore database non conforme.

## Verifiche

- Test automatici `catalog.integration.spec.ts`: TA-01, TA-02 (filtri e residuo), TA-15 (401/403/ADMIN), TA-16 (capienza, annullamento, overlap); eseguiti insieme ai test Bootstrap e Identity.
- Esiti effettivi: lint e typecheck passati; build Next/Nest passata; Jest 17/17; `verify:contracts` passato; Compose healthy; migration `Database schema is up to date`; seed ha verificato ADMIN e OPERATOR; smoke HTTP catalogo passato. `scripts/smoke_catalog.py` crea un fixture univoco e lo lascia archiviato con slot cancellato.

## Limiti

Non sono implementati prenotazioni, check-in o ranking Smart Booking. Il vincolo anti-overbooking completo dipende dalle transazioni di prenotazione dell’INC-03; questo incremento serializza le proprie modifiche alla capacità e richiede al flusso successivo di acquisire lo stesso lock sulla riga `visit_slots`.

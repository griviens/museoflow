# Collaudo finale MuseoFlow

Il collaudo del 21 dicembre 2026 è stato eseguito su un progetto Docker Compose isolato, attraverso il gateway HTTPS su `https://localhost:34636`. Le verifiche hanno utilizzato dati sintetici. Il progetto Docker di sviluppo e il codice applicativo sono rimasti invariati.

| Verifica | Comando o evidenza | Esito |
|---|---|---|
| Client Prisma, analisi statica e compilazione | `npm run db:generate`, `npm run lint`, `npm run build` | Superati |
| Test automatizzati Jest | `npm test` | 39 test superati in 6 suite |
| Contratto OpenAPI e Swagger live | `npm run verify:contracts`, `node scripts/verify_live_contract.mjs` | Superati, 25 operazioni nella specifica e in Swagger |
| Avvio Docker Compose e TLS | Build e avvio di gateway, frontend, backend e database, con verifica della catena TLS e del nome host | Superati, quattro servizi operativi |
| Database | Cinque migration applicate su un database nuovo, seed ripetuto e ripristino del dataset dimostrativo | Superati, tre account, sei visite e 72 fasce dopo il ripristino |
| Smoke test HTTPS | Script Python per bootstrap, identità, catalogo, prenotazioni, check-in e Smart Booking/dashboard | Sei script superati |
| End-to-end | Quattro script Playwright per check-in, Smart Booking/dashboard, hardening dell’interfaccia e navigazione per ruolo | Quattro suite superate |
| Catalogo dopo il ripristino | Playwright con Chrome headless, su viewport desktop e mobile | Sei visite visibili, nessuno scorrimento orizzontale nelle due viewport |

La raccolta contiene 21 screenshot del collaudo, di cui nove inseriti nel documento Word. Le associazioni ai casi d’uso, ai requisiti e ai test di accettazione sono riportate nell’[indice delle evidenze](evidence-index.md). Il dettaglio delle prove è nella [matrice di esecuzione](ta-execution-matrix.md) e nel [documento di collaudo](../specs/MuseoFlow_Collaudo_v1.3.docx).

La verifica QR ha coperto il flusso software. Restano fuori dal perimetro di questa esecuzione la prova con fotocamera fisica e una campagna di carico.

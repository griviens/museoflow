# Collaudo MuseoFlow in HTTPS del 20 dicembre 2026

L’istanza di collaudo `mf-final-test` è partita con un database vuoto e un volume separato. Il browser e i client HTTP hanno usato lo stesso punto di ingresso Caddy su `https://localhost:34629`. La catena TLS e il nome host sono stati verificati con la CA dell’istanza. Playwright ha usato Chrome headless con l’impronta della chiave pubblica del certificato verificato.

| Verifica | Esito osservato |
|---|---|
| Prisma Client, lint, typecheck e build Next.js/NestJS | Superati |
| Jest | 38 test superati in 6 suite |
| Docker Compose, migration e seed | Quattro servizi healthy. Cinque migration applicate. Il primo seed ha creato tre utenti, sei visite e 72 fasce. Il secondo seed ha verificato gli account e non ha aggiunto visite o fasce. |
| Reset demo | Superato sul solo volume di test. Ripristinate sei visite e 72 fasce. |
| Contratto statico e Swagger live | Superati. 25 operazioni OpenAPI 1.5.2, YAML e JSON coerenti. |
| Smoke bootstrap, identità, catalogo, prenotazioni, check-in e dashboard | Sei script superati. Verificati anche cookie Secure, ultimo posto concorrente e doppio check-in concorrente. |
| Playwright check-in, disponibilità e dashboard, gestione catalogo, navigazione | Quattro suite superate. Verificati anche registrazione, login e logout, prenotazione, annullamento, storico, QR del titolare e consultazione operativa per ruolo. |
| Catalogo pubblico su desktop e mobile | Sei visite visibili dopo il reset, senza overflow orizzontale alle larghezze di 1440 e 390 pixel. |

## Evidenze e limiti

Le 19 nuove schermate e le rispettive associazioni a UC, RF e TA sono nell’[indice delle evidenze](evidence-index.md#collaudo-https-del-20-dicembre-2026). I dettagli dei criteri e delle prove di accettazione sono nella [matrice TA](ta-execution-matrix.md).

La verifica browser del QR usa l’inserimento del contenuto nel form. Resta da provare la scansione con una fotocamera fisica. Il database di sviluppo è rimasto invariato.

Il controllo statico usa gli identificativi in OpenAPI dopo la rimozione dell’indice API separato. Gli script Playwright accettano una cartella di evidenze dedicata per conservare le acquisizioni delle esecuzioni precedenti.

# Landing e navigazione per ruolo

Dopo un login riuscito l’utente viene portato alla home, che funge da landing personalizzata in base al profilo. Mostra una navigazione a schede solo con le aree consentite, un saluto personalizzato, una descrizione coerente con il ruolo, il profilo e il logout.

Da anonimo si possono aprire catalogo e accesso. VISITOR vede l’area prenotazioni. OPERATOR vede il check-in. ADMIN vede gestione visite, check-in e dashboard. Il logout e la scadenza della sessione rimuovono i collegamenti riservati. Il profilo presenta gli stessi collegamenti per ruolo.

I link healthcheck e Swagger sono documentati nel README e non compaiono nella home. La dicitura tecnica “Smart Booking” è rimossa dalla UI pubblica. L’ordinamento delle fasce e il suggerimento restano descritti con linguaggio rivolto al visitatore.

Il controllo dei link migliora la navigazione e non sostituisce le guardie JWT/RBAC backend già applicate alle API e alle pagine operative.

Verifiche Playwright superate per stato anonimo, i tre ruoli, profilo, logout, landing mobile a 390 px e catalogo senza diciture tecniche. Le schermate sono registrate nell’indice delle evidenze UC-08.

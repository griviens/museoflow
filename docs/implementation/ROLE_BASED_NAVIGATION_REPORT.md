# Navigazione in base al ruolo

La navigazione iniziale e i collegamenti nel profilo riflettono il ruolo della sessione verificata. In stato anonimo sono disponibili il catalogo e l’accesso. VISITOR vede l’area prenotazioni. OPERATOR vede il check-in. ADMIN vede gestione visite, check-in e dashboard. Il logout e la scadenza della sessione rimuovono i collegamenti riservati.

Il controllo dei link migliora la navigazione e non sostituisce le guardie JWT/RBAC backend già applicate alle API e alle pagine operative.

Verifica E2E Playwright `npm run test:ui:navigation` superata per stato anonimo, i tre ruoli e il logout. Screenshot ADMIN registrato nell’indice delle evidenze UC-08.

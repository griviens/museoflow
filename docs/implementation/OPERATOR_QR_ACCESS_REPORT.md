# Funzioni del ruolo OPERATOR

Il personale operatore può registrare gli ingressi tramite QR o tramite ricerca del codice di riferimento. La ricerca manuale è limitata alla consultazione delle prenotazioni necessaria al check-in. OPERATOR non può annullare prenotazioni né modificare visite, fasce o capacità.

La landing e il profilo mostrano due collegamenti operativi, check-in ingressi e disponibilità visite. La pagina disponibilità permette di selezionare una giornata e consultare, per ogni visita pubblicata, le fasce aperte, i posti residui e l’occupazione prevista. La pagina non presenta azioni di modifica. Usa API-014, già prevista, in sola lettura per ottenere fasce, capienza e posti prenotati. L’occupazione mostrata è calcolata sui posti prenotati rispetto alla capienza.

A livello API, API-017 consente la ricerca a OPERATOR e ADMIN per codice di riferimento. API-014 (consultazione fasce) e API-017 (ricerca per riferimento) sono accessibili a OPERATOR in sola lettura. API-018 (annullamento) e le API di modifica del catalogo e delle fasce restano riservate ad ADMIN. API-019 e API-020 consentono al personale la verifica QR e il check-in QR o manuale. I path e gli operationId restano invariati. Le descrizioni OpenAPI e Swagger sono aggiornate.

Le route protette e i controlli backend sono la protezione effettiva. La UI limita la consultazione delle disponibilità al personale, mentre API-017 restituisce solo i dati delle prenotazioni necessari a individuare l’ingresso e API-020 convalida stato, finestra temporale e doppio check-in.

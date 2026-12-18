# MuseoFlow – Analisi Funzionale — v1.7

*Processi, requisiti, regole di business e criteri di accettazione*

**Versione:** 1.7  
**Data:** 18 dicembre 2026  
**Corso:** Informatica per le Aziende Digitali (L-31)  
**Traccia:** 22 – Digitalizzazione dei processi di un’impresa culturale  
**Ambito:** Gestione digitale delle visite museali

## Indice

1. [Oggetto e contesto](#1-oggetto-e-contesto)
2. [Processo aziendale e soluzione proposta](#2-processo-aziendale-e-soluzione-proposta)
3. [Obiettivi e perimetro](#3-obiettivi-e-perimetro)
4. [Attori e autorizzazioni](#4-attori-e-autorizzazioni)
5. [Processi e casi d’uso](#5-processi-e-casi-duso)
6. [Requisiti funzionali](#6-requisiti-funzionali)
7. [Regole di business](#7-regole-di-business)
8. [Requisiti non funzionali](#8-requisiti-non-funzionali)
9. [Patrimonio informativo e KPI](#9-patrimonio-informativo-e-kpi)
10. [Smart Booking](#10-smart-booking)
11. [Verifica e tracciabilità](#11-verifica-e-tracciabilità)
12. [Assunzioni e rischi](#12-assunzioni-e-rischi)

## 1. Oggetto e contesto

MuseoFlow digitalizza la gestione delle visite di un museo a sede unica, dalla pubblicazione del calendario alla prenotazione, fino al controllo degli ingressi e all’analisi dell’affluenza. Il sistema comprende un portale web e un backoffice per il personale interno. Ogni visita è associata a un periodo di disponibilità entro il quale l’amministratore definisce le fasce orarie prenotabili.

L’analisi definisce i comportamenti attesi, le responsabilità degli attori e le condizioni che disciplinano i processi. Ogni prenotazione è associata all’account del visitatore registrato; gli accessi vengono rilevati attraverso un QR code esibito all’ingresso.

## 2. Processo aziendale e soluzione proposta

La descrizione del processo mette a confronto l’operatività attuale con il modello di gestione previsto da MuseoFlow. Il passaggio da strumenti separati a una piattaforma condivisa riguarda l’intero ciclo della visita, dalla programmazione alla rilevazione delle presenze.

### 2.1 Processo attuale (AS-IS)

Nel contesto considerato, il calendario delle visite è gestito tramite fogli di calcolo e le richieste sono raccolte via telefono o email. La disponibilità viene aggiornata manualmente, mentre gli ingressi sono registrati su elenchi separati. Questa frammentazione aumenta il rischio di incongruenze e rende complessa la ricostruzione delle presenze.

### 2.2 Processo obiettivo (TO-BE)

L’amministratore crea le visite definendone durata e periodo di disponibilità, quindi configura e pubblica le relative fasce orarie. Il catalogo è consultabile senza autenticazione: il visitatore sceglie una visita, visualizza le fasce future disponibili, indica il numero di partecipanti e può selezionare un orario consigliato oppure un’altra fascia prenotabile. Per confermare la prenotazione accede al proprio account; dall’area personale recupera il QR di ingresso, consulta le prenotazioni e può annullarle quando consentito.

L’operatore consulta le visite e le relative fasce nel backoffice, visualizzando capienza e occupazione prevista senza poter intervenire sulla programmazione. All’ingresso individua la prenotazione tramite scansione del QR oppure ricerca manuale, ne verifica le condizioni di validità e registra il check-in. La dashboard aggrega i dati di prenotazione e presenza in indicatori e rappresentazioni grafiche per periodo, visita e fascia oraria. Il motore di suggerimento degli orari favorisce una distribuzione più equilibrata dell’affluenza senza limitare la libertà di scelta.

## 3. Obiettivi e perimetro

Gli obiettivi individuano i benefici attesi e i risultati da verificare. Il perimetro definisce le funzioni comprese nella soluzione e delimita le attività che non intervengono nei processi considerati.

### 3.1 Obiettivi

| **ID** | **Obiettivo**                                 | **Criterio di verifica**                                                                       |
|--------|-----------------------------------------------|------------------------------------------------------------------------------------------------|
| OB-01  | Digitalizzare il ciclo prenotazione–ingresso. | Un visitatore registrato prenota, recupera il QR e completa il check-in.                       |
| OB-02  | Garantire l’integrità delle disponibilità.    | Le richieste concorrenti non superano la capienza disponibile.                                 |
| OB-03  | Offrire un’area personale per le visite.      | L’utente consulta prenotazioni future, passate, annullate e i QR validi.                       |
| OB-04  | Ridurre le attività manuali all’ingresso.     | La verifica del QR o la ricerca manuale identifica la prenotazione e registra un solo accesso. |
| OB-05  | Rendere disponibili indicatori affidabili.    | Prenotazioni, partecipanti, check-in e occupazione corrispondono ai dati registrati.           |
| OB-06  | Favorire la distribuzione dell’affluenza.     | Smart Booking ordina le fasce idonee con un criterio deterministico verificabile.              |

### 3.2 Ambito incluso

- Catalogo pubblico con dettaglio della visita, periodo di disponibilità, fasce prenotabili e suggerimenti di orario in base al numero di partecipanti.

- Registrazione autonoma del visitatore, autenticazione e gestione sessione.

- Area personale con creazione prenotazioni, QR code, storico e annullamento.

- Backoffice per amministrazione di visite e relative fasce, consultazione operativa delle fasce e dell’occupazione prevista, ricerca prenotazioni, verifica dei titoli e check-in mediante QR o ricerca manuale.

- Dashboard con indicatori, grafici di distribuzione e andamento dell’affluenza; motore di suggerimento delle fasce prenotabili.

### 3.3 Ambito escluso

Pagamenti e fatturazione, assegnazione di posti numerati, comunicazioni automatiche email/SMS, verifica dell’indirizzo email, recupero autonomo della password, integrazione con identità federate, tornelli o lettori hardware dedicati, gestione multi-sede, ingressi parziali del gruppo, feedback dei visitatori e servizi di AI generativa.

## 4. Attori e autorizzazioni

Il sistema distingue operazioni pubbliche, funzioni personali e funzioni interne. Dopo l’accesso, la navigazione presenta le sole funzioni consentite al ruolo dell’utente; il backend verifica in ogni caso autenticazione, autorizzazioni e titolarità delle risorse, indipendentemente dalla visibilità del menu.

| **Attore**                 | **Responsabilità e accessi**                                                                                                                                                                                |
|----------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Visitatore non autenticato | Consultazione del catalogo, delle fasce disponibili e creazione dell’account.                                                                                                                               |
| Visitatore registrato      | Prenotazione, consultazione di visite future e passate, recupero QR, annullamento delle proprie prenotazioni.                                                                                               |
| Operatore                  | Consultazione in sola lettura delle visite e delle rispettive fasce con capienza e occupazione prevista; ricerca prenotazioni, verifica QR, check-in tramite QR o ricerca manuale e annullamento operativo. |
| Amministratore             | Funzioni operative, gestione e configurazione di visite e fasce, monitoraggio della dashboard.                                                                                                              |

Gli account VISITOR sono creati tramite registrazione pubblica. Gli account OPERATOR e ADMIN sono predisposti tramite strumenti di bootstrap amministrativo. Il ruolo non può essere assegnato dal visitatore durante la registrazione.

## 5. Processi e casi d’uso

I casi d’uso descrivono le interazioni tra gli attori e la piattaforma per raggiungere un risultato operativo. Per ciascun processo sono specificati attore, precondizioni, percorso principale, alternative ed esito, in modo da chiarire le esigenze da tradurre nei requisiti funzionali.

### 5.1 UC-01 – Consultare catalogo e disponibilità

| **Elemento**      | **Descrizione**                                                                                                                                                                                                                             |
|-------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Attore            | Visitatore                                                                                                                                                                                                                                  |
| Precondizioni     | Una o più visite pubblicate sono disponibili.                                                                                                                                                                                               |
| Flusso principale | Seleziona una visita e consulta direttamente le fasce future disponibili. Indica il numero di partecipanti; il sistema evidenzia gli orari consigliati e mantiene visibili le altre fasce prenotabili, tra cui il visitatore può scegliere. |
| Alternative       | Nessuna fascia utile nel periodo o posti insufficienti per il gruppo: il sistema segnala l’indisponibilità e consente di modificare i criteri.                                                                                              |
| Esito             | Scelta della fascia candidata.                                                                                                                                                                                                              |

### 5.2 UC-02 – Effettuare una prenotazione

| **Elemento**      | **Descrizione**                                                                                                                                                                                                                |
|-------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Attore            | Visitatore registrato                                                                                                                                                                                                          |
| Precondizioni     | Sessione attiva; visita pubblicata e fascia aperta con posti sufficienti.                                                                                                                                                      |
| Flusso principale | Dopo aver indicato il numero di partecipanti, sceglie una fascia consigliata o un’altra fascia prenotabile e conferma; il sistema verifica nuovamente disponibilità e capienza e registra la prenotazione a nome dell’account. |
| Alternative       | Sessione scaduta, fascia chiusa o posti esauriti: nessun inserimento parziale.                                                                                                                                                 |
| Esito             | Prenotazione CONFIRMED, codice e QR nell’area personale.                                                                                                                                                                       |

### 5.3 UC-03 – Annullare una prenotazione

| **Elemento**      | **Descrizione**                                                                           |
|-------------------|-------------------------------------------------------------------------------------------|
| Attore            | Visitatore registrato                                                                     |
| Precondizioni     | Prenotazione di proprietà, confermata e con fascia non iniziata.                          |
| Flusso principale | Dalla propria area personale richiede e conferma l’annullamento.                          |
| Alternative       | Prenotazione altrui, già cancellata, con check-in o fascia iniziata: richiesta rifiutata. |
| Esito             | Prenotazione CANCELLED; posti resi nuovamente disponibili.                                |

### 5.4 UC-04 – Configurare visite e fasce

| **Elemento**      | **Descrizione**                                                                                                                                                                                                                            |
|-------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Attore            | Amministratore                                                                                                                                                                                                                             |
| Precondizioni     | Account amministratore autenticato.                                                                                                                                                                                                        |
| Flusso principale | Dall’elenco delle visite apre il dettaglio, imposta o modifica descrizione, durata e periodo di disponibilità, pubblica o archivia la visita e gestisce le fasce associate, definendone data, orario e capienza entro il periodo previsto. |
| Alternative       | Periodo non valido, fascia incompatibile con la durata, modifica in conflitto con fasce o prenotazioni esistenti, transizione non consentita o capienza insufficiente: operazione rifiutata con motivazione.                               |
| Esito             | Visita e relative fasce aggiornate in modo coerente; prenotazioni già confermate preservate.                                                                                                                                               |

### 5.5 UC-05 – Verificare il titolo e registrare il check-in

| **Elemento**      | **Descrizione**                                                                                                                                                                                                                                  |
|-------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Attore            | Operatore / amministratore                                                                                                                                                                                                                       |
| Precondizioni     | Utente interno autenticato; prenotazione confermata nella finestra di accesso.                                                                                                                                                                   |
| Flusso principale | Dal backoffice consulta, per la visita selezionata, fasce e occupazione prevista. Per il controllo all’ingresso scansiona il QR oppure ricerca manualmente la prenotazione, ne verifica il riepilogo e conferma il check-in unico per il gruppo. |
| Alternative       | QR non valido, prenotazione non trovata o annullata, ingresso già registrato o fuori orario: il sistema nega il check-in e ne presenta il motivo. Se la fotocamera non è disponibile resta possibile la ricerca manuale.                         |
| Esito             | Stato CHECKED_IN, tracciamento di data e operatore.                                                                                                                                                                                              |

### 5.6 UC-06 – Monitorare l’affluenza

| **Elemento**      | **Descrizione**                                                                                                                                                                                           |
|-------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Attore            | Amministratore                                                                                                                                                                                            |
| Precondizioni     | Account amministratore autenticato.                                                                                                                                                                       |
| Flusso principale | Imposta il periodo di osservazione ed eventualmente una visita; consulta KPI e grafici che mostrano distribuzione per visita, andamento giornaliero di prenotazioni e ingressi e occupazione delle fasce. |
| Alternative       | Nessun dato nell’intervallo: indicatori a zero e grafici privi di serie, con messaggio informativo.                                                                                                       |
| Esito             | Quadro sintetico e consultabile dell’affluenza, coerente con prenotazioni e check-in registrati.                                                                                                          |

### 5.7 UC-07 – Consultare il QR di una prenotazione

| **Elemento**      | **Descrizione**                                                                             |
|-------------------|---------------------------------------------------------------------------------------------|
| Attore            | Visitatore registrato                                                                       |
| Precondizioni     | Sessione attiva e prenotazione di proprietà.                                                |
| Flusso principale | Apre la prenotazione dall’area personale e visualizza il QR, anche stampabile.              |
| Alternative       | Prenotazione altrui: accesso negato; annullata o già utilizzata: titolo non riutilizzabile. |
| Esito             | QR disponibile solo per prenotazione attiva.                                                |

### 5.8 UC-08 – Registrarsi ed effettuare l’accesso

| **Elemento**      | **Descrizione**                                                                       |
|-------------------|---------------------------------------------------------------------------------------|
| Attore            | Visitatore                                                                            |
| Precondizioni     | Email non registrata per la creazione dell’account; credenziali valide per l’accesso. |
| Flusso principale | Crea account; effettua login con email e password; accede alle funzioni riservate.    |
| Alternative       | Email duplicata, password non conforme o credenziali errate: operazione rifiutata.    |
| Esito             | Account VISITOR e sessione autenticata.                                               |

### 5.9 UC-09 – Consultare lo storico personale

| **Elemento**      | **Descrizione**                                                                                       |
|-------------------|-------------------------------------------------------------------------------------------------------|
| Attore            | Visitatore registrato                                                                                 |
| Precondizioni     | Sessione attiva.                                                                                      |
| Flusso principale | Visualizza le prenotazioni proprie ordinate temporalmente e filtrate per future, passate e annullate. |
| Alternative       | Nessuna prenotazione: elenco vuoto.                                                                   |
| Esito             | Storico completo, senza accesso a dati di terzi.                                                      |

## 6. Requisiti funzionali

I requisiti funzionali precisano le capacità che MuseoFlow deve offrire e i comportamenti che il sistema deve garantire durante l’esecuzione dei processi descritti nel capitolo precedente. I casi d’uso rappresentano le attività dal punto di vista degli attori; i requisiti definiscono invece le funzioni verificabili necessarie per realizzarle. La riconduzione ai casi d’uso rende esplicito il collegamento tra esigenze operative e comportamento atteso, consentendo di definire test di accettazione pertinenti e verificare la copertura del processo.

| **ID** | **Area**                | **Attore**                 | **Comportamento richiesto**                                                                                                                                                                                                                                                                                                            | **UC**              |
|--------|-------------------------|----------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------|
| RF-01  | Catalogo                | Pubblico                   | Mostrare soltanto le visite pubblicate, corredate da titolo, descrizione, durata e periodo di disponibilità, escludendo quelle non pubblicate o archiviate.                                                                                                                                                                            | UC-01               |
| RF-02  | Disponibilità           | Pubblico                   | Dopo la selezione di una visita, mostrare direttamente le fasce future disponibili entro il suo periodo di disponibilità, con data, orario e posti residui; consentire un eventuale filtro per giorno.                                                                                                                                 | UC-01               |
| RF-03  | Disponibilità           | Pubblico                   | Calcolare per ogni fascia i posti residui sottraendo alla capienza i partecipanti delle prenotazioni CONFIRMED e CHECKED_IN; visualizzare il residuo aggiornato.                                                                                                                                                                       | UC-01               |
| RF-04  | Disponibilità           | Pubblico                   | Acquisire un numero positivo di partecipanti e aggiornare le opzioni prenotabili in base alla capienza residua, distinguendo gli orari compatibili da quelli non disponibili per il gruppo.                                                                                                                                            | UC-01               |
| RF-05  | Smart Booking           | Pubblico                   | Dopo l’indicazione dei partecipanti, evidenziare le fasce prenotabili ordinate per occupazione prevista crescente e offrire la possibilità di selezionarne una diversa; presentare i suggerimenti come «Fasce consigliate».                                                                                                            | UC-01               |
| RF-06  | Prenotazioni            | VISITOR                    | Consentire al visitatore autenticato di confermare una fascia scelta tra quelle disponibili per il numero di partecipanti indicato, associando la prenotazione al suo account senza accettare un proprietario indicato dal client.                                                                                                     | UC-02               |
| RF-07  | Prenotazioni            | VISITOR                    | Verificare al momento della conferma stato della visita, stato della fascia, temporalità e posti residui; registrare la prenotazione con un’operazione atomica o rifiutarla senza modifiche parziali.                                                                                                                                  | UC-02               |
| RF-08  | Prenotazioni            | VISITOR                    | Confermare l’operazione creando una prenotazione CONFIRMED con riferimento univoco e mostrarne il riepilogo nell’area personale, con accesso al titolo QR.                                                                                                                                                                             | UC-02               |
| RF-09  | Annullamento            | VISITOR                    | Consentire al proprietario di annullare una prenotazione CONFIRMED soltanto prima dell’inizio della fascia; aggiornare lo stato a CANCELLED e rendere nuovamente disponibili i posti.                                                                                                                                                  | UC-03               |
| RF-10  | Identità                | VISITOR / OPERATOR / ADMIN | Autenticare gli utenti mediante credenziali personali, rifiutare account inattivi o credenziali errate e rendere disponibili le funzioni coerenti con il ruolo attribuito.                                                                                                                                                             | UC-08               |
| RF-11  | Visite                  | ADMIN                      | Permettere all’amministratore di creare, aprire dal backoffice, modificare, pubblicare e archiviare le visite, specificando per ciascuna durata e periodo di disponibilità e preservando le prenotazioni già confermate.                                                                                                               | UC-04               |
| RF-12  | Fasce orarie            | ADMIN                      | Gestire le fasce nel contesto della visita selezionata: elencarle, crearle e modificarle con capienza e stato, verificando che rientrino nel periodo della visita e che la loro durata corrisponda a quella configurata.                                                                                                               | UC-04               |
| RF-13  | Capienza                | ADMIN                      | Verificare prima di una modifica della capienza che il nuovo valore non sia inferiore ai partecipanti già impegnati; in caso contrario rifiutare la variazione.                                                                                                                                                                        | UC-04               |
| RF-14  | Ricerca                 | OPERATOR / ADMIN           | Ricercare le prenotazioni per data, fascia, riferimento e stato e accedere al riepilogo necessario alla verifica del titolo e alla gestione dell’ingresso.                                                                                                                                                                             | UC-05               |
| RF-15  | Check-in                | OPERATOR / ADMIN           | Registrare l’ingresso dell’intero gruppo soltanto per prenotazioni ammissibili, memorizzando data, operatore e modalità e impedendo la creazione di un secondo check-in.                                                                                                                                                               | UC-05               |
| RF-16  | Gestione operativa      | OPERATOR / ADMIN           | Consentire l’annullamento operativo di una prenotazione ancora CONFIRMED, rispettando le condizioni di validità e aggiornando i posti impegnati.                                                                                                                                                                                       | UC-05               |
| RF-17  | Dashboard               | ADMIN                      | Calcolare e visualizzare KPI di prenotazioni, partecipanti, ingressi e occupazione; rappresentare graficamente la ripartizione per visita, l’andamento giornaliero e l’occupazione delle fasce.                                                                                                                                        | UC-06               |
| RF-18  | Dashboard               | ADMIN                      | Consentire filtri per intervallo temporale e, ove applicabile, per visita; aggiornare con gli stessi criteri indicatori numerici e grafici, prevedendo una visualizzazione comprensibile anche in assenza di dati.                                                                                                                     | UC-06               |
| RF-19  | Autorizzazioni          | Utenti autenticati         | Verificare sul backend autenticazione, ruolo e proprietà della risorsa prima di operazioni riservate; dopo il login mostrare nella navigazione solo le sezioni accessibili al profilo autenticato.                                                                                                                                     | UC-02, UC-09        |
| RF-20  | Titolo QR               | VISITOR                    | Generare per ogni prenotazione un titolo QR univoco e verificabile che identifichi la prenotazione senza esporre dati personali o credenziali applicative.                                                                                                                                                                             | UC-02, UC-07        |
| RF-21  | Area personale          | VISITOR                    | Permettere al titolare autenticato di aprire il dettaglio della propria prenotazione e visualizzarne o stampare il QR quando lo stato consente l’accesso.                                                                                                                                                                              | UC-07               |
| RF-22  | Convalida QR            | OPERATOR / ADMIN           | Consentire a OPERATOR e ADMIN di acquisire il QR tramite fotocamera oppure ricercare manualmente la prenotazione; verificare sul backend validità del titolo, stato e finestra temporale prima della conferma del check-in.                                                                                                            | UC-05               |
| RF-23  | Registrazione           | Pubblico                   | Consentire la registrazione con email e password, verificando l’unicità dell’indirizzo e i criteri di validazione; assegnare esclusivamente il ruolo VISITOR.                                                                                                                                                                          | UC-08               |
| RF-24  | Sessione                | VISITOR / OPERATOR / ADMIN | Gestire login, emissione dell’access JWT, rinnovo mediante refresh token opaco a rotazione e logout con revoca del rinnovo della sessione.                                                                                                                                                                                             | UC-08               |
| RF-25  | Storico                 | VISITOR                    | Mostrare al visitatore l’elenco delle proprie prenotazioni future, passate e annullate, con stato, data e dettagli essenziali, consentendo i relativi filtri.                                                                                                                                                                          | UC-09               |
| RF-26  | Riservatezza            | VISITOR                    | Impedire al visitatore di consultare, modificare o annullare prenotazioni appartenenti ad altri account, indipendentemente dall’identificativo utilizzato nella richiesta.                                                                                                                                                             | UC-03, UC-07, UC-09 |
| RF-27  | Consultazione operativa | OPERATOR / ADMIN           | Consentire la consultazione delle visite e, per la visita selezionata, delle fasce con data, orario, stato, capienza, posti impegnati, posti residui e percentuale di occupazione prevista. Per il ruolo OPERATOR le informazioni sono di sola lettura e non devono essere disponibili comandi di creazione, modifica o archiviazione. | UC-05               |

## 7. Regole di business

Le regole di business definiscono i vincoli che governano prenotazioni, disponibilità, accessi e gestione del calendario. Integrano i requisiti funzionali precisando le condizioni di ammissibilità delle operazioni e le transizioni consentite. La loro applicazione è uniforme nelle funzionalità del portale, del backoffice e nelle API, affinché i dati e gli esiti delle operazioni rimangano coerenti indipendentemente dal canale utilizzato.

| **ID** | **Regola**                                                                                                                                                                            |
|--------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| RB-01  | Sono prenotabili esclusivamente fasce future OPEN, comprese nel periodo di disponibilità della visita PUBLISHED.                                                                      |
| RB-02  | Capienza e numero partecipanti sono interi positivi; il residuo non può essere negativo.                                                                                              |
| RB-03  | I posti impegnati sono la somma dei partecipanti delle prenotazioni CONFIRMED o CHECKED_IN.                                                                                           |
| RB-04  | La creazione prenotazione è atomica rispetto a creazioni concorrenti e variazioni di capienza.                                                                                        |
| RB-05  | Una prenotazione nasce CONFIRMED e può terminare solo CANCELLED o CHECKED_IN.                                                                                                         |
| RB-06  | L’annullamento libera i posti solo da CONFIRMED; il visitatore lo richiede prima di startsAt.                                                                                         |
| RB-07  | Un check-in riguarda l’intero gruppo e può essere registrato una sola volta.                                                                                                          |
| RB-08  | La capienza di una fascia non può essere ridotta sotto i posti impegnati.                                                                                                             |
| RB-09  | Smart Booking suggerisce fasce senza riservare posti; la capienza è rivalidata alla conferma.                                                                                         |
| RB-10  | Il QR identifica una prenotazione senza contenere dati personali né credenziali di autenticazione.                                                                                    |
| RB-11  | Il check-in è consentito da 30 minuti prima di startsAt fino a endsAt incluso.                                                                                                        |
| RB-12  | Il QR è verificato sul server; il titolo è utilizzabile soltanto con stato CONFIRMED e fascia valida.                                                                                 |
| RB-13  | La ricerca manuale all’ingresso applica le stesse verifiche del QR e lascia traccia della modalità.                                                                                   |
| RB-14  | Solo utenti VISITOR autenticati possono effettuare prenotazioni dal portale.                                                                                                          |
| RB-15  | Ogni prenotazione ha un proprietario VISITOR; il visitatore accede soltanto alle proprie prenotazioni.                                                                                |
| RB-16  | L’email identifica univocamente l’account, senza distinzione fra maiuscole e minuscole.                                                                                               |
| RB-17  | Lo storico conserva prenotazioni CONFIRMED, CANCELLED e CHECKED_IN senza cancellazioni fisiche.                                                                                       |
| RB-18  | Il QR può essere mostrato per una prenotazione CONFIRMED; per altri stati non abilita l’accesso.                                                                                      |
| RB-19  | Una fascia CANCELLED non è riaperta; non è cancellabile se contiene prenotazioni valide.                                                                                              |
| RB-20  | L’archiviazione di una visita non annulla prenotazioni precedentemente confermate.                                                                                                    |
| RB-21  | La durata di una visita non è modificabile in presenza di fasce già configurate; la durata di ciascuna fascia corrisponde a quella della visita.                                      |
| RB-22  | Ogni visita ha un periodo di disponibilità valido, delimitato da inizio e fine; una fascia può essere configurata soltanto se interamente contenuta nel periodo.                      |
| RB-23  | La modifica del periodo di disponibilità non può rendere incoerenti fasce già esistenti o prenotazioni confermate; in tal caso è rifiutata fino alla regolarizzazione del calendario. |

## 8. Requisiti non funzionali

Oltre alle funzioni applicative, MuseoFlow deve garantire sicurezza, integrità e qualità d’uso. I requisiti non funzionali stabiliscono le caratteristiche trasversali del sistema, orientando le scelte tecnologiche, l’organizzazione dei componenti e le modalità di verifica, senza introdurre nuove attività per gli utenti.

| **ID** | **Caratteristica**          | **Requisito**                                                                                                                                              |
|--------|-----------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------|
| RNF-01 | Sicurezza delle credenziali | Password memorizzate solo mediante hash resistente; protezioni anti brute-force.                                                                           |
| RNF-02 | Protezione API              | Autenticazione JWT e autorizzazioni per ruolo e proprietà della risorsa lato server.                                                                       |
| RNF-03 | Integrità                   | Operazioni critiche transazionali con vincoli referenziali e protezione dai race condition.                                                                |
| RNF-04 | Portabilità                 | Intero sistema eseguibile tramite Docker Compose, senza servizi proprietari di un provider cloud.                                                          |
| RNF-05 | Usabilità                   | Interfaccia responsive e leggibile, navigazione coerente con il ruolo, messaggi di errore comprensibili e uso da smartphone per la visualizzazione del QR. |
| RNF-06 | Manutenibilità              | Responsabilità modulari, contratti API versionati e migrazioni database.                                                                                   |
| RNF-07 | Operatività                 | Healthcheck, log strutturati senza segreti e configurazione esterna.                                                                                       |
| RNF-08 | Documentazione              | API documentate con OpenAPI e Swagger UI nell’ambiente previsto.                                                                                           |
| RNF-09 | Protezione dei dati         | Dati personali minimizzati, visibilità limitata al titolare e accessi amministrativi autorizzati.                                                          |

## 9. Patrimonio informativo e KPI

Il patrimonio informativo riunisce in un modello coerente le identità applicative, l’offerta di visite, le prenotazioni e gli ingressi. Le entità individuate costituiscono la base per la conservazione dei dati e per il calcolo degli indicatori gestionali, evitando rilevazioni manuali e duplicazioni tra processi.

### 9.1 Entità informative

| **Entità**     | **Scopo**                      | **Attributi principali**                                                                                    |
|----------------|--------------------------------|-------------------------------------------------------------------------------------------------------------|
| users          | Account applicativi            | id; email; display_name; password_hash; role; is_active; created_at; updated_at                             |
| auth_sessions  | Sessioni e refresh token opaco | id; user_id; refresh_token_hash; expires_at; revoked_at; created_at; rotated_at                             |
| visit_types    | Tipologie di visita            | id; title; description; duration_minutes; available_from; available_until; status; created_at; updated_at   |
| visit_slots    | Calendario e capienze          | id; visit_type_id; starts_at; ends_at; capacity; status; created_at; updated_at                             |
| bookings       | Prenotazioni                   | id; slot_id; visitor_user_id; reference_code; participants; status; created_at; cancelled_at; checked_in_at |
| check_ins      | Accessi effettivi              | id; booking_id; operator_user_id; method; checked_in_at                                                     |
| booking_events | Tracciamento transizioni       | id; booking_id; event_type; actor_user_id; occurred_at                                                      |

Le entità elencate rappresentano le informazioni necessarie per identificare gli utenti, descrivere le visite, gestire le disponibilità e ricostruire gli eventi di prenotazione e ingresso. Il periodo disponibile è una proprietà della visita; le singole fasce ne specificano gli orari prenotabili. Le relazioni e i vincoli di persistenza saranno definiti nel modello dati della progettazione tecnica.

### 9.2 Indicatori di monitoraggio

Gli indicatori sintetizzano l’andamento delle prenotazioni e la partecipazione effettiva alle visite. Sono ricavati dai dati applicativi con regole di conteggio omogenee; la dashboard li accompagna con grafici che ne facilitano la lettura per periodo, visita e fascia oraria.

| **Indicatore**           | **Definizione**                                                                                          |
|--------------------------|----------------------------------------------------------------------------------------------------------|
| Prenotazioni valide      | Numero di booking con stato CONFIRMED o CHECKED_IN nel periodo.                                          |
| Partecipanti prenotati   | Somma participants dei booking validi nel periodo.                                                       |
| Ingressi registrati      | Somma participants delle prenotazioni CHECKED_IN nel periodo.                                            |
| Occupazione per fascia   | Partecipanti prenotati validi / capacity.                                                                |
| Tasso di presenza        | Partecipanti CHECKED_IN / partecipanti prenotati validi, se denominatore \> 0.                           |
| Distribuzione per visita | Ripartizione dei partecipanti prenotati tra le diverse visite nel periodo selezionato (grafico a torta). |
| Andamento giornaliero    | Serie per giorno di partecipanti prenotati e ingressi registrati (grafico di andamento).                 |
| Occupazione delle fasce  | Confronto dell’occupazione delle fasce per data e visita selezionate (grafico a barre).                  |

Il periodo di riferimento è determinato dalla data della fascia oraria. Le prenotazioni annullate non contribuiscono ai posti impegnati; per un gruppo il check-in contabilizza tutti i partecipanti.

## 10. Smart Booking

Smart Booking è il criterio applicativo con cui MuseoFlow suggerisce le fasce più adatte al numero di partecipanti richiesto, privilegiando quelle che risulterebbero meno occupate dopo la prenotazione. Il visitatore può consultare fin da subito gli orari disponibili; quando specifica il gruppo, il sistema individua le opzioni compatibili e presenta le prime come «Fasce consigliate», senza utilizzare il nome tecnico della funzione nell’interfaccia. Il suggerimento non modifica il calendario e non obbliga a scegliere la fascia proposta.

occupazione prevista = (partecipanti già impegnati + partecipanti richiesti) / capienza

Le fasce idonee sono ordinate per occupazione prevista crescente: ad esempio, a parità di capienza pari a 20 posti e per una richiesta di 2 partecipanti, una fascia con 8 posti già impegnati (50% di occupazione prevista) precede una fascia con 14 posti impegnati (80%). In caso di parità viene privilegiato l’orario più vicino alla preferenza espressa; in assenza di tale preferenza prevale l’orario di inizio più prossimo. Il visitatore può scegliere qualsiasi altra fascia prenotabile. La proposta non comporta alcuna riserva di posti: disponibilità e capienza sono verificate nuovamente alla conferma.

## 11. Verifica e tracciabilità

La verifica funzionale accerta che i processi descritti nei casi d’uso siano supportati dai comportamenti definiti nei requisiti. I test di accettazione descrivono scenari rappresentativi, attori che eseguono le operazioni ed esiti attesi, includendo i principali casi di errore e i controlli di sicurezza. Per ogni prova sono indicati sia il caso d’uso da cui deriva sia i requisiti interessati: questa corrispondenza permette di controllare la copertura delle funzionalità e di ricondurre eventuali anomalie al comportamento previsto. In fase di collaudo le prove saranno eseguite su dati riproducibili, registrandone risultato ed evidenze.

| **ID** | **Attori**                 | **Scenario**                                                  | **Esito atteso**                                                                                                                                                                                                            | **RF / UC**                 |
|--------|----------------------------|---------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------|
| TA-01  | Pubblico                   | Catalogo pubblico                                             | Il catalogo presenta soltanto visite PUBLISHED.                                                                                                                                                                             | RF-01 / UC-01               |
| TA-02  | Pubblico                   | Consultazione delle fasce e scelta per numero di partecipanti | Le fasce future sono visibili per visita; dopo l’indicazione del gruppo, le opzioni compatibili sono ordinate secondo occupazione prevista, senza impedire la scelta di un altro orario.                                    | RF-02–05 / UC-01            |
| TA-03  | Visitatore non autenticato | Registrazione                                                 | L’account VISITOR viene creato; una seconda registrazione con la stessa email viene rifiutata.                                                                                                                              | RF-23 / UC-08               |
| TA-04  | VISITOR                    | Autenticazione e sessione                                     | Il login rilascia access JWT; il refresh ruota il token opaco; il logout impedisce ulteriori rinnovi.                                                                                                                       | RF-10, RF-24 / UC-08        |
| TA-05  | VISITOR                    | Creazione della prenotazione                                  | Una richiesta valida produce una prenotazione CONFIRMED associata all’utente, con riferimento e QR consultabili.                                                                                                            | RF-06–08, RF-20 / UC-02     |
| TA-06  | Due VISITOR                | Concorrenza sull’ultimo posto                                 | Le richieste concorrenti non superano la capienza; solo quelle compatibili con il residuo sono confermate.                                                                                                                  | RF-07 / UC-02               |
| TA-07  | Due VISITOR                | Accesso a prenotazioni altrui                                 | Un visitatore non può consultare, modificare o annullare prenotazioni intestate a un altro account.                                                                                                                         | RF-19, RF-26 / UC-03, UC-09 |
| TA-08  | VISITOR                    | Annullamento della propria visita                             | Una prenotazione CONFIRMED annullata prima dell’inizio passa a CANCELLED e libera i posti.                                                                                                                                  | RF-09 / UC-03               |
| TA-09  | VISITOR                    | Storico personale                                             | Sono disponibili prenotazioni future, passate e annullate con i filtri previsti.                                                                                                                                            | RF-25 / UC-09               |
| TA-10  | VISITOR                    | Recupero del QR                                               | Il titolare recupera il QR di una prenotazione confermata; un titolo annullato non è utilizzabile.                                                                                                                          | RF-20–21 / UC-07            |
| TA-11  | OPERATOR / ADMIN           | Scansione e verifica QR                                       | Un titolo valido è riconosciuto; un QR alterato viene rifiutato.                                                                                                                                                            | RF-20, RF-22 / UC-05        |
| TA-12  | OPERATOR / ADMIN           | Check-in ripetuto                                             | Il primo ingresso è registrato; un secondo tentativo non crea un nuovo accesso.                                                                                                                                             | RF-15 / UC-05               |
| TA-13  | OPERATOR / ADMIN           | Finestra temporale del check-in                               | La registrazione è rifiutata prima o dopo l’intervallo di ingresso consentito.                                                                                                                                              | RF-15, RF-22 / UC-05        |
| TA-14  | OPERATOR / ADMIN           | Check-in tramite ricerca manuale                              | L’operatore individua la prenotazione senza QR e conclude il check-in applicando gli stessi controlli di validità e unicità.                                                                                                | RF-14–15 / UC-05            |
| TA-15  | VISITOR / OPERATOR / ADMIN | Gestione visita, periodo e fasce                              | Solo ADMIN può modificare o archiviare una visita e gestirne le fasce; periodi e durate incoerenti sono rifiutati.                                                                                                          | RF-11–12, RF-19 / UC-04     |
| TA-16  | ADMIN                      | Modifica della capienza e del calendario                      | Sono rifiutate la riduzione di capienza sotto i posti impegnati e le modifiche del periodo che renderebbero incompatibili fasce esistenti.                                                                                  | RF-13 / UC-04               |
| TA-17  | ADMIN                      | Monitoraggio dell’affluenza e grafici                         | KPI, distribuzione per visita, andamento giornaliero e occupazione per fascia corrispondono ai dati filtrati di prenotazioni e check-in.                                                                                    | RF-17–18 / UC-06            |
| TA-18  | VISITOR / OPERATOR / ADMIN | Token scaduti e sessioni revocate                             | JWT assenti o scaduti sono respinti; sessioni revocate e account inattivi non ottengono nuovi access token.                                                                                                                 | RF-10, RF-24 / UC-08        |
| TA-19  | OPERATOR / ADMIN           | Riutilizzo del QR                                             | Un titolo già utilizzato non supera la convalida per un nuovo ingresso.                                                                                                                                                     | RF-15, RF-22 / UC-05        |
| TA-20  | OPERATOR / ADMIN / VISITOR | Consultazione operativa di visite, fasce e occupazione        | OPERATOR e ADMIN visualizzano le visite e le fasce associate con capienza e posti impegnati; il solo OPERATOR non può creare, modificare o archiviare visite e fasce. VISITOR non accede alle API riservate del backoffice. | RF-19, RF-27 / UC-05        |

## 12. Assunzioni e rischi

Le assunzioni esplicitano le condizioni di esercizio adottate per definire la soluzione; i rischi individuano invece gli eventi che potrebbero comprometterne correttezza o disponibilità. Per ciascun rischio è prevista una misura di contenimento coerente con i processi e i requisiti descritti.

### 12.1 Assunzioni operative

- Museo a sede unica; visite gratuite per fasce orarie e capienza massima.

- Ogni prenotazione è relativa a un gruppo e il check-in avviene una sola volta per l’intero gruppo.

- Le date sono visualizzate nel fuso orario Europe/Rome; gli istanti scambiati dalle API sono in UTC.

- La fotocamera del dispositivo è utilizzata via browser; la ricerca manuale resta disponibile.

- I dati di sviluppo e collaudo sono sintetici; il dataset iniziale contiene visite con relative fasce già configurate e utenze interne predisposte via bootstrap.

### 12.2 Rischi e misure di contenimento

| **Rischio**                | **Effetto**                          | **Misura**                                                          |
|----------------------------|--------------------------------------|---------------------------------------------------------------------|
| Prenotazioni concorrenti   | Overbooking della fascia             | Transazione e lock sulla fascia; capienza rivalidata al commit.     |
| Accesso non autorizzato    | Esposizione di prenotazioni di terzi | Ruolo e proprietà verificati nel backend.                           |
| QR copiato o già usato     | Ingresso duplicato                   | Firma verificata, controllo stato e unicità del check-in.           |
| Sessione compromessa       | Uso improprio delle API riservate    | JWT brevi, refresh rotante, revoca sessione, limitazione tentativi. |
| Fotocamera non disponibile | Impossibilità di scansione           | Ricerca manuale con identiche regole di convalida.                  |

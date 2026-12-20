# MuseoFlow – Progettazione Tecnica — v2.0

*Architettura, modello dati, processi, API e distribuzione*

**Versione:** 2.0  
**Data:** 18 dicembre 2026  
**Corso:** Informatica per le Aziende Digitali (L-31)  
**Traccia:** 22 – Digitalizzazione dei processi di un’impresa culturale  
**Baseline funzionale:** MuseoFlow – Analisi Funzionale v1.7

## Indice

1. [Oggetto e tracciabilità](#1-oggetto-e-tracciabilità)
2. [Principi e convenzioni](#2-principi-e-convenzioni)
3. [Architettura applicativa](#3-architettura-applicativa)
4. [Modello dati e integrità](#4-modello-dati-e-integrità)
5. [Identità e controllo accessi](#5-identità-e-controllo-accessi)
6. [Stati ed eventi di dominio](#6-stati-ed-eventi-di-dominio)
7. [Processi e Activity Diagram](#7-processi-e-activity-diagram)
8. [Sequence Diagram](#8-sequence-diagram)
9. [Contratti API e OpenAPI](#9-contratti-api-e-openapi)
10. [Distribuzione e scelte tecnologiche](#10-distribuzione-e-scelte-tecnologiche)
11. [Verifica e criteri di completamento](#11-verifica-e-criteri-di-completamento)

## 1. Oggetto e tracciabilità

MuseoFlow realizza il processo di pubblicazione delle visite, prenotazione, emissione del titolo di accesso, check-in e monitoraggio dell’affluenza definito nell’Analisi Funzionale v1.7. La presente specifica individua componenti software, modelli di dominio e interfacce che implementano i nove casi d’uso UC-01–UC-09, mantenendo corrispondenza con requisiti (RF), regole di business (RB) e test di accettazione (TA).

La matrice seguente è il raccordo fra analisi e progettazione. Gli Activity Diagram che coprono più casi d’uso rappresentano un unico processo operativo con diramazioni esplicite; le sequenze descrivono soltanto i punti di integrazione tecnicamente critici. Gli ID sono stabili e riportati nei sorgenti dei diagrammi e nei test.

| **UC** | **Requisiti**    | **Diagrammi**          | **API**               | **Test**        |
|--------|------------------|------------------------|-----------------------|-----------------|
| UC-01  | RF-01–05         | ACT-02, ACT-06         | API-001–003           | TA-01–02        |
| UC-02  | RF-06–08, 19–20  | ACT-02; SEQ-02; FSM-01 | API-004               | TA-05–06        |
| UC-03  | RF-09, 26        | ACT-03; FSM-01         | API-026               | TA-07–08        |
| UC-04  | RF-11–13         | ACT-05; FSM-02/03      | API-011–016           | TA-15–16        |
| UC-05  | RF-14–16, 22, 27 | ACT-04; SEQ-03; FSM-01 | API-011, 014, 017–020 | TA-11–14, 19–20 |
| UC-06  | RF-17–18         | ACT-07                 | API-021               | TA-17           |
| UC-07  | RF-20–21, 26     | ACT-03                 | API-025               | TA-10           |
| UC-08  | RF-10, 23–24     | ACT-01; SEQ-01; FSM-04 | API-007–010, 027      | TA-03–04, 18    |
| UC-09  | RF-25–26         | ACT-03                 | API-023–024           | TA-07, 09       |

L’API-022 è un controllo tecnico di disponibilità del servizio e non realizza direttamente un caso d’uso. Le identificazioni API-005 e API-006 sono ritirate per mantenere la stabilità del catalogo. Payload, risposte, errori e autorizzazioni sono specificati nel contratto OpenAPI 1.5.2 allegato.

## 2. Principi e convenzioni

Il backend applicativo è organizzato in moduli funzionali con responsabilità definite: Auth/Users, Visits/Slots, Bookings, SmartBooking, CheckIn e Dashboard. Ogni modulo separa controller HTTP, servizi applicativi e accesso ai dati, mantenendo esplicite le dipendenze verso gli altri domini. Le operazioni critiche su capienza, prenotazioni e ingressi sono transazionali; autenticazione, autorizzazione e verifica della titolarità delle risorse sono applicate nel backend.

| **Ambito**     | **Convenzione o pattern**                                                                                                                      |
|----------------|------------------------------------------------------------------------------------------------------------------------------------------------|
| Identificativi | UC-xx, RF-xx, RB-xx, TA-xx, API-xxx, ACT-xx, SEQ-xx e FSM-xx.                                                                                  |
| Nomenclatura   | Classi e DTO in PascalCase; funzioni e proprietà in camelCase; tabelle/colonne SQL in snake_case; stati ed eventi in UPPER_SNAKE_CASE inglese. |
| API            | REST con base path /api/v1; request JSON validate tramite DTO; paginazione uniforme e codici HTTP standard.                                    |
| Sicurezza      | Autenticazione JWT, RBAC (VISITOR, OPERATOR, ADMIN) e ownership delle prenotazioni.                                                            |
| Dati e tempi   | UUID come chiavi; timestamp UTC persistiti come timestamptz; rappresentazione ISO 8601.                                                        |
| Robustezza     | Validazione a livello HTTP, vincoli relazionali, transazioni atomiche e lock sulla fascia prenotabile.                                         |
| Moduli         | Controller → Application Service → Repository/ORM; nessuna logica di dominio nel frontend.                                                     |

## 3. Architettura applicativa

L’architettura è composta da un frontend Next.js/React, un’API NestJS e un database PostgreSQL. Il browser accede al frontend sullo stesso origin; le chiamate /api/v1 sono inoltrate al backend sulla rete Docker privata. Tale configurazione mantiene il runtime indipendente da servizi proprietari e permette la migrazione mediante immagini container e volume dati.

![UC-01 — Figura UC-01 – Use Case Diagram: attori e servizi esposti.](../diagrams/01_usecase.png)

Figura UC-01 – Use Case Diagram: attori e servizi esposti.

![ARC-01 — Figura ARC-01 – Component Diagram: moduli e dipendenze applicative.](../diagrams/02_components.png)

Figura ARC-01 – Component Diagram: moduli e dipendenze applicative.

Next.js gestisce navigazione, pagine pubbliche, area personale e backoffice. Dopo il login, i menu sono costruiti in base al ruolo, mentre ogni endpoint riservato resta protetto da guard e controlli di titolarità lato NestJS. La landing dopo il login presenta accessi rapidi alle attività pertinenti al ruolo, con gerarchia visiva chiara e una navigazione ordinata e coerente su desktop e dispositivi mobili; healthcheck e indirizzi della documentazione Swagger sono riportati nel README, non nella home applicativa. NestJS comprende Auth/Users, Visits/Slots, Bookings, SmartBooking, CheckIn e Dashboard; PostgreSQL conserva i dati di dominio, sessioni e ingressi, senza accessi diretti dal client.

La suddivisione del backend per domini funzionali favorisce coesione interna e riduce l’accoppiamento tra le componenti. L’applicazione è distribuita come un unico servizio NestJS, mentre le interfacce tra moduli costituiscono confini espliciti che consentono di intervenire sulle singole aree applicative e facilitano un’eventuale successiva separazione in servizi autonomi.

Un’architettura a microservizi permetterebbe di scalare in modo indipendente i componenti soggetti a carichi differenti, organizzare rilasci autonomi e circoscrivere l’impatto di alcuni malfunzionamenti. Richiederebbe tuttavia una maggiore complessità di distribuzione e osservabilità, oltre alla gestione delle comunicazioni e della consistenza dei dati tra servizi. Per il contesto analizzato, caratterizzato da volumi ipotizzati contenuti e dall’assenza di esigenze di scalabilità selettiva o rilascio indipendente, questi benefici non giustificano l’adozione immediata di tale modello. La struttura modulare mantiene aperta questa possibilità qualora crescano i carichi, le integrazioni o l’articolazione delle responsabilità applicative.

![ARC-02 — Figura ARC-02 – Deployment Diagram: tre container e rete applicativa.](../diagrams/03_deployment.png)

Figura ARC-02 – Deployment Diagram: tre container e rete applicativa.

## 4. Modello dati e integrità

Il modello relazionale separa catalogo (visit_types), calendario (visit_slots), prenotazioni (bookings), identità (users), sessioni (auth_sessions) e accessi (check_ins). Ogni visita definisce durata e periodo di disponibilità (available_from incluso, available_until escluso) e possiede più fasce contenute in tale intervallo. La durata di ciascuna fascia deriva da duration_minutes. Ogni prenotazione appartiene a un visitatore registrato e a una singola fascia; booking_events conserva le transizioni significative, mentre check_ins identifica l’operatore, la modalità di ingresso e l’istante di registrazione.

![ER-01 — Figura ER-01 – Modello concettuale/relazionale di MuseoFlow.](../diagrams/04_er.png)

Figura ER-01 – Modello concettuale/relazionale di MuseoFlow.

| **Entità**                | **Vincoli principali**                                                                                                                                                               |
|---------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| users                     | email univoca senza distinzione di maiuscole; role; stato is_active; password hash Argon2id.                                                                                         |
| visit_types / visit_slots | Relazione 1:N; periodo visita valido (availability_start_date \< availability_end_date), fascia interamente compresa nel periodo; ends_at derivato dalla durata; capienza positiva e stati ammessi. |
| bookings                  | FK su users e visit_slots; participants \> 0; stato; riferimento pubblico univoco.                                                                                                   |
| check_ins                 | FK booking UNIQUE; FK operatore; una registrazione per prenotazione.                                                                                                                 |
| auth_sessions             | FK utente; hash del refresh token opaco, scadenza, revoca e rotazione.                                                                                                               |
| booking_events            | storico minimo delle transizioni con tipo evento, autore e timestamp.                                                                                                                |

Le modifiche al periodo di disponibilità verificano la compatibilità con le fasce già configurate; la durata resta invariabile quando sono presenti fasce. I posti impegnati, calcolati come somma dei partecipanti delle prenotazioni CONFIRMED e CHECKED_IN, sono esposti nella consultazione operativa insieme alla capienza. Posti residui e percentuale di occupazione prevista derivano dagli stessi dati, senza memorizzare contatori indipendenti. Per confermare una prenotazione, il backend acquisisce un lock SELECT ... FOR UPDATE sulla fascia, verifica stato, periodo e capienza e registra i dati nella stessa transazione. La variazione di capienza applica il medesimo blocco per evitare conflitti con prenotazioni concorrenti.

Il check-in aggiorna la prenotazione e inserisce il record di accesso in un’unica transazione; il vincolo UNIQUE su check_ins.booking_id impedisce duplicazioni anche in presenza di richieste simultanee. Chiavi esterne, vincoli CHECK e indici assicurano integrità referenziale, validità degli stati e accesso efficiente a calendario, storico e ricerche operative. Lo schema SQL di riferimento costituisce la base per le migrazioni versionate.

## 5. Identità e controllo accessi

### 5.1 Servizio di identità e profili applicativi

Il modulo Auth/Users di NestJS gestisce le identità applicative senza un provider esterno né federazione. La tabella users contiene credenziali, stato dell’account e ruolo (VISITOR, OPERATOR, ADMIN). I visitatori si registrano autonomamente; gli account interni sono predisposti tramite bootstrap amministrativo. Il backend identifica il profilo autenticato e verifica ruolo e titolarità della risorsa per ogni operazione riservata.

### 5.2 Autenticazione e access token JWT

Il login verifica email, password e stato dell’account; le password sono protette tramite Argon2id. In caso di successo emette un access token JWT firmato, valido 15 minuti, con claim sub, role, iss, aud, iat ed exp. Next.js conserva l’access token in memoria e lo trasmette alle API riservate con Authorization: Bearer. Le guard NestJS ne verificano firma, scadenza, issuer, audience e autorizzazioni senza interrogare auth_sessions ad ogni richiesta.

### 5.3 Rinnovo, persistenza e revoca

Il login rilascia anche un refresh token opaco e casuale, valido sette giorni, conservato nel cookie HttpOnly mf_refresh con SameSite=Lax, Path=/api/v1/auth e Secure su HTTPS. PostgreSQL conserva solo l’hash SHA-256 del token in auth_sessions, con utente, scadenza, rotazione e revoca. Gli hash sostituiti sono registrati in refresh_token_history con session_id, token_hash e rotated_at. Il refresh token non è un JWT: la sua validità dipende dalla verifica della sessione lato server.

POST /auth/refresh verifica token, sessione e stato dell’utente e ruota il refresh token in transazione, emettendo un nuovo access JWT. Il riutilizzo di un token sostituito comporta il rifiuto della richiesta e la revoca della sessione; il logout revoca la sessione e cancella il cookie. La revoca impedisce ulteriori rinnovi, ma un access JWT già emesso resta valido fino alla propria scadenza, salvo verifiche ulteriori.

### 5.4 Sicurezza e protezione degli endpoint

Le API dell’area personale e del backoffice applicano controlli RBAC e, per le prenotazioni, verifiche di proprietà sul server. Il backend valida gli input e limita i tentativi di login; refresh e logout verificano l’origine della richiesta per ridurre il rischio CSRF associato al cookie. I segreti di firma sono configurati tramite ambiente e non vengono archiviati nel repository.

| **Operazione**                            | **VISITOR**       | **OPERATOR**      | **ADMIN** |
|-------------------------------------------|-------------------|-------------------|-----------|
| Catalogo pubblico                         | Sì                | Sì                | Sì        |
| Consultazione visite, fasce e occupazione | No                | Sì (sola lettura) | Sì        |
| Prenotazioni proprie / QR                 | Sì (solo proprie) | No                | No        |
| Ricerca e check-in                        | No                | Sì                | Sì        |
| Configurazione visite/fasce               | No                | No                | Sì        |
| Dashboard                                 | No                | No                | Sì        |

## 6. Stati ed eventi di dominio

Le FSM rappresentano l’evoluzione delle entità per le quali lo stato determina l’ammissibilità delle operazioni: prenotazioni, visite, fasce e sessioni. Ogni transizione è associata a un evento di dominio e alle relative precondizioni; un evento non ammesso lascia invariato lo stato persistito. Le transizioni effettive della prenotazione sono registrate in booking_events, senza introdurre un sistema di messaggistica asincrona.

![FSM-01 — Figura FSM-01 – Prenotazione: CONFIRMED, CANCELLED, CHECKED_IN.](../diagrams/05_fsm_booking.png)

Figura FSM-01 – Prenotazione: CONFIRMED, CANCELLED, CHECKED_IN.

Booking: BOOKING_CREATED inizializza CONFIRMED; BOOKING_CANCELLED e CHECK_IN_CONFIRMED producono rispettivamente CANCELLED e CHECKED_IN. Entrambi sono stati terminali. Limiti temporali, capienza e titolarità sono guardie applicative, non nuovi stati.

![FSM-02 — Figura FSM-02 – Tipologia di visita: DRAFT, PUBLISHED, ARCHIVED.](../diagrams/06_fsm_visit.png)

Figura FSM-02 – Tipologia di visita: DRAFT, PUBLISHED, ARCHIVED.

VisitType: DRAFT precede PUBLISHED; solo PUBLISHED è visibile nel catalogo. ARCHIVED impedisce nuove prenotazioni, senza invalidare quelle già confermate.

![FSM-03 — Figura FSM-03 – Fascia oraria: OPEN, CLOSED, CANCELLED.](../diagrams/07_fsm_slot.png)

Figura FSM-03 – Fascia oraria: OPEN, CLOSED, CANCELLED.

VisitSlot: OPEN consente prenotazioni se la visita è pubblicata; CLOSED blocca nuove prenotazioni. CANCELLED è terminale ed è consentito soltanto in assenza di prenotazioni valide.

![FSM-04 — Figura FSM-04 – Sessione: ACTIVE, REVOKED, EXPIRED.](../diagrams/08_fsm_session.png)

Figura FSM-04 – Sessione: ACTIVE, REVOKED, EXPIRED.

AuthSession: la rotazione mantiene ACTIVE; il logout e il riutilizzo del token conducono a REVOKED, mentre EXPIRED deriva dalla scadenza. La FSM della sessione governa i rinnovi, non la validità retroattiva degli access JWT già rilasciati.

## 7. Processi e Activity Diagram

Gli Activity Diagram rappresentano le decisioni funzionali e i percorsi alternativi. Gli accorpamenti rispecchiano flussi unitari: ACT-02 collega la consultazione delle fasce alla prenotazione, ACT-03 riunisce le operazioni dell’area personale e ACT-04 descrive la consultazione operativa e il controllo degli accessi. ACT-06 approfondisce il criterio di suggerimento delle fasce utilizzato in ACT-02 e non introduce un ulteriore caso d’uso. La gestione delle visite comprende il periodo di disponibilità e le fasce associate, senza prevedere un diagramma distinto per ogni operazione elementare.

### 7.1 Registrazione e autenticazione

La registrazione crea un profilo VISITOR dopo i controlli sulle credenziali e sull’unicità dell’email. L’accesso emette un access JWT e inizializza una sessione di rinnovo con refresh token opaco; gli errori di autenticazione non rivelano la validità dei singoli identificativi.

![ACT-01 — ACT-01 · UC-08](../diagrams/09_flow_account.png)

ACT-01 · UC-08

### 7.2 Catalogo e prenotazione

Il flusso parte dalla selezione di una visita (UC-01) e dalla visualizzazione delle fasce future. Dopo aver indicato i partecipanti, il visitatore può scegliere una fascia consigliata oppure un’altra compatibile; l’autenticazione è richiesta alla conferma (UC-02). Un esito negativo della verifica di capienza interrompe la prenotazione senza impegnare posti.

![ACT-02 — ACT-02 · UC-01, UC-02](../diagrams/10_flow_booking.png)

ACT-02 · UC-01, UC-02

### 7.3 Area personale

L’elenco e lo storico (UC-09) costituiscono l’accesso comune al dettaglio della prenotazione. Da qui il visitatore recupera il QR (UC-07) oppure annulla una prenotazione ammissibile (UC-03).

![ACT-03 — ACT-03 · UC-03, UC-07, UC-09](../diagrams/11_flow_personal.png)

ACT-03 · UC-03, UC-07, UC-09

### 7.4 Controllo accessi

Il QR code è un titolo di accesso, non una credenziale per le API: contiene un riferimento autenticato mediante HMAC-SHA256, senza dati personali. L’operatore può consultare in sola lettura visite, fasce e occupazione prevista; per eseguire il check-in utilizza la scansione del QR oppure ricerca manualmente una prenotazione. Entrambi i percorsi convergono nella verifica di stato, finestra temporale e assenza di ingressi precedenti. Dopo la conferma il backend rivalida le condizioni in transazione e impedisce registrazioni duplicate.

![ACT-04 — ACT-04 · UC-05](../diagrams/12_flow_checkin.png)

ACT-04 · UC-05

### 7.5 Amministrazione visite e fasce

Nel backoffice l’amministratore apre una visita per modificarne i dati, pubblicarla o archiviarla, e accede all’elenco delle fasce associate. Ogni fascia viene configurata all’interno del periodo disponibile della visita, con fine calcolata dalla durata. Le modifiche che renderebbero incompatibili le fasce o inciderebbero sulle prenotazioni sono rifiutate.

![ACT-05 — ACT-05 · UC-04](../diagrams/13_flow_admin.png)

ACT-05 · UC-04

### 7.6 Suggerimento delle fasce

La consultazione iniziale presenta le fasce future con posti residui. Dopo che il visitatore indica il numero di partecipanti, il sistema filtra le fasce ammissibili e ordina quelle consigliate per occupazione prevista; l’interfaccia espone tale risultato come «Fasce consigliate», senza presentare la denominazione tecnica del motore.

![ACT-06 — ACT-06 · UC-01 (dettaglio Smart Booking)](../diagrams/14_flow_smartbooking.png)

ACT-06 · UC-01 (dettaglio Smart Booking)

### 7.7 Dashboard

La selezione di un periodo e, facoltativamente, di una visita determina aggregazioni coerenti per KPI e visualizzazioni: un grafico a torta ripartisce i partecipanti per visita, un grafico di andamento confronta prenotati e ingressi per giornata e un grafico a barre rappresenta l’occupazione delle fasce. La stessa base dati alimenta numeri e grafici; in assenza di risultati sono restituite serie vuote.

![ACT-07 — ACT-07 · UC-06](../diagrams/14b_flow_dashboard.png)

ACT-07 · UC-06

## 8. Sequence Diagram

I Sequence Diagram specificano l’ordine delle chiamate e i confini transazionali nei flussi più sensibili. Non ripetono gli Activity Diagram: documentano invece la relazione temporale fra browser, controller, servizi e database.

### 8.1 Rinnovo dell’access token e rotazione del refresh token

SEQ-01 supporta UC-08 e descrive il rinnovo dell’autenticazione. Il backend individua la sessione, verifica l’hash del refresh token opaco, lo ruota all’interno di una transazione e rilascia un nuovo access JWT. Un token già sostituito non è riutilizzabile.

![SEQ-01 — Figura SEQ-01 – Rinnovo dell’access JWT e rotazione del refresh token opaco.](../diagrams/15_seq_refresh.png)

Figura SEQ-01 – Rinnovo dell’access JWT e rotazione del refresh token opaco.

### 8.2 Prenotazioni concorrenti

SEQ-02 supporta UC-02. La transazione acquisisce il lock sulla fascia, calcola i posti impegnati e salva la prenotazione solo se residuano i posti richiesti. Le richieste concorrenti non possono superare la capienza.

![SEQ-02 — Figura SEQ-02 – Creazione atomica della prenotazione.](../diagrams/16_seq_booking.png)

Figura SEQ-02 – Creazione atomica della prenotazione.

### 8.3 Convalida del check-in

SEQ-03 supporta UC-05 illustrando il percorso con QR: il backend ne verifica la validità prima che l’operatore confermi l’ingresso e ripete i controlli in transazione. Nel percorso manuale la prenotazione è individuata tramite API-017, mentre la registrazione atomica avviene attraverso la medesima API-020.

![SEQ-03 — Figura SEQ-03 – Check-in atomico con controllo del QR.](../diagrams/17_seq_checkin.png)

Figura SEQ-03 – Check-in atomico con controllo del QR.

## 9. Contratti API e OpenAPI

L’interfaccia HTTP è versionata sotto /api/v1. Ogni operazione possiede un identificatore stabile API-xxx, esposto nella specifica OpenAPI e nella documentazione Swagger. Il catalogo riporta metodo, route, tipo di richiesta e risposta, autorizzazioni e caso d’uso; schemi, esempi JSON e codici di errore sono definiti nel contratto allegato openapi.yaml, versione 1.5.2. La consultazione operativa utilizza le API-011 e API-014 anche per OPERATOR senza esporre le operazioni di modifica. La risposta SlotAdmin contiene capacity e reservedSeats, da cui derivano posti residui e percentuale di occupazione; le altre API conservano contratti e identificativi esistenti.

| **ID**  | **Metodo e route**               | **Request → Response**                                                      | **Accesso; UC**                     |
|---------|----------------------------------|-----------------------------------------------------------------------------|-------------------------------------|
| API-001 | GET /public/visits               | path/query → VisitListResponse                                              | PUBLIC; UC-01                       |
| API-002 | GET /public/visits/{id}          | path/query → VisitPublic                                                    | PUBLIC; UC-01                       |
| API-003 | GET /public/visits/{id}/slots    | query facoltative: date, participants, preferredTime → array SlotAvailability              | PUBLIC; UC-01                       |
| API-004 | POST /me/bookings                | CreateBookingRequest → BookingDetail                                        | VISITOR; UC-02                      |
| API-007 | POST /auth/login                 | LoginRequest → AuthResponse                                                 | PUBLIC; UC-08                       |
| API-008 | POST /auth/refresh               | — → AuthResponse                                                            | COOKIE; UC-08                       |
| API-009 | POST /auth/logout                | — → 204/empty                                                               | COOKIE; UC-08                       |
| API-010 | GET /auth/me                     | path/query → UserProfile                                                    | JWT; UC-08                          |
| API-011 | GET /admin/visits                | path/query → array                                                          | STAFF (sola lettura); UC-05 / UC-04 |
| API-012 | POST /admin/visits               | UpsertVisitRequest → VisitAdmin                                             | ADMIN; UC-04                        |
| API-013 | PATCH /admin/visits/{id}         | UpdateVisitRequest → VisitAdmin                                             | ADMIN; UC-04                        |
| API-014 | GET /admin/slots                 | query: visitTypeId?, from?, to? → array SlotAdmin (capacity, reservedSeats) | STAFF (sola lettura); UC-05 / UC-04 |
| API-015 | POST /admin/slots                | CreateSlotRequest → SlotAdmin                                               | ADMIN; UC-04                        |
| API-016 | PATCH /admin/slots/{id}          | UpdateSlotRequest → SlotAdmin                                               | ADMIN; UC-04                        |
| API-017 | GET /admin/bookings              | query from, to, reference, status, slotId, page, pageSize → PagedBookings                                                  | STAFF; UC-05                        |
| API-018 | POST /admin/bookings/{id}/cancel | path/query → BookingDetail                                                  | STAFF; UC-05                        |
| API-019 | POST /admin/qr/resolve           | QrResolveRequest → QrResolution                                             | STAFF; UC-05                        |
| API-020 | POST /admin/check-ins            | CheckInRequest → CheckInDetail                                              | STAFF; UC-05                        |
| API-021 | GET /admin/dashboard             | query: from, to, visitTypeId? → DashboardResponse (KPI + serie)             | ADMIN; UC-06                        |
| API-022 | GET /health/ready                | path/query → HealthStatus                                                   | PUBLIC; —                           |
| API-023 | GET /me/bookings                 | query from, to, reference, status, slotId, page, pageSize → PagedBookings                                                  | VISITOR; UC-09                      |
| API-024 | GET /me/bookings/{id}            | path/query → BookingDetail                                                  | VISITOR; UC-09                      |
| API-025 | GET /me/bookings/{id}/qr         | path/query → BookingQr                                                      | VISITOR; UC-07                      |
| API-026 | POST /me/bookings/{id}/cancel    | path/query → BookingDetail                                                  | VISITOR; UC-03                      |
| API-027 | POST /auth/register              | RegisterRequest → UserProfile                                               | PUBLIC; UC-08                       |

Le API riservate richiedono Authorization: Bearer \<accessJwt\>; rinnovo e logout utilizzano il cookie HttpOnly. Le API-011 e API-014 consentono la consultazione a OPERATOR e ADMIN, mentre le API-012/013 e API-015/016 che modificano visite e fasce restano riservate a ADMIN. Gli errori adottano {code, message, requestId, details?} e codici HTTP differenziati: 401 per autenticazione assente o non valida, 403 per autorizzazione insufficiente, 404 per risorsa non accessibile e 409 per conflitti di stato o capienza. Le liste paginate restituiscono {items, page, pageSize, total}.

Swagger UI è prevista in sviluppo su /api/v1/docs e lo schema live su /api/v1/docs/openapi.json. La descrizione è generata da controller e DTO NestJS tramite @nestjs/swagger; i test di contratto verificano la conformità alla specifica OpenAPI versionata, così che documentazione interattiva e implementazione rimangano allineate.

## 10. Distribuzione e scelte tecnologiche

Il runtime comprende tre container: Next.js, NestJS e PostgreSQL con volume persistente. Docker Compose definisce rete privata, healthcheck, configurazione esterna e dipendenze di avvio. Next.js costituisce il punto di ingresso e inoltra /api/v1 al backend; PostgreSQL non è esposto pubblicamente. L’assenza di servizi proprietari rende l’applicazione eseguibile localmente o su host compatibili con Docker, conservando invariati i contratti applicativi.

| **Componente**     | **Tecnologia**                | **Motivazione**                                                      |
|--------------------|-------------------------------|----------------------------------------------------------------------|
| UI web             | Next.js / React / TypeScript  | Routing, componenti riutilizzabili, area pubblica e area riservata.  |
| API                | NestJS / TypeScript           | Organizzazione per moduli, guard JWT/RBAC, validazione DTO, Swagger. |
| Persistenza        | PostgreSQL / Prisma           | Relazioni e transazioni; schema e migration versionati.              |
| Containerizzazione | Docker / Compose              | Avvio riproducibile, portabilità e isolamento dei servizi.           |
| Test               | Jest / Supertest / Playwright | Test unitari, integrazione API ed end-to-end browser.                |

Il repository comprende frontend/, backend/, database/, docs/ e compose.yaml. Migration e seed inizializzano schema, account interni e un calendario dimostrativo completo di fasce per ciascuna visita di esempio. Password iniziali e chiavi JWT/HMAC provengono dall’ambiente, non dal codice. Immagini, variabili di configurazione e persistenza restano separabili per agevolare avvio locale e portabilità. Il README documenta anche healthcheck e accesso a Swagger, senza esporre collegamenti tecnici nella landing applicativa.

## 11. Verifica e criteri di completamento

La verifica copre tre livelli complementari: test unitari per FSM, suggerimento delle fasce e regole di capienza; test di integrazione per API, database e JWT; test end-to-end sui percorsi di visitatore, operatore e amministratore. I TA-01–TA-20 dell’Analisi Funzionale v1.7 definiscono gli esiti di accettazione, inclusa la consultazione delle fasce da parte dell’operatore senza autorizzazioni di modifica. Si verificano inoltre coerenza tra periodo e durata delle fasce, navigazione per ruolo e aggregazioni utilizzate dai grafici. Gli esiti reali e le evidenze visive vengono documentati durante l’implementazione.

| **Area**           | **Controllo prioritario**                                                                                 | **Riferimenti**                |
|--------------------|-----------------------------------------------------------------------------------------------------------|--------------------------------|
| Accesso e privacy  | JWT, rinnovo/revoca, ruolo, proprietà della prenotazione                                                  | UC-08, UC-09; TA-03–04, 07, 18 |
| Prenotazione       | Disponibilità, capienza, concorrenza, annullamento                                                        | UC-01–03; TA-01–02, 05–06, 08  |
| Controllo ingressi | QR e ricerca manuale, finestra temporale, doppio check-in, consultazione fasce e permessi di sola lettura | UC-05, UC-07; TA-10–14, 19–20  |
| Configurazione     | Pubblicazione, capienza minima, ruoli                                                                     | UC-04; TA-15–16                |
| Indicatori         | Aggregazioni da prenotazioni e ingressi                                                                   | UC-06; TA-17                   |

Il prototipo è completo quando i processi definiti nell’analisi funzionale risultano eseguibili tramite interfaccia e API, con vincoli di persistenza, controlli di sicurezza, Swagger operativo in sviluppo e avvio mediante Docker Compose. Gli esiti reali dei test e le criticità emerse saranno documentati dopo l’implementazione e costituiscono la base della valutazione conclusiva.

### Nota di distribuzione HTTPS locale

Docker Compose pubblica soltanto il gateway Caddy sul loopback dell’host. Il browser usa `https://localhost:<APP_PORT>` per il portale e per le API sotto `/api/v1`. Caddy termina TLS e inoltra le richieste a Next.js. Next.js inoltra le chiamate API a NestJS sulla rete privata di Compose via HTTP. Il backend usa l’origine HTTPS esatta e imposta il cookie di rinnovo con l’attributo `Secure`. La CA locale è conservata nel volume `gateway_data`. Le istruzioni per verificarla e configurare il browser sono nel [README](../../README.md#indirizzi-locali).

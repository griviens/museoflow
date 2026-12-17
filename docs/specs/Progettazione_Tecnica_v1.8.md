# MuseoFlow – Progettazione Tecnica v1.8

> Trascrizione di consultazione per sviluppo. In caso di differenze fa fede il DOCX approvato.

MUSEOFLOW

PROGETTAZIONE TECNICA

Architettura, modello dati, processi, API e distribuzione

Versione 1.7  |  15 dicembre 2026

Baseline funzionale: MuseoFlow – Analisi Funzionale v1.5

Corso: Informatica per le Aziende Digitali (L-31)

Traccia 22 – Digitalizzazione dei processi di un’impresa culturale

## 1. Oggetto e tracciabilità

MuseoFlow realizza il processo di pubblicazione delle visite, prenotazione, emissione del titolo di accesso, check-in e monitoraggio dell’affluenza definito nell’Analisi Funzionale v1.5. La presente specifica individua componenti software, modelli di dominio e interfacce che implementano i nove casi d’uso UC-01–UC-09, mantenendo corrispondenza con requisiti (RF), regole di business (RB) e test di accettazione (TA).

La matrice seguente è il raccordo fra analisi e progettazione. Gli Activity Diagram che coprono più casi d’uso rappresentano un unico processo operativo con diramazioni esplicite; le sequenze descrivono soltanto i punti di integrazione tecnicamente critici. Gli ID sono stabili e riportati nei sorgenti dei diagrammi e nei test.

| UC | Requisiti | Diagrammi | API | Test |
| --- | --- | --- | --- | --- |
| UC-01 | RF-01–05 | ACT-02, ACT-06 | API-001–003 | TA-01–02 |
| UC-02 | RF-06–08, 19–20 | ACT-02; SEQ-02; FSM-01 | API-004 | TA-05–06 |
| UC-03 | RF-09, 26 | ACT-03; FSM-01 | API-026 | TA-07–08 |
| UC-04 | RF-11–13 | ACT-05; FSM-02/03 | API-011–016 | TA-15–16 |
| UC-05 | RF-14–16, 22 | ACT-04; SEQ-03; FSM-01 | API-017–020 | TA-11–14, 19 |
| UC-06 | RF-17–18 | ACT-07 | API-021 | TA-17 |
| UC-07 | RF-20–21, 26 | ACT-03 | API-025 | TA-10 |
| UC-08 | RF-10, 23–24 | ACT-01; SEQ-01; FSM-04 | API-007–010, 027 | TA-03–04, 18 |
| UC-09 | RF-25–26 | ACT-03 | API-023–024 | TA-07, 09 |

L’API-022 è un controllo tecnico di disponibilità del servizio e non realizza direttamente un caso d’uso. Le identificazioni API-005 e API-006 sono ritirate per mantenere la stabilità del catalogo. Payload, risposte, errori e autorizzazioni sono specificati nel contratto OpenAPI 1.4.0 incluso negli allegati tecnici.

## 2. Principi e convenzioni

Il backend applicativo è organizzato in moduli funzionali con responsabilità definite: Auth/Users, Visits/Slots, Bookings, SmartBooking, CheckIn e Dashboard. Ogni modulo separa controller HTTP, servizi applicativi e accesso ai dati, mantenendo esplicite le dipendenze verso gli altri domini. Le operazioni critiche su capienza, prenotazioni e ingressi sono transazionali; autenticazione, autorizzazione e verifica della titolarità delle risorse sono applicate nel backend.

| Ambito | Convenzione o pattern |
| --- | --- |
| Identificativi | UC-xx, RF-xx, RB-xx, TA-xx, API-xxx, ACT-xx, SEQ-xx e FSM-xx. |
| Nomenclatura | Classi e DTO in PascalCase; funzioni e proprietà in camelCase; tabelle/colonne SQL in snake_case; stati ed eventi in UPPER_SNAKE_CASE inglese. |
| API | REST con base path /api/v1; request JSON validate tramite DTO; paginazione uniforme e codici HTTP standard. |
| Sicurezza | Autenticazione JWT, RBAC (VISITOR, OPERATOR, ADMIN) e ownership delle prenotazioni. |
| Dati e tempi | UUID come chiavi; timestamp UTC persistiti come timestamptz; rappresentazione ISO 8601. |
| Robustezza | Validazione a livello HTTP, vincoli relazionali, transazioni atomiche e lock sulla fascia prenotabile. |
| Moduli | Controller → Application Service → Repository/ORM; nessuna logica di dominio nel frontend. |

## 3. Architettura applicativa

L’architettura è composta da un frontend Next.js/React, un’API NestJS e un database PostgreSQL. Il browser accede al frontend sullo stesso origin; le chiamate /api/v1 sono inoltrate al backend sulla rete Docker privata. Tale configurazione mantiene il runtime indipendente da servizi proprietari e permette la migrazione mediante immagini container e volume dati.

Figura UC-01 – Use Case Diagram: attori e servizi esposti.

Figura ARC-01 – Component Diagram: moduli e dipendenze applicative.

Next.js gestisce navigazione, pagine pubbliche, area personale e backoffice. NestJS comprende Auth/Users, Visits/Slots, Bookings, SmartBooking, CheckIn e Dashboard. PostgreSQL conserva i dati di dominio, sessioni e registrazioni di ingresso; nessun client accede direttamente al database.

La suddivisione del backend per domini funzionali favorisce coesione interna e riduce l’accoppiamento tra le componenti. L’applicazione è distribuita come un unico servizio NestJS, mentre le interfacce tra moduli costituiscono confini espliciti che consentono di intervenire sulle singole aree applicative e facilitano un’eventuale successiva separazione in servizi autonomi.

Un’architettura a microservizi permetterebbe di scalare in modo indipendente i componenti soggetti a carichi differenti, organizzare rilasci autonomi e circoscrivere l’impatto di alcuni malfunzionamenti. Richiederebbe tuttavia una maggiore complessità di distribuzione e osservabilità, oltre alla gestione delle comunicazioni e della consistenza dei dati tra servizi. Per il contesto analizzato, caratterizzato da volumi ipotizzati contenuti e dall’assenza di esigenze di scalabilità selettiva o rilascio indipendente, questi benefici non giustificano l’adozione immediata di tale modello. La struttura modulare mantiene aperta questa possibilità qualora crescano i carichi, le integrazioni o l’articolazione delle responsabilità applicative.

Figura ARC-02 – Deployment Diagram: tre container e rete applicativa.

## 4. Modello dati e integrità

Il modello relazionale separa catalogo (visit_types), calendario (visit_slots), prenotazioni (bookings), identità (users), sessioni (auth_sessions) e accessi (check_ins). Una visita può avere più fasce; ciascuna prenotazione appartiene a un visitatore registrato e a una singola fascia. La tabella booking_events traccia le transizioni rilevanti, mentre check_ins identifica l’operatore, la modalità di ingresso e l’istante di registrazione.

Figura ER-01 – Modello concettuale/relazionale di MuseoFlow.

| Entità | Vincoli principali |
| --- | --- |
| users | email univoca senza distinzione di maiuscole; role; stato is_active; password hash Argon2id. |
| visit_types / visit_slots | relazione 1:N; stato, capienza positiva, intervallo temporale valido. |
| bookings | FK su users e visit_slots; participants > 0; stato; riferimento pubblico univoco. |
| check_ins | FK booking UNIQUE; FK operatore; una registrazione per prenotazione. |
| auth_sessions | FK utente; hash del refresh token opaco, scadenza, revoca e rotazione. |
| booking_events | storico minimo delle transizioni con tipo evento, autore e timestamp. |

La disponibilità è calcolata sommando i partecipanti delle prenotazioni CONFIRMED e CHECKED_IN; i posti residui non sono memorizzati come dato indipendente. Per creare una prenotazione, il backend acquisisce un lock SELECT ... FOR UPDATE sulla fascia, verifica stato e capienza e registra i dati nella stessa transazione. La variazione di capienza applica il medesimo blocco, evitando conflitti fra amministrazione e prenotazioni concorrenti.

Il check-in aggiorna la prenotazione e inserisce il record di accesso in un’unica transazione; il vincolo UNIQUE su check_ins.booking_id impedisce duplicazioni anche in presenza di richieste simultanee. Chiavi esterne, vincoli CHECK e indici assicurano integrità referenziale, validità degli stati e accesso efficiente a calendario, storico e ricerche operative. Lo schema SQL di riferimento costituisce la base per le migrazioni versionate.

## 5. Identità e controllo accessi

### 5.1 Servizio di identità e profili applicativi

Il modulo Auth/Users di NestJS gestisce le identità applicative senza un provider esterno né federazione. La tabella users contiene credenziali, stato dell’account e ruolo (VISITOR, OPERATOR, ADMIN). I visitatori si registrano autonomamente; gli account interni sono predisposti tramite bootstrap amministrativo. Il backend identifica il profilo autenticato e verifica ruolo e titolarità della risorsa per ogni operazione riservata.

### 5.2 Autenticazione e access token JWT

Il login verifica email, password e stato dell’account; le password sono protette tramite Argon2id. In caso di successo emette un access token JWT firmato, valido 15 minuti, con claim sub, role, iss, aud, iat ed exp. Next.js conserva l’access token in memoria e lo trasmette alle API riservate con Authorization: Bearer. Le guard NestJS ne verificano firma, scadenza, issuer, audience e autorizzazioni senza interrogare auth_sessions ad ogni richiesta.

### 5.3 Rinnovo, persistenza e revoca

Il login rilascia anche un refresh token opaco e casuale, valido sette giorni, conservato nel cookie HttpOnly mf_refresh con SameSite=Lax, Path=/api/v1/auth e Secure su HTTPS. PostgreSQL conserva solo l’hash SHA-256 del token in auth_sessions, con utente, scadenza, rotazione e revoca. Il refresh token non è un JWT: la sua validità dipende dalla verifica della sessione lato server.

POST /auth/refresh verifica token, sessione e stato dell’utente e ruota il refresh token in transazione, emettendo un nuovo access JWT. Il riutilizzo di un token sostituito comporta il rifiuto della richiesta e la revoca della sessione; il logout revoca la sessione e cancella il cookie. La revoca impedisce ulteriori rinnovi, ma un access JWT già emesso resta valido fino alla propria scadenza, salvo verifiche ulteriori.

### 5.4 Sicurezza e protezione degli endpoint

Le API dell’area personale e del backoffice applicano controlli RBAC e, per le prenotazioni, verifiche di proprietà sul server. Il backend valida gli input e limita i tentativi di login; refresh e logout verificano l’origine della richiesta per ridurre il rischio CSRF associato al cookie. I segreti di firma sono configurati tramite ambiente e non vengono archiviati nel repository.

| Operazione | VISITOR | OPERATOR | ADMIN |
| --- | --- | --- | --- |
| Catalogo pubblico | Sì | Sì | Sì |
| Prenotazioni proprie / QR | Sì (solo proprie) | No | No |
| Ricerca e check-in | No | Sì | Sì |
| Configurazione visite/fasce | No | No | Sì |
| Dashboard | No | No | Sì |

## 6. Stati ed eventi di dominio

Le FSM rappresentano l’evoluzione delle entità per le quali lo stato determina l’ammissibilità delle operazioni: prenotazioni, visite, fasce e sessioni. Ogni transizione è associata a un evento di dominio e alle relative precondizioni; un evento non ammesso lascia invariato lo stato persistito. Le transizioni effettive della prenotazione sono registrate in booking_events, senza introdurre un sistema di messaggistica asincrona.

Figura FSM-01 – Prenotazione: CONFIRMED, CANCELLED, CHECKED_IN.

Booking: BOOKING_CREATED inizializza CONFIRMED; BOOKING_CANCELLED e CHECK_IN_CONFIRMED producono rispettivamente CANCELLED e CHECKED_IN. Entrambi sono stati terminali. Limiti temporali, capienza e titolarità sono guardie applicative, non nuovi stati.

Figura FSM-02 – Tipologia di visita: DRAFT, PUBLISHED, ARCHIVED.

VisitType: DRAFT precede PUBLISHED; solo PUBLISHED è visibile nel catalogo. ARCHIVED impedisce nuove prenotazioni, senza invalidare quelle già confermate.

Figura FSM-03 – Fascia oraria: OPEN, CLOSED, CANCELLED.

VisitSlot: OPEN consente prenotazioni se la visita è pubblicata; CLOSED blocca nuove prenotazioni. CANCELLED è terminale ed è consentito soltanto in assenza di prenotazioni valide.

Figura FSM-04 – Sessione: ACTIVE, REVOKED, EXPIRED.

AuthSession: la rotazione mantiene ACTIVE; il logout e il riutilizzo del token conducono a REVOKED, mentre EXPIRED deriva dalla scadenza. La FSM della sessione governa i rinnovi, non la validità retroattiva degli access JWT già rilasciati.

## 7. Processi e Activity Diagram

Gli Activity Diagram rappresentano le decisioni funzionali e i percorsi alternativi. Le associazioni multiple sono intenzionali: ACT-02 attraversa consultazione e prenotazione; ACT-03 descrive le tre operazioni su una prenotazione personale nello stesso punto d’accesso. ACT-06 esplicita il solo criterio di suggerimento utilizzato da ACT-02 e non introduce un ulteriore caso d’uso.

### 7.1 Registrazione e autenticazione

La registrazione crea un profilo VISITOR dopo i controlli sulle credenziali e sull’unicità dell’email. L’accesso emette un access JWT e inizializza una sessione di rinnovo con refresh token opaco; gli errori di autenticazione non rivelano la validità dei singoli identificativi.

ACT-01 · UC-08

### 7.2 Catalogo e prenotazione

Il flusso inizia dalla consultazione pubblica (UC-01) e prosegue con la prenotazione autenticata (UC-02). Un esito negativo di disponibilità interrompe la conferma senza impegnare posti.

ACT-02 · UC-01, UC-02

### 7.3 Area personale

L’elenco e lo storico (UC-09) costituiscono l’accesso comune al dettaglio della prenotazione. Da qui il visitatore recupera il QR (UC-07) oppure annulla una prenotazione ammissibile (UC-03).

ACT-03 · UC-03, UC-07, UC-09

### 7.4 Controllo accessi

Il QR code è un titolo di accesso e non una credenziale per le API. Contiene un riferimento autenticato mediante HMAC-SHA256, senza dati personali. La scansione o la ricerca manuale individuano la prenotazione; il backend verifica firma, stato e finestra temporale. L’operatore conferma l’ingresso e il sistema ripete i controlli nella transazione di check-in, impedendo registrazioni duplicate.

ACT-04 · UC-05

### 7.5 Amministrazione visite e fasce

La configurazione del catalogo e delle fasce applica vincoli su pubblicazione, capienza e prenotazioni esistenti prima della modifica.

ACT-05 · UC-04

### 7.6 Suggerimento delle fasce

Il sistema filtra fasce prenotabili con residuo sufficiente e ordina i risultati secondo il rapporto di occupazione previsto, senza riservare posti. A parità usa la preferenza `preferredTime` (`HH:mm`, ora locale del museo) quando presente, altrimenti `startsAt` crescente e l'ID come spareggio deterministico. Il parametro è facoltativo e mantiene compatibili le richieste API-003 esistenti.

ACT-06 · UC-01 (dettaglio Smart Booking)

### 7.7 Dashboard

La scelta di un intervallo temporale determina l’aggregazione di prenotazioni valide, posti impegnati e ingressi effettivamente registrati.

ACT-07 · UC-06

## 8. Sequence Diagram

I Sequence Diagram specificano l’ordine delle chiamate e i confini transazionali nei flussi più sensibili. Non ripetono gli Activity Diagram: documentano invece la relazione temporale fra browser, controller, servizi e database.

### 8.1 Rinnovo dell’access token e rotazione del refresh token

SEQ-01 supporta UC-08 e descrive il rinnovo dell’autenticazione. Il backend individua la sessione, verifica l’hash del refresh token opaco, lo ruota all’interno di una transazione e rilascia un nuovo access JWT. Un token già sostituito non è riutilizzabile.

Figura SEQ-01 – Rinnovo dell’access JWT e rotazione del refresh token opaco.

### 8.2 Prenotazioni concorrenti

SEQ-02 supporta UC-02. La transazione acquisisce il lock sulla fascia, calcola i posti impegnati e salva la prenotazione solo se residuano i posti richiesti. Le richieste concorrenti non possono superare la capienza.

Figura SEQ-02 – Creazione atomica della prenotazione.

### 8.3 Convalida del check-in

SEQ-03 supporta UC-05. La risoluzione del QR precede la conferma da parte dell’operatore; al check-in il backend rivalida le condizioni in transazione e inserisce un unico record check_ins.

Figura SEQ-03 – Check-in atomico con controllo del QR.

## 9. Contratti API e OpenAPI

L’interfaccia HTTP è versionata sotto /api/v1. Ogni operazione possiede un identificatore stabile API-xxx, esposto nella specifica OpenAPI e nella documentazione Swagger. Il catalogo riporta metodo, route, tipo di richiesta e risposta, autorizzazioni e caso d’uso; schemi, esempi JSON e codici di errore per singola operazione sono definiti nel contratto allegato openapi.yaml, versione 1.4.0. Questa separazione evita duplicazioni e mantiene un’unica specifica verificabile.

| ID | Metodo e route | Request → Response | Accesso; UC |
| --- | --- | --- | --- |
| API-001 | GET /public/visits | path/query → VisitListResponse | PUBLIC; UC-01 |
| API-002 | GET /public/visits/{id} | path/query → VisitPublic | PUBLIC; UC-01 |
| API-003 | GET /public/visits/{id}/slots | path/query → array | PUBLIC; UC-01 |
| API-004 | POST /me/bookings | CreateBookingRequest → BookingDetail | VISITOR; UC-02 |
| API-007 | POST /auth/login | LoginRequest → AuthResponse | PUBLIC; UC-08 |
| API-008 | POST /auth/refresh | — → AuthResponse | COOKIE; UC-08 |
| API-009 | POST /auth/logout | — → 204/empty | COOKIE; UC-08 |
| API-010 | GET /auth/me | path/query → UserProfile | JWT; UC-08 |
| API-011 | GET /admin/visits | path/query → array | ADMIN; UC-04 |
| API-012 | POST /admin/visits | UpsertVisitRequest → VisitAdmin | ADMIN; UC-04 |
| API-013 | PATCH /admin/visits/{id} | UpdateVisitRequest → VisitAdmin | ADMIN; UC-04 |
| API-014 | GET /admin/slots | path/query → array | ADMIN; UC-04 |
| API-015 | POST /admin/slots | CreateSlotRequest → SlotAdmin | ADMIN; UC-04 |
| API-016 | PATCH /admin/slots/{id} | UpdateSlotRequest → SlotAdmin | ADMIN; UC-04 |
| API-017 | GET /admin/bookings | path/query → PagedBookings | STAFF; UC-05 |
| API-018 | POST /admin/bookings/{id}/cancel | path/query → BookingDetail | STAFF; UC-05 |
| API-019 | POST /admin/qr/resolve | QrResolveRequest → QrResolution | STAFF; UC-05 |
| API-020 | POST /admin/check-ins | CheckInRequest → CheckInDetail | STAFF; UC-05 |
| API-021 | GET /admin/dashboard | path/query → DashboardResponse | ADMIN; UC-06 |
| API-022 | GET /health/ready | path/query → HealthStatus | PUBLIC; — |
| API-023 | GET /me/bookings | path/query → PagedBookings | VISITOR; UC-09 |
| API-024 | GET /me/bookings/{id} | path/query → BookingDetail | VISITOR; UC-09 |
| API-025 | GET /me/bookings/{id}/qr | path/query → BookingQr | VISITOR; UC-07 |
| API-026 | POST /me/bookings/{id}/cancel | path/query → BookingDetail | VISITOR; UC-03 |
| API-027 | POST /auth/register | RegisterRequest → UserProfile | PUBLIC; UC-08 |

Le API riservate richiedono Authorization: Bearer <accessJwt>; rinnovo e logout utilizzano il cookie HttpOnly. Gli errori adottano {code, message, requestId, details?} e codici HTTP differenziati: 401 per autenticazione assente o non valida, 403 per autorizzazione insufficiente, 404 per risorsa non accessibile e 409 per conflitti di stato o capienza. Le liste paginate restituiscono {items, page, pageSize, total}.

Swagger UI è prevista in sviluppo su /api/v1/docs e lo schema live su /api/v1/docs/openapi.json. La descrizione è generata da controller e DTO NestJS tramite @nestjs/swagger; i test di contratto verificano la conformità alla specifica OpenAPI versionata, così che documentazione interattiva e implementazione rimangano allineate.

## 10. Distribuzione e scelte tecnologiche

Il runtime comprende tre container: Next.js, NestJS e PostgreSQL con volume persistente. Docker Compose definisce rete privata, healthcheck, configurazione esterna e dipendenze di avvio. Next.js costituisce il punto di ingresso e inoltra /api/v1 al backend; PostgreSQL non è esposto pubblicamente. L’assenza di servizi proprietari rende l’applicazione eseguibile localmente o su host compatibili con Docker, conservando invariati i contratti applicativi.

| Componente | Tecnologia | Motivazione |
| --- | --- | --- |
| UI web | Next.js / React / TypeScript | Routing, componenti riutilizzabili, area pubblica e area riservata. |
| API | NestJS / TypeScript | Organizzazione per moduli, guard JWT/RBAC, validazione DTO, Swagger. |
| Persistenza | PostgreSQL / Prisma | Relazioni e transazioni; schema e migration versionati. |
| Containerizzazione | Docker / Compose | Avvio riproducibile, portabilità e isolamento dei servizi. |
| Test | Jest / Supertest / Playwright | Test unitari, integrazione API ed end-to-end browser. |

Il repository comprende frontend/, backend/, database/, docs/ e compose.yaml. Migration e seed inizializzano schema e account interni; password iniziali e chiavi di firma JWT/HMAC provengono dall’ambiente, non dal codice. Immagini, variabili di configurazione e persistenza separata dai container rendono il deploy riproducibile; backup e politiche di esercizio restano responsabilità dell’ambiente di destinazione.

## 11. Verifica e criteri di completamento

La verifica copre tre livelli complementari: test unitari per FSM, Smart Booking e regole di capienza; test di integrazione per API, database e JWT; test end-to-end sui percorsi di visitatore, operatore e amministratore. I TA-01–TA-19 dell’Analisi Funzionale v1.5 definiscono gli scenari e gli esiti attesi, precisando gli attori e i requisiti funzionali verificati. Durante il collaudo sono documentate precondizioni, dati di prova, esito ed evidenze, inclusi casi negativi e richieste concorrenti.

| Area | Controllo prioritario | Riferimenti |
| --- | --- | --- |
| Accesso e privacy | JWT, rinnovo/revoca, ruolo, proprietà della prenotazione | UC-08, UC-09; TA-03–04, 07, 18 |
| Prenotazione | Disponibilità, capienza, concorrenza, annullamento | UC-01–03; TA-01–02, 05–06, 08 |
| Controllo ingressi | Firma QR, finestra temporale, doppio check-in | UC-05, UC-07; TA-10–14, 19 |
| Configurazione | Pubblicazione, capienza minima, ruoli | UC-04; TA-15–16 |
| Indicatori | Aggregazioni da prenotazioni e ingressi | UC-06; TA-17 |

Il prototipo è completo quando i processi definiti nell’analisi funzionale risultano eseguibili tramite interfaccia e API, con vincoli di persistenza, controlli di sicurezza, Swagger operativo in sviluppo e avvio mediante Docker Compose. Gli esiti reali dei test e le criticità emerse saranno documentati dopo l’implementazione e costituiscono la base della valutazione conclusiva.


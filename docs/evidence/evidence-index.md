# Evidenze browser

Le acquisizioni sotto riportate usano dati sintetici. Le esecuzioni del 17/12/2026 sono state effettuate con Playwright e Google Chrome headless contro Docker Compose locale. Le schermate del 16/12/2026 provengono dalle esecuzioni degli incrementi 4–5.

| File | UC | RF | TA | Scenario verificato | Esito | Modalità / data |
|---|---|---|---|---|---|---|
| `screenshots/UC-07_qr-visitor.png` | UC-07 | RF-20, RF-21 | TA-05, TA-10 | VISITOR apre i dettagli e mostra QR firmato della propria prenotazione, senza PII nel payload. | Superato | Playwright, Chrome headless / 17-12-2026 |
| `screenshots/UC-05_qr-resolution.png` | UC-05 | RF-22 | TA-10, TA-11 | OPERATOR risolve payload e vede dati minimi e azione di conferma. | Superato | Playwright, Chrome headless / 17-12-2026 |
| `screenshots/UC-05_checkin-confirmed.png` | UC-05 | RF-14–16, RF-22, RF-26 | TA-12–14, TA-19 | Conferma check-in, feedback e stato CHECKED_IN nella ricerca manuale. | Superato | Playwright, Chrome headless / 17-12-2026 |
| `screenshots/UC-01_smart-booking.png` | UC-01 | RF-02–05 | TA-02 | Ricerca per data, partecipanti e orario preferito; suggerimento ordinato e scelta libera. | Superato | Playwright, Chrome headless / 17-12-2026 |
| `screenshots/UC-06_dashboard-desktop.png` | UC-06 | RF-17–18 | TA-17 | Dashboard ADMIN desktop, periodo, KPI e occupazione fasce. | Superato | Playwright, Chrome headless / 17-12-2026 |
| `screenshots/UC-06_dashboard-mobile.png` | UC-06 | RF-17–18 | TA-17 | Dashboard responsive con viewport 390 px. | Superato | Playwright, Chrome headless / 17-12-2026 |
| `screenshots/UC-04_admin-catalog.png` | UC-04 | RF-11–13 | TA-15, TA-16 | ADMIN crea e pubblica visita, crea fascia e la chiude dal backoffice. | Superato | Playwright, Chrome headless / 17-12-2026 |
| `screenshots/UC-06_dashboard-hardening.png` | UC-06 | RF-17–18 | TA-17 | Dashboard ADMIN caricata dopo il flusso di gestione catalogo. | Superato | Playwright, Chrome headless / 17-12-2026 |

Le acquisizioni di UC-05/07 sono state rigenerate nel collaudo Incremento 6. Per il flusso operatore, il test Playwright inserisce il payload come alternativa manuale alla camera; la scansione camera dipende da periferica e permesso browser. Le verifiche browser automatizzate non sostituiscono il controllo visivo interattivo su dispositivi reali.

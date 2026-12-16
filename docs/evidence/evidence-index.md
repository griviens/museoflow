# Evidenze browser — Incremento 4

Acquisizione automatizzata con Playwright e Google Chrome headless, su Compose locale, il 16/12/2026. Dati di prova sintetici.

| File | UC | RF | TA | Scenario verificato | Esito |
|---|---|---|---|---|---|
| `screenshots/UC-07_qr-visitor.png` | UC-07 | RF-20, RF-21 | TA-05 (verifica QR), TA-19 | VISITOR autenticato apre i dettagli e mostra/stampa il QR firmato della propria prenotazione; il payload non contiene PII. | Superato |
| `screenshots/UC-05_qr-resolution.png` | UC-05 | RF-22 | TA-10, TA-11 | OPERATOR risolve il payload e visualizza dati minimi, partecipanti e pulsante di conferma. | Superato |
| `screenshots/UC-05_checkin-confirmed.png` | UC-05 | RF-14–16, RF-22, RF-26 | TA-12, TA-13, TA-14, TA-19 | Conferma check-in e feedback positivo; la prenotazione appare `CHECKED_IN` nella ricerca manuale. | Superato |

I passaggi camera sono disponibili con `BarcodeDetector`; il test automatizzato inserisce il payload come alternativa manuale perché l’acquisizione camera richiede una periferica e un permesso browser.

# Deep Work — Piano di sviluppo

App per la concentrazione basata su sessioni a tempo (Pomodoro e varianti).
**Principi:** minimalista · privata (zero account, zero backend, zero tracking) · offline-first · installabile (PWA).

## Stack

| Area        | Scelta                                                                        | Note                                 |
| ----------- | ----------------------------------------------------------------------------- | ------------------------------------ |
| Framework   | Angular (ultima stabile), standalone components                               | Niente NgModule                      |
| Stato       | Angular **Signals**                                                           | Niente NgRx: l'app è piccola         |
| Stile       | CSS/SCSS con custom properties                                                | Temi chiaro/scuro via variabili      |
| Persistenza | **IndexedDB** (via `idb`) per le sessioni, `localStorage` per le impostazioni | Tutto locale                         |
| PWA         | `@angular/pwa` (service worker + manifest)                                    | Installabile e offline               |
| Timer       | Basato su timestamp (`Date.now()`), non su `setInterval` che si accumula      | Resiste a tab in background          |
| Test        | Vitest/Jasmine per unit, Playwright per e2e                                   | Dipende dal default dell'Angular CLI |
| Deploy      | GitHub Pages o Netlify (statico)                                              | Nessun server                        |

## Decisioni architetturali

- **Nessun backend.** I dati non lasciano mai il dispositivo. Export/import JSON per backup.
- **Timer a timestamp:** si salva `endsAt`; il tempo rimanente si calcola sempre da `endsAt - now`. Così sopravvive a throttling dei tab, sleep e ricarica pagina.
- **Struttura per feature:** `core/` (servizi singleton), `features/` (timer, stats, settings), `shared/` (UI riusabile).
- **Nessuna gamification invadente:** niente streak punitive o colpevolizzanti.

## Struttura cartelle prevista

```
src/app/
  core/        storage, timer-engine, notifications, audio
  features/
    timer/     schermata principale
    stats/     statistiche
    settings/  preferenze, export/import
  shared/      componenti UI, pipe
```

---

## Roadmap

Ogni fase è consegnabile da sola. Spunta le caselle man mano.

### Fase 0 — Setup progetto

- [x] 0.1 Generare il progetto Angular (standalone, SCSS, routing) nella cartella `deep-work`
- [x] 0.2 Configurare lint, formattazione (Prettier) e `.editorconfig`
- [x] 0.3 Creare la struttura cartelle `core/features/shared`
- [x] 0.4 Aggiungere `.gitignore`, README minimale e primo commit
- [x] 0.5 Impostare il design system base: variabili CSS (colori, spaziature, tipografia), tema chiaro/scuro

### Fase 1 — Motore del timer (cuore dell'app)

- [x] 1.1 `TimerEngine` (servizio con Signals): stati `idle | running | paused | break | finished`
- [x] 1.2 Calcolo basato su timestamp, con test unitari (pausa, ripresa, tab in background, ricarica)
- [x] 1.3 Modello dei preset: 25/5, 50/10, 90/20 e personalizzato
- [x] 1.4 Ciclo lavoro → pausa breve → (ogni N cicli) pausa lunga
- [x] 1.5 Persistenza dello stato attivo, così una ricarica non perde la sessione

### Fase 2 — UI del timer (MVP visibile)

- [x] 2.1 Schermata principale: timer grande, start/pausa/stop
- [x] 2.2 Selettore preset
- [x] 2.3 Anello/barra di progresso
- [x] 2.4 Titolo della scheda aggiornato (`12:34 · Focus`) per vedere il tempo da altri tab
- [x] 2.5 Modalità schermo intero / zen
- [x] 2.6 Scorciatoie da tastiera (spazio = start/pausa)
- [x] 2.7 Accessibilità: ARIA live per il timer, contrasto, focus visibile, `prefers-reduced-motion`

> **Traguardo MVP-0:** timer funzionante e usabile.

### Fase 3 — Intenzione e parcheggio pensieri

- [x] 3.1 Campo "Cosa voglio ottenere in questa sessione?" prima di iniziare
- [x] 3.2 "Parcheggio pensieri": input rapido durante la sessione (scorciatoia), senza uscire dal flusso
- [x] 3.3 Schermata di fine sessione: valutazione rapida (1–3) + revisione dei pensieri parcheggiati
- [x] 3.4 Registro interruzioni: pulsante "mi sono distratto" (conteggio)

### Fase 4 — Notifiche e audio

- [x] 4.1 Suono di fine sessione (configurabile, volume)
- [x] 4.2 Notifiche web (con richiesta permesso gentile, solo al primo avvio sessione)
- [x] 4.3 Suoni ambientali (rumore bianco/marrone, pioggia) generati o file leggeri in loop
- [x] 4.4 Wake Lock API per evitare lo spegnimento schermo durante la sessione
- [x] 4.5 Verificare il comportamento audio con tab in background
  - Verificato su Chrome (headless, CDP) con tab in background: il timer completa entro ~0,2 s dalla scadenza, anche dopo 6,5 min.
  - L'orologio audio resta allineato per ~1 min, poi può restare indietro fino a ~14 s in 7 min: il suono programmato in anticipo non è affidabile da solo, e `completeChime()` lo recupera alla scadenza.
  - Da verificare a mano su dispositivo reale (Safari/iOS, Firefox, audio di sistema): non coperto dal test automatico.

### Fase 5 — Persistenza e statistiche

- [ ] 5.1 Wrapper IndexedDB: salvataggio di ogni sessione (durata, obiettivo, valutazione, interruzioni)
- [ ] 5.2 Pagina statistiche: oggi / settimana / mese
- [ ] 5.3 Grafici semplici (heatmap per ora del giorno, barre per giorno) senza librerie pesanti
- [ ] 5.4 Insight testuali ("Sei più concentrato tra le 9 e le 11")
- [ ] 5.5 Cronologia sessioni con possibilità di eliminare

### Fase 6 — Impostazioni e privacy

- [ ] 6.1 Pagina impostazioni: durate, cicli, suoni, tema, notifiche
- [ ] 6.2 Export dei dati in JSON
- [ ] 6.3 Import dei dati da JSON (con validazione)
- [ ] 6.4 "Cancella tutti i dati"
- [ ] 6.5 Pagina "Privacy": spiega in chiaro che nulla lascia il dispositivo

### Fase 7 — PWA

- [ ] 7.1 Aggiungere `@angular/pwa`: manifest, icone (maskable incluse), service worker
- [ ] 7.2 Strategia di cache: l'app deve funzionare totalmente offline
- [ ] 7.3 Prompt di installazione discreto
- [ ] 7.4 Gestione aggiornamenti (`SwUpdate`): "nuova versione disponibile"
- [ ] 7.5 Audit Lighthouse (PWA, performance, accessibilità) con obiettivo ≥ 95

### Fase 8 — Rifinitura e rilascio

- [ ] 8.1 Test e2e dei flussi principali (avvia sessione, pausa, completa, vedi statistiche)
- [ ] 8.2 Test su Chrome, Firefox, Safari (iOS: limiti di notifiche/background)
- [ ] 8.3 Ottimizzazione bundle (lazy loading di stats e settings)
- [ ] 8.4 Pipeline CI (build + test + lint) con GitHub Actions
- [ ] 8.5 Deploy statico (GitHub Pages/Netlify) e dominio
- [ ] 8.6 README completo con screenshot

### Idee future (dopo il rilascio)

- Timer adattivo che impara la durata ideale in base alle interruzioni
- Pause guidate (respirazione, regola 20-20-20)
- Modalità flow: a fine timer chiede se continuare
- Etichette/progetti per le sessioni
- Sincronizzazione opzionale tra dispositivi, **end-to-end cifrata** (solo se non tradisce il principio di privacy)
- Localizzazione (IT/EN)

## Rischi e punti di attenzione

| Rischio                                                    | Mitigazione                                                         |
| ---------------------------------------------------------- | ------------------------------------------------------------------- |
| I browser limitano timer e audio nei tab in background     | Timer a timestamp; verificare presto (Fase 4.5)                     |
| iOS Safari ha supporto PWA limitato (notifiche, wake lock) | Documentare i limiti; degradare con eleganza                        |
| Un web app non può bloccare altre app/siti                 | Fuori ambito: scelta consapevole per mantenere semplicità e privacy |
| Perdita dati (IndexedDB può essere svuotato dal browser)   | Export JSON ben visibile; richiedere `navigator.storage.persist()`  |
| Scope creep                                                | Rispettare le fasi; le "idee future" restano fuori dall'MVP         |

## Definizione di "fatto" per ogni task

- Funziona offline
- Ha test dove c'è logica (timer, storage, statistiche)
- Accessibile da tastiera e screen reader
- Nessuna chiamata di rete verso terze parti
- Lint e build passano

## Ordine consigliato

`0 → 1 → 2` (MVP-0) → `3` → `5` → `4` → `6` → `7` → `8`

La PWA (Fase 7) si può anticipare dopo la Fase 2 se si vuole installare l'app il prima possibile.

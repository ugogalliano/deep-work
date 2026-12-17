# Deep Work — Architettura

Questo documento descrive come è costruita l'app: layering, flusso dei dati, persistenza, gestione del tempo e integrazione con il browser. Per le decisioni di prodotto e la roadmap vedi [PLAN.md](../PLAN.md); per la parte visiva vedi [design-system.md](design-system.md).

## Principi che guidano le scelte

- **Nessun backend, nessun account.** Tutti i dati restano sul dispositivo. Non ci sono chiamate di rete verso terze parti.
- **Offline-first e installabile.** L'app è una SPA statica; la PWA (service worker, manifest) è prevista in Fase 7 e non è ancora presente.
- **Piccola e senza dipendenze superflue.** Stato con Signals, niente NgRx; CSS/SCSS con custom properties; nessuna libreria UI o grafica.
- **Robusta ai dati corrotti.** Ogni lettura dallo storage valida il formato e, in caso di errore, riparte da valori di default invece di bloccarsi.

## Stack

| Area | Scelta | Dove |
| --- | --- | --- |
| Framework | Angular 22, componenti standalone, bootstrap con `bootstrapApplication` | `src/main.ts`, `src/app/app.config.ts` |
| Stato | Angular Signals (`signal`, `computed`, `effect`) | `src/app/core/**` |
| Routing | `provideRouter` con lazy loading del componente timer | `src/app/app.routes.ts` |
| Stile | SCSS con token in `src/styles/_tokens.scss` e mixin in `_mixins.scss` | `src/styles/` |
| Build | `@angular/build:application` (esbuild) | `angular.json` |
| Test | `@angular/build:unit-test` (Vitest + jsdom) | `*.spec.ts` accanto al codice |
| Lint / formattazione | ESLint con `angular-eslint`, Prettier | `eslint.config.js`, `.prettierrc` |

Requisiti Node: vedi `engines` in `package.json` e `.nvmrc`.

## Struttura delle cartelle

```
src/
  main.ts                 bootstrap dell'applicazione
  index.html
  styles.scss             stili globali
  styles/                 token e mixin
  app/
    app.ts                componente radice: <router-outlet> + collegamento agli avvisi
    app.config.ts         provider globali
    app.routes.ts         tabella delle rotte
    core/                 servizi singleton, senza UI
      timer/              motore del timer, modello, formattazione, storage dello stato
      session/            diario della sessione (intenzione, pensieri, distrazioni)
      settings/           preferenze di avvisi, salvate sul dispositivo
      alerts/             collegamento tra timer e avvisi (suoni, notifiche, schermo)
      audio/              output audio (Web Audio) e generatore dei suoni ambientali
      notifications/      wrapper della Notification API
      wake-lock/          wrapper della Screen Wake Lock API
    features/             una cartella per schermata/funzionalità
      timer/              schermata principale e sotto-componenti
      stats/              (previsto, Fase 5)
      settings/           (previsto, Fase 6)
    shared/               componenti UI riusabili (previsto, ancora vuoto)
public/                   asset statici copiati in dist/ (favicon)
```

Regola di dipendenza: `features/` può usare `core/`; `core/` non importa mai da `features/`. I servizi di `core/` non conoscono il DOM della pagina, tranne `alerts/`, che legge `document` per capire se l'app è in primo piano.

## Livelli

```
┌──────────────────────────────────────────────┐
│ App (radice)                                 │  istanzia SessionAlerts per tutta la vita dell'app
├──────────────────────────────────────────────┤
│ features/timer/timer-page (route "")         │  UI: legge i signal, invia comandi
│   preset-selector · progress-ring · ...      │
├──────────────────────────────────────────────┤
│ core/                                        │
│   TimerEngine ──► TimerStateStorage         │
│   SessionJournal ──► JournalStorage          │
│   AlertSettings ──► AlertSettingsStorage     │
│   SessionAlerts  (orchestra suoni/notifiche/ │
│                   wake lock in base al timer)│
│   AudioOutput · Notifier · ScreenWakeLock    │  adattatori verso le API del browser
└──────────────────────────────────────────────┘
```

### Core

**Modello del timer** (`core/timer/timer.model.ts`). Contiene solo tipi e funzioni pure:

- `TimerStatus`: `idle | running | break | paused | finished`.
- `TimerPhase`: `work | shortBreak | longBreak`.
- `TimerPreset`: durate di lavoro, pausa breve, pausa lunga e numero di cicli prima della pausa lunga. Preset predefiniti 25/5, 50/10, 90/20 e un preset personalizzato, con limiti in `PRESET_LIMITS`.
- `nextPhaseAfterWork(completedCycles, preset)` decide se la pausa successiva è lunga o corta.

**Motore del timer** (`core/timer/timer-engine.ts`, `TimerEngine`). È il cuore dell'app. Espone signal in sola lettura (`status`, `phase`, `remainingMs`, `progress`, `completedCycles`, `completion`, ...) e metodi di comando (`start`, `pause`, `resume`, `toggle`, `stop`, `setPreset`, `tick`).

Il tempo non si conta con un contatore: si salva `endsAt` (timestamp assoluto) e il tempo rimanente è sempre `endsAt - now`, dove `now` viene da `CLOCK`. Questo fa sì che:

- la sessione sopravviva a ricariche, chiusura del tab e sospensione del computer;
- il numero di tick ricevuti non influisca sulla precisione;
- in pausa si salva `pausedRemainingMs` e `endsAt` viene azzerato.

Il motore non ha un proprio intervallo: `tick()` viene chiamato dall'esterno. Quando una fase scade, `tick()` la marca come `finished`, incrementa i cicli se era un lavoro e imposta la fase successiva, ma non la avvia: l'utente decide quando ripartire. Se la scadenza è avvenuta mentre l'app era chiusa, `completion` resta `null` e non parte alcun avviso.

**Orologio** (`core/timer/clock.ts`, `CLOCK`). Token di iniezione con `Date.now()` come default. I test lo sostituiscono per far scorrere il tempo a piacere.

**Storage dello stato del timer** (`core/timer/timer-state.storage.ts`). `TIMER_STATE_STORAGE` è un'interfaccia grezza (`load(): string | null`, `save(string)`) con implementazione su `localStorage` e fallback in memoria. `parseSnapshot` valida versione, preset, coerenza stato/fase e campi obbligatori; uno snapshot incoerente viene scartato.

**Diario della sessione** (`core/session/session-journal.ts`, `SessionJournal`). Tiene i dati della sessione corrente:

- intenzione (max 200 caratteri), impostata prima di avviare il lavoro;
- pensieri parcheggiati (max 100, 500 caratteri ciascuno), che sopravvivono anche se la sessione viene fermata e si eliminano solo alla revisione;
- contatore delle distrazioni, incrementabile solo durante un lavoro attivo.

Il ciclo di vita è guidato dalla UI: `begin()` all'avvio del lavoro, `complete(rating)` dopo la revisione di fine sessione, `abandon()` quando l'utente ferma il timer. Lo storage (`session-journal.storage.ts`) segue lo stesso schema del timer.

**Preferenze di avviso** (`core/settings/`). `AlertSettings` tiene in un signal le preferenze (suono di fine fase e volume, suono ambientale e volume, notifiche, invito ai permessi, schermo acceso). `parseAlertPreferences` riempie con il default ogni campo mancante o non valido, senza scartare gli altri.

**Collegamento tra timer e avvisi** (`core/alerts/session-alerts.ts`, `SessionAlerts`). È il solo servizio che conosce contemporaneamente timer, audio, notifiche e wake lock. Viene creato una volta dal componente radice `App`, quindi gli avvisi valgono in ogni schermata. Compiti principali:

- programma un `setTimeout` fino a `endsAt` che chiama `engine.tick()`, così la fase scade anche con il tab in background;
- quando compare un `completion`, riproduce il suono di fine fase e, se l'app non è in primo piano e le notifiche sono abilitate, mostra una notifica (mai se la scadenza risale a più di 5 minuti prima);
- sincronizza il suono ambientale: suona solo mentre un lavoro è in corso (`running`);
- acquisisce e rilascia il wake lock in base a `keepScreenOn` e a `isActive`;
- al ritorno della visibilità del tab riacquisisce il wake lock e forza un `tick()`;
- sblocca l'audio al primo gesto dell'utente (i browser lo richiedono).

**Adattatori verso il browser.** Ogni API del browser è dietro un token di iniezione, così i test la sostituiscono:

| Token | Implementazione | Note |
| --- | --- | --- |
| `AUDIO_OUTPUT` (`core/audio/audio-output.ts`) | `WebAudioOutput` | Suono di fine fase programmato con Web Audio; ambientali generati in memoria (`noise.ts`: bianco, marrone, pioggia) con crossfade in loop. |
| `NOTIFIER` (`core/notifications/notifier.ts`) | Notification API | `request()` va chiamata da un clic; `show()` non fa nulla senza permesso. |
| `SCREEN_WAKE_LOCK` (`core/wake-lock/screen-wake-lock.ts`) | `BrowserWakeLock` | Il browser rilascia il lock quando il tab è nascosto: va riacquisito. |
| `CLOCK` | `Date.now()` | Vedi sopra. |

### Features

**`features/timer/timer-page`** è l'unica schermata oggi, caricata in lazy loading sulla rotta `''`. Il componente `TimerPage` è `OnPush` e:

- legge da `TimerEngine` e `SessionJournal` e calcola i testi derivati (orologio, etichetta fase, testo per lo screen reader, etichetta del pulsante principale, titolo della scheda);
- avvia un `setInterval` di 250 ms con `engine.tick()` **solo** mentre qualcosa è in corso (la chiusura dell'effetto lo ferma);
- gestisce le scorciatoie da tastiera nel documento: `Spazio` (avvia/pausa/riprendi, se il focus non è su un controllo), `Alt+P` (vai al parcheggio pensieri), `Alt+D` (registra distrazione), `Alt+Z` (modalità zen con schermo intero);
- aggiorna il titolo della scheda (`12:34 · Focus`) per vedere il tempo dagli altri tab.

I sotto-componenti sono presentazionali o hanno uno stato locale minimo:

| Componente | Ruolo |
| --- | --- |
| `preset-selector` | Sceglie il preset; disabilitato fuori da `idle`. |
| `progress-ring` | Anello di avanzamento, con `progress` in ingresso. |
| `thought-parking` | Input rapido per parcheggiare un pensiero. |
| `session-review` | Valutazione 1–3 e revisione dei pensieri a fine lavoro. |
| `alerts-panel` | Controlli di suoni, volumi, notifiche e schermo. |
| `notification-prompt` | Invito gentile a attivare le notifiche, mostrato una sola volta. |

## Flusso di una sessione

1. L'utente sceglie un preset (possibile solo da `idle`) e, facoltativamente, scrive l'intenzione.
2. `start()` in `TimerPage` chiama `TimerEngine.start()`: `endsAt = now + durata`, stato `running` e salvataggio. Se la fase è un lavoro, `SessionJournal.begin()` apre la sessione.
3. Il `setInterval` della pagina e il `setTimeout` di `SessionAlerts` chiamano `tick()` fino a `endsAt`.
4. Alla scadenza il motore passa a `finished`, `completion` si popola e `SessionAlerts` suona il segnale e, se serve, mostra la notifica.
5. Dopo un lavoro la UI mostra `session-review`; `complete(rating)` chiude il diario e svuota i pensieri. Dopo una pausa l'utente avvia il lavoro successivo.
6. "Stop" chiama `TimerEngine.stop()` (azzera i cicli) e `SessionJournal.abandon()` (conserva i pensieri).

Ogni cambio di stato del motore viene salvato subito: una ricarica riprende la sessione dal punto in cui era.

## Persistenza

Stato attuale: tutto in `localStorage`, con chiavi separate e un campo `version` per ciascuna.

| Chiave | Contenuto | Modulo |
| --- | --- | --- |
| `deep-work:timer` | Preset, stato, fase, `endsAt`, pausa residua, cicli | `timer-state.storage.ts` |
| `deep-work:session` | Intenzione, sessione attiva, distrazioni, pensieri | `session-journal.storage.ts` |
| `deep-work:alerts` | Preferenze di suoni, notifiche e schermo | `alert-settings.storage.ts` |

Ogni modulo di storage ha la stessa forma: un'interfaccia piccola (`load`/`save` di stringhe) con un token di iniezione, un'implementazione reale e un fallback in memoria per privacy mode o quota piena. Le funzioni `parse…` e `serialize…` sono pure e testabili.

Piano (Fase 5): le sessioni completate verranno salvate in **IndexedDB** tramite un wrapper dedicato, per statistiche e cronologia. Il `TimerEngine` e il diario non vanno cambiati: basterà un nuovo servizio di storage che riceva il riepilogo da `SessionJournal.complete()`. Vedi [PLAN.md](../PLAN.md).

Export/import JSON (Fase 6) e "cancella tutti i dati" leggeranno e scriveranno queste stesse chiavi.

## Test

- Test unitari con `*.spec.ts` accanto al file, eseguiti da `npm test` (`@angular/build:unit-test`, Vitest su jsdom).
- Il tempo si controlla con un `Clock` finto e il storage con un'implementazione in memoria: il motore e il diario si testano senza `setTimeout` reali.
- Sono coperti: formattazione, modello dei preset, motore (pausa, ripresa, scadenza a app chiusa), parsing dello stato, avvisi, sintesi audio e preferenze.
- `TimerPage` ha test del componente sui flussi principali (avvio, intenzione, parcheggio, titolo della scheda). Non ci sono ancora test e2e (Fase 8).

## Accessibilità e stile

- Il tempo viene annunciato con una regione `role="status"` che cambia solo a ogni minuto o cambio di stato, non ad ogni tick.
- Le scorciatoie non interferiscono con i campi di testo e rispettano `prefers-reduced-motion`.
- I colori, gli spazi e la tipografia sono definiti come mappe SCSS in `styles/_tokens.scss` ed emessi come custom properties CSS. Il tema è scelto da `data-theme` su `<html>` o, in assenza, da `prefers-color-scheme`. I componenti non usano valori fissi.
- `_tokens.scss` gestisce anche `prefers-reduced-motion`.

Dettagli su palette, tipografia e componenti: [design-system.md](design-system.md).

## Limiti noti e lavoro futuro

- Nessuna PWA ancora: manifest, service worker e cache offline sono in Fase 7.
- Le statistiche e le impostazioni sono cartelle vuote (`features/stats`, `features/settings`) in attesa delle rispettive fasi.
- `shared/` è vuoto: i componenti riusabili verranno estratti quando serviranno a più di una feature.
- I dati sono in `localStorage` e non in IndexedDB: il browser può svuotarli, da qui l'export JSON previsto in Fase 6.
- Il comportamento audio con il tab in background è ancora da verificare (Fase 4.5).

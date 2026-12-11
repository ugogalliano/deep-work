# Deep Work

App per la concentrazione basata su sessioni a tempo (Pomodoro e varianti).

**Principi:** minimalista · privata (zero account, zero backend, zero tracking) · offline-first · installabile (PWA).

Il piano di sviluppo è in [PLAN.md](PLAN.md).

## Sviluppo

Requisiti: Node.js `^20.19 || ^22.12 || >=24`.

```bash
npm install
npm start          # server di sviluppo su http://localhost:4200
npm run build      # build di produzione in dist/
npm test           # test unitari
npm run lint       # ESLint (angular-eslint)
npm run format     # Prettier (scrittura)
npm run format:check
```

## Struttura

```
src/app/
  core/        servizi singleton (storage, timer-engine, notifiche, audio)
  features/    timer, stats, settings
  shared/      componenti UI riusabili, pipe
```

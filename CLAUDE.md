## Documenti di riferimento

- Agenti: [docs/AGENTS.md](docs/AGENTS.md).
- Design system: [docs/design-system.md](docs/design-system.md).

## Progetto

Deep Work è un'app Angular per la concentrazione basata su sessioni a tempo (Pomodoro e varianti).
Principi: minimalista, privata (zero account, zero backend, zero tracking), offline-first, installabile (PWA).

Node.js: vedi `engines` in `package.json` e `.nvmrc`.

## Comandi

```bash
npm start            # sviluppo su http://localhost:4200
npm test             # test unitari
npm run lint         # ESLint
npm run format:check # Prettier (controllo)
npm run build        # build di produzione in dist/
```

## Commit

- Ogni volta che fai un commit devi far partire la skill `/commit`.

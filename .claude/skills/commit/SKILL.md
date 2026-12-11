---
name: commit
description: Prepara un messaggio di commit in Conventional Commits (inglese) per Deep Work a partire dal diff, e chiede all'utente di eseguirlo. Usala quando si è completata una feature, un fix o un'attività e si vuole committare.
---

Prepara il commit per **Deep Work**. **Non eseguire mai `git push`.** Il commit parte solo dopo un sì esplicito dell'utente.

## Flusso

1. Sola lettura: `git status --short`, `git diff`, `git diff --cached`, `git log --oneline -5` (per il tono).
2. Se le modifiche riguardano scopi diversi, proponi di dividerle in più commit, uno per scopo logico.
3. Non eseguire `npm run lint` né `npm run format` / `format:check`.
4. Per ogni commit da fare, usa **AskUserQuestion** con una domanda che contenga:
   - il messaggio di commit completo;
   - l'elenco esatto dei file da includere.
   Opzioni: `Sì, esegui il commit` e `No`. Non chiedere di eseguire script a mano.
   I file vanno sempre elencati esplicitamente. Mai `git add -A` o `git add .`. Escludi sempre `.claude/`, `.claude/settings.local.json`, `.env` e qualsiasi segreto.
5. Se l'utente risponde **sì**:
   - scrivi il messaggio in un file temporaneo nella scratchpad;
   - esegui `git add <file> ...` con i soli file approvati;
   - esegui `git commit -F <file-messaggio>`;
   - riporta l'esito (hash e output).
6. Se risponde **no**, non committare nulla e chiedi come procedere.

## Formato del messaggio

```
<type>(<scope>): <subject>

<corpo opzionale>

<footer opzionali>
```

- **Tipi:** `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.
- **Scope** (cartelle dell'app): `timer`, `stats`, `settings`, `core`, `shared`, `styles`, `pwa`, `a11y`, `deps`, `ci`, `docs`. Omettilo se la modifica è trasversale.
- **Subject:** in inglese, all'imperativo, minuscolo, senza punto finale, massimo 72 caratteri.
- **Corpo:** opzionale. Spiega il *perché*, con righe di massimo 72 caratteri.
- **Breaking change:** `!` dopo lo scope e un footer `BREAKING CHANGE: <descrizione>`.
- **Attribuzione:** non aggiungere  `Co-Authored-By` di Claude, né altri trailer.

## Esempi

```
feat(timer): add timestamp-based countdown

Remaining time is computed from endsAt - now, so it survives
background tabs and page reloads.

```

```
fix(core): restore active session after reload
```

```
build(deps): pin angular-eslint to 21.x
```

```
chore: set up Angular project
```



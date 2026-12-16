# Istruzioni per gli agenti

## Uso degli agenti del progetto

Ogni volta che inizi un'attività, controlla se conviene usare uno degli agenti messi a disposizione dal progetto in `.claude/agents/`. Non usarli per abitudine: scegli quello il cui compito corrisponde al lavoro da fare, e spiega in breve la scelta.

| Agente                     | Quando usarlo                                                                                                                                          |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `qa-tester`                | Dopo nuova logica o flussi utente, per riprodurre un bug con un test che fallisce, per i test di regressione e per validare aggiornamenti di versione. |
| `code-reviewer`            | Dopo modifiche significative, prima del commit o della PR.                                                                                             |
| `a11y-pwa-auditor`         | Dopo modifiche alla UI, a service worker o manifest, e prima di ogni rilascio.                                                                         |
| `privacy-security-auditor` | Prima di ogni rilascio, dopo aggiunte o aggiornamenti di dipendenze, e quando cambiano storage, import/export, service worker o chiamate di rete.      |
| `dependency-upgrader`      | Per aggiornamenti controllati di dipendenze e Angular, patch di sicurezza e vulnerabilità segnalate da `npm audit`.                                    |
| `ui-ux-designer`           | Prima di creare nuovi componenti UI, quando cambi stili o temi, e per verificare la coerenza visiva con il design system.                              |

Gli agenti vanno avviati solo quando il loro compito si applica davvero.

**Ogni modifica grafica o nuovo componente UI deve fare riferimento al `ui-ux-designer` e rispettare le sue regole.**

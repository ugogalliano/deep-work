import { TimerPhase, TimerStatus } from './timer.model';

const MS_PER_SECOND = 1000;

/** Formatta i millisecondi come `mm:ss` (o `h:mm:ss` da un'ora in su), arrotondando per eccesso. */
export function formatClock(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / MS_PER_SECOND));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function phaseLabel(phase: TimerPhase): string {
  switch (phase) {
    case 'work':
      return 'Focus';
    case 'shortBreak':
      return 'Pausa breve';
    case 'longBreak':
      return 'Pausa lunga';
  }
}

export const APP_TITLE = 'DeepWork';

/** Titolo della scheda, es. `12:34 · Focus`, per vedere il tempo anche da altri tab. */
export function tabTitle(status: TimerStatus, phase: TimerPhase, remainingMs: number): string {
  switch (status) {
    case 'idle':
      return APP_TITLE;
    case 'finished':
      return `Pronto · ${phaseLabel(phase)}`;
    case 'paused':
      return `${formatClock(remainingMs)} · ${phaseLabel(phase)} (in pausa)`;
    default:
      return `${formatClock(remainingMs)} · ${phaseLabel(phase)}`;
  }
}

/** Testo per gli screen reader: i minuti rimanenti in parole. */
export function spokenRemaining(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / MS_PER_SECOND));
  if (totalSeconds < 60) return totalSeconds === 1 ? '1 secondo' : `${totalSeconds} secondi`;
  const minutes = Math.ceil(totalSeconds / 60);
  return minutes === 1 ? '1 minuto' : `${minutes} minuti`;
}

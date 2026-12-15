import { InjectionToken } from '@angular/core';
import { isValidPreset, TimerPhase, TimerPreset, TimerStatus } from './timer.model';

const STORAGE_KEY = 'deep-work:timer';
const SNAPSHOT_VERSION = 1;

/** Stato del timer così come viene salvato: `endsAt` è un timestamp assoluto. */
export interface TimerSnapshot {
  readonly version: typeof SNAPSHOT_VERSION;
  readonly preset: TimerPreset;
  readonly status: TimerStatus;
  readonly phase: TimerPhase;
  readonly endsAt: number | null;
  readonly pausedRemainingMs: number | null;
  readonly completedCycles: number;
}

/** Deposito grezzo di stringhe. L'implementazione di default usa localStorage. */
export interface TimerStateStorage {
  load(): string | null;
  save(serialized: string): void;
}

function createLocalTimerStateStorage(): TimerStateStorage {
  // Memoria di fallback se localStorage non è disponibile (privacy mode, SSR, quota piena).
  let memory: string | null = null;
  const hasLocalStorage = (): boolean => typeof localStorage !== 'undefined';

  return {
    load: () => {
      if (!hasLocalStorage()) return memory;
      try {
        return localStorage.getItem(STORAGE_KEY);
      } catch {
        return memory;
      }
    },
    save: (serialized) => {
      memory = serialized;
      if (!hasLocalStorage()) return;
      try {
        localStorage.setItem(STORAGE_KEY, serialized);
      } catch {
        // Il timer continua a funzionare in memoria.
      }
    },
  };
}

export const TIMER_STATE_STORAGE = new InjectionToken<TimerStateStorage>('TimerStateStorage', {
  providedIn: 'root',
  factory: createLocalTimerStateStorage,
});

export function serializeSnapshot(snapshot: TimerSnapshot): string {
  return JSON.stringify(snapshot);
}

const STATUSES: readonly TimerStatus[] = ['idle', 'running', 'break', 'paused', 'finished'];
const PHASES: readonly TimerPhase[] = ['work', 'shortBreak', 'longBreak'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/**
 * Legge uno snapshot salvato. Restituisce `null` per qualsiasi dato corrotto o incoerente,
 * così il timer riparte pulito invece di esplodere.
 */
export function parseSnapshot(raw: string | null): TimerSnapshot | null {
  if (raw === null) return null;

  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(data) || data['version'] !== SNAPSHOT_VERSION) return null;

  const { preset, status, phase, endsAt, pausedRemainingMs, completedCycles } = data;

  if (!isValidPreset(preset)) return null;
  if (!STATUSES.includes(status as TimerStatus)) return null;
  if (!PHASES.includes(phase as TimerPhase)) return null;
  if (!Number.isInteger(completedCycles) || (completedCycles as number) < 0) return null;

  const s = status as TimerStatus;
  const p = phase as TimerPhase;

  // Coerenza fra stato e fase.
  if (s === 'idle' && p !== 'work') return null;
  if (s === 'running' && p !== 'work') return null;
  if (s === 'break' && p === 'work') return null;

  const isActive = s === 'running' || s === 'break';
  if (isActive && !isFiniteNumber(endsAt)) return null;
  if (s === 'paused' && !(isFiniteNumber(pausedRemainingMs) && pausedRemainingMs > 0)) return null;

  return {
    version: SNAPSHOT_VERSION,
    preset,
    status: s,
    phase: p,
    endsAt: isActive ? (endsAt as number) : null,
    pausedRemainingMs: s === 'paused' ? (pausedRemainingMs as number) : null,
    completedCycles: completedCycles as number,
  };
}

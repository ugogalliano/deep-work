import { InjectionToken } from '@angular/core';

const STORAGE_KEY = 'deep-work:session';
const SNAPSHOT_VERSION = 1;

export const MAX_INTENTION_LENGTH = 200;
export const MAX_THOUGHT_LENGTH = 500;
export const MAX_THOUGHTS = 100;

export interface ParkedThought {
  readonly id: string;
  readonly text: string;
  /** Timestamp di quando è stato parcheggiato. */
  readonly at: number;
}

/** Stato del diario della sessione così come viene salvato. */
export interface JournalSnapshot {
  readonly version: typeof SNAPSHOT_VERSION;
  readonly intention: string;
  readonly active: boolean;
  readonly distractions: number;
  readonly thoughts: readonly ParkedThought[];
}

export const EMPTY_SNAPSHOT: JournalSnapshot = {
  version: SNAPSHOT_VERSION,
  intention: '',
  active: false,
  distractions: 0,
  thoughts: [],
};

export interface JournalStorage {
  load(): string | null;
  save(serialized: string): void;
}

function createLocalJournalStorage(): JournalStorage {
  // Memoria di fallback se localStorage non è disponibile (privacy mode, quota piena).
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
        // Il diario continua a funzionare in memoria.
      }
    },
  };
}

export const JOURNAL_STORAGE = new InjectionToken<JournalStorage>('JournalStorage', {
  providedIn: 'root',
  factory: createLocalJournalStorage,
});

export function serializeJournal(snapshot: JournalSnapshot): string {
  return JSON.stringify(snapshot);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseThought(value: unknown): ParkedThought | null {
  if (!isRecord(value)) return null;
  const { id, text, at } = value;
  if (typeof id !== 'string' || id === '') return null;
  if (typeof text !== 'string' || text.trim() === '' || text.length > MAX_THOUGHT_LENGTH) {
    return null;
  }
  if (typeof at !== 'number' || !Number.isFinite(at)) return null;
  return { id, text, at };
}

/** Legge il diario salvato; dati corrotti o di versione sconosciuta danno `null`. */
export function parseJournal(raw: string | null): JournalSnapshot | null {
  if (raw === null) return null;

  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(data) || data['version'] !== SNAPSHOT_VERSION) return null;

  const { intention, active, distractions, thoughts } = data;
  if (typeof intention !== 'string' || intention.length > MAX_INTENTION_LENGTH) return null;
  if (typeof active !== 'boolean') return null;
  if (!Number.isInteger(distractions) || (distractions as number) < 0) return null;
  if (!Array.isArray(thoughts)) return null;

  // Un pensiero malformato viene scartato da solo: il resto del diario si salva.
  const parsed = thoughts
    .map(parseThought)
    .filter((t): t is ParkedThought => t !== null)
    .slice(0, MAX_THOUGHTS);

  return {
    version: SNAPSHOT_VERSION,
    intention,
    active,
    distractions: distractions as number,
    thoughts: parsed,
  };
}

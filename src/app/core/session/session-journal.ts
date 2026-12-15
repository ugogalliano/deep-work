import { computed, inject, Injectable, signal } from '@angular/core';
import { CLOCK } from '../timer/clock';
import {
  EMPTY_SNAPSHOT,
  JOURNAL_STORAGE,
  JournalSnapshot,
  MAX_INTENTION_LENGTH,
  MAX_THOUGHT_LENGTH,
  MAX_THOUGHTS,
  ParkedThought,
  parseJournal,
  serializeJournal,
} from './session-journal.storage';

export type SessionRating = 1 | 2 | 3;

export const RATING_LABELS: Readonly<Record<SessionRating, string>> = {
  1: 'Difficile',
  2: 'Discreta',
  3: 'Ottima',
};

/** Riepilogo di una sessione conclusa, pronto per essere salvato (Fase 5). */
export interface SessionSummary {
  readonly intention: string;
  readonly rating: SessionRating | null;
  readonly distractions: number;
  readonly thoughtCount: number;
}

/**
 * Diario della sessione di lavoro: intenzione, pensieri parcheggiati, distrazioni.
 *
 * Il ciclo di vita è guidato dalla UI: `begin()` all'avvio di un lavoro, `complete()`
 * dopo la revisione di fine sessione, `abandon()` se la sessione viene fermata.
 * I pensieri parcheggiati sopravvivono a `abandon()`: vengono eliminati solo dalla
 * revisione, così non si perde nulla per un clic di troppo su Stop.
 */
@Injectable({ providedIn: 'root' })
export class SessionJournal {
  private readonly clock = inject(CLOCK);
  private readonly storage = inject(JOURNAL_STORAGE);

  private readonly intentionState = signal('');
  private readonly activeState = signal(false);
  private readonly distractionsState = signal(0);
  private readonly thoughtsState = signal<readonly ParkedThought[]>([]);

  /** Intenzione, anche come bozza prima dell'avvio. */
  readonly intention = this.intentionState.asReadonly();
  /** `true` da `begin()` fino a `complete()`/`abandon()`. */
  readonly active = this.activeState.asReadonly();
  readonly distractions = this.distractionsState.asReadonly();
  readonly thoughts = this.thoughtsState.asReadonly();
  readonly thoughtCount = computed(() => this.thoughtsState().length);

  constructor() {
    const snapshot = parseJournal(this.storage.load()) ?? EMPTY_SNAPSHOT;
    this.intentionState.set(snapshot.intention);
    this.activeState.set(snapshot.active);
    this.distractionsState.set(snapshot.distractions);
    this.thoughtsState.set(snapshot.thoughts);
  }

  setIntention(text: string): void {
    this.intentionState.set(text.slice(0, MAX_INTENTION_LENGTH));
    this.persist();
  }

  /** Inizia una sessione di lavoro: azzera le distrazioni e conserva l'intenzione. */
  begin(): void {
    this.intentionState.update((text) => text.trim());
    this.distractionsState.set(0);
    this.activeState.set(true);
    this.persist();
  }

  /** Parcheggia un pensiero. Restituisce `false` se il testo è vuoto o la lista è piena. */
  parkThought(text: string): boolean {
    const clean = text.trim().slice(0, MAX_THOUGHT_LENGTH);
    if (clean === '' || this.thoughtsState().length >= MAX_THOUGHTS) return false;

    const thought: ParkedThought = { id: this.nextId(), text: clean, at: this.clock.now() };
    this.thoughtsState.update((list) => [...list, thought]);
    this.persist();
    return true;
  }

  removeThought(id: string): void {
    this.thoughtsState.update((list) => list.filter((t) => t.id !== id));
    this.persist();
  }

  /** Registra una distrazione. Ha effetto solo durante una sessione attiva. */
  registerDistraction(): void {
    if (!this.activeState()) return;
    this.distractionsState.update((n) => n + 1);
    this.persist();
  }

  /** Chiude la sessione dopo la revisione ed elimina i pensieri. */
  complete(rating: SessionRating | null): SessionSummary {
    const summary: SessionSummary = {
      intention: this.intentionState(),
      rating,
      distractions: this.distractionsState(),
      thoughtCount: this.thoughtsState().length,
    };
    this.intentionState.set('');
    this.activeState.set(false);
    this.distractionsState.set(0);
    this.thoughtsState.set([]);
    this.persist();
    return summary;
  }

  /** La sessione è stata fermata: azzera intenzione e distrazioni, conserva i pensieri. */
  abandon(): void {
    this.intentionState.set('');
    this.activeState.set(false);
    this.distractionsState.set(0);
    this.persist();
  }

  private nextId(): string {
    return (
      globalThis.crypto?.randomUUID?.() ??
      `${this.clock.now()}-${Math.random().toString(36).slice(2)}`
    );
  }

  private persist(): void {
    const snapshot: JournalSnapshot = {
      version: 1,
      intention: this.intentionState(),
      active: this.activeState(),
      distractions: this.distractionsState(),
      thoughts: this.thoughtsState(),
    };
    this.storage.save(serializeJournal(snapshot));
  }
}

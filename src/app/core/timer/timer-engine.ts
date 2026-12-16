import { computed, inject, Injectable, signal } from '@angular/core';
import { CLOCK } from './clock';
import {
  parseSnapshot,
  serializeSnapshot,
  TIMER_STATE_STORAGE,
  TimerSnapshot,
} from './timer-state.storage';
import {
  DEFAULT_PRESET,
  isValidPreset,
  nextPhaseAfterWork,
  phaseDurationMs,
  TimerPhase,
  TimerPreset,
  TimerStatus,
} from './timer.model';

/** Una fase arrivata a scadenza mentre l'app era aperta. */
export interface PhaseCompletion {
  /** La fase appena terminata. */
  readonly phase: TimerPhase;
  /** Timestamp della scadenza. */
  readonly endedAt: number;
}

/**
 * Motore del timer di Deep Work.
 *
 * Il tempo rimanente si calcola sempre da `endsAt - now`, con `now` preso dall'orologio,
 * quindi non dipende dal numero di tick ricevuti. Il chiamante (la UI) deve invocare
 * `tick()` periodicamente per aggiornare lo stato e far scattare il completamento di
 * una fase. Lo stato viene salvato a ogni cambio, così una ricarica della pagina
 * riprende la sessione.
 */
@Injectable({ providedIn: 'root' })
export class TimerEngine {
  private readonly clock = inject(CLOCK);
  private readonly storage = inject(TIMER_STATE_STORAGE);

  private readonly presetState = signal<TimerPreset>(DEFAULT_PRESET);
  private readonly statusState = signal<TimerStatus>('idle');
  private readonly phaseState = signal<TimerPhase>('work');
  private readonly endsAtState = signal<number | null>(null);
  private readonly pausedRemainingState = signal<number | null>(null);
  private readonly completedCyclesState = signal(0);
  private readonly nowState = signal(this.clock.now());
  private readonly completionState = signal<PhaseCompletion | null>(null);
  private restoring = false;

  readonly preset = this.presetState.asReadonly();
  readonly status = this.statusState.asReadonly();
  readonly phase = this.phaseState.asReadonly();
  readonly completedCycles = this.completedCyclesState.asReadonly();
  readonly endsAt = this.endsAtState.asReadonly();
  /** Ultima fase completata. Resta `null` se la scadenza è avvenuta ad app chiusa. */
  readonly completion = this.completionState.asReadonly();

  readonly currentDurationMs = computed(() =>
    phaseDurationMs(this.presetState(), this.phaseState()),
  );

  readonly isActive = computed(() => {
    const status = this.statusState();
    return status === 'running' || status === 'break';
  });

  readonly remainingMs = computed(() => {
    switch (this.statusState()) {
      case 'running':
      case 'break': {
        const endsAt = this.endsAtState() ?? this.nowState();
        return Math.max(0, endsAt - this.nowState());
      }
      case 'paused':
        return this.pausedRemainingState() ?? this.currentDurationMs();
      default:
        return this.currentDurationMs();
    }
  });

  /** Avanzamento della fase corrente, da 0 a 1. */
  readonly progress = computed(() => {
    const ratio = 1 - this.remainingMs() / this.currentDurationMs();
    return Math.min(1, Math.max(0, ratio));
  });

  constructor() {
    this.restore();
  }

  /** Avvia la fase in attesa: un lavoro da idle, oppure la fase successiva da finished. */
  start(): void {
    const status = this.statusState();
    if (status !== 'idle' && status !== 'finished') return;

    const now = this.clock.now();
    this.nowState.set(now);
    this.endsAtState.set(now + this.currentDurationMs());
    this.pausedRemainingState.set(null);
    this.statusState.set(this.phaseState() === 'work' ? 'running' : 'break');
    this.persist();
  }

  pause(): void {
    if (this.refresh()) {
      this.persist();
      return;
    }
    if (!this.isActive()) return;

    this.pausedRemainingState.set(this.remainingMs());
    this.endsAtState.set(null);
    this.statusState.set('paused');
    this.persist();
  }

  resume(): void {
    if (this.statusState() !== 'paused') return;

    const now = this.clock.now();
    this.nowState.set(now);
    const remaining = this.pausedRemainingState() ?? this.currentDurationMs();
    this.endsAtState.set(now + remaining);
    this.pausedRemainingState.set(null);
    this.statusState.set(this.phaseState() === 'work' ? 'running' : 'break');
    this.persist();
  }

  /** Scorciatoia per il tasto spazio: avvia, mette in pausa o riprende. */
  toggle(): void {
    switch (this.statusState()) {
      case 'idle':
      case 'finished':
        this.start();
        break;
      case 'running':
      case 'break':
        this.pause();
        break;
      case 'paused':
        this.resume();
        break;
    }
  }

  /** Termina la sessione e azzera il conteggio dei cicli. */
  stop(): void {
    this.nowState.set(this.clock.now());
    this.statusState.set('idle');
    this.phaseState.set('work');
    this.endsAtState.set(null);
    this.pausedRemainingState.set(null);
    this.completedCyclesState.set(0);
    this.persist();
  }

  /** Cambia preset. Consentito solo a sessione ferma. */
  setPreset(preset: TimerPreset): boolean {
    if (this.statusState() !== 'idle' || !isValidPreset(preset)) return false;
    this.presetState.set(preset);
    this.persist();
    return true;
  }

  /** Aggiorna lo stato in base all'orologio: completa la fase se è scaduta. */
  tick(): void {
    if (this.refresh()) this.persist();
  }

  private refresh(): boolean {
    const now = this.clock.now();
    this.nowState.set(now);

    const endsAt = this.endsAtState();
    if (this.isActive() && endsAt !== null && now >= endsAt) {
      if (!this.restoring) {
        this.completionState.set({ phase: this.phaseState(), endedAt: endsAt });
      }
      this.completePhase();
      return true;
    }
    return false;
  }

  private completePhase(): void {
    if (this.phaseState() === 'work') {
      const cycles = this.completedCyclesState() + 1;
      this.completedCyclesState.set(cycles);
      this.phaseState.set(nextPhaseAfterWork(cycles, this.presetState()));
    } else {
      this.phaseState.set('work');
    }
    this.endsAtState.set(null);
    this.pausedRemainingState.set(null);
    this.statusState.set('finished');
  }

  private restore(): void {
    const snapshot = parseSnapshot(this.storage.load());
    if (!snapshot) return;

    this.presetState.set(snapshot.preset);
    this.statusState.set(snapshot.status);
    this.phaseState.set(snapshot.phase);
    this.endsAtState.set(snapshot.endsAt);
    this.pausedRemainingState.set(snapshot.pausedRemainingMs);
    this.completedCyclesState.set(snapshot.completedCycles);

    // Se la fase è scaduta mentre l'app era chiusa, la segna come terminata.
    this.restoring = true;
    if (this.refresh()) this.persist();
    this.restoring = false;
  }

  private persist(): void {
    const snapshot: TimerSnapshot = {
      version: 1,
      preset: this.presetState(),
      status: this.statusState(),
      phase: this.phaseState(),
      endsAt: this.endsAtState(),
      pausedRemainingMs: this.pausedRemainingState(),
      completedCycles: this.completedCyclesState(),
    };
    this.storage.save(serializeSnapshot(snapshot));
  }
}

import { TestBed } from '@angular/core/testing';
import { CLOCK, Clock } from './clock';
import { TIMER_STATE_STORAGE, TimerStateStorage } from './timer-state.storage';
import { TimerEngine } from './timer-engine';
import { createCustomPreset, MS_PER_MINUTE, PRESETS } from './timer.model';

class FakeClock implements Clock {
  private time = 1_000_000_000;

  now(): number {
    return this.time;
  }

  /** Simula lo scorrere del tempo, anche senza tick (es. tab in background). */
  advance(ms: number): void {
    this.time += ms;
  }
}

class MemoryStorage implements TimerStateStorage {
  value: string | null = null;

  load(): string | null {
    return this.value;
  }

  save(serialized: string): void {
    this.value = serialized;
  }
}

const MIN = MS_PER_MINUTE;

describe('TimerEngine', () => {
  let clock: FakeClock;
  let storage: MemoryStorage;

  /** Crea un engine nuovo. Riusare `storage` simula una ricarica della pagina. */
  function createEngine(): TimerEngine {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: CLOCK, useValue: clock },
        { provide: TIMER_STATE_STORAGE, useValue: storage },
      ],
    });
    return TestBed.inject(TimerEngine);
  }

  beforeEach(() => {
    clock = new FakeClock();
    storage = new MemoryStorage();
  });

  it('parte idle con un lavoro da 25 minuti', () => {
    const engine = createEngine();
    expect(engine.status()).toBe('idle');
    expect(engine.phase()).toBe('work');
    expect(engine.remainingMs()).toBe(25 * MIN);
    expect(engine.progress()).toBe(0);
  });

  it('scorre il tempo rimanente con l orologio', () => {
    const engine = createEngine();
    engine.start();
    expect(engine.status()).toBe('running');

    clock.advance(10 * MIN);
    engine.tick();
    expect(engine.remainingMs()).toBe(15 * MIN);
    expect(engine.progress()).toBeCloseTo(0.4);
  });

  it('pausa e riprende senza perdere tempo', () => {
    const engine = createEngine();
    engine.start();
    clock.advance(5 * MIN);
    engine.pause();
    expect(engine.status()).toBe('paused');
    expect(engine.remainingMs()).toBe(20 * MIN);

    // Il tempo passato in pausa non conta.
    clock.advance(30 * MIN);
    engine.tick();
    expect(engine.remainingMs()).toBe(20 * MIN);

    engine.resume();
    expect(engine.status()).toBe('running');
    clock.advance(20 * MIN);
    engine.tick();
    expect(engine.status()).toBe('finished');
    expect(engine.phase()).toBe('shortBreak');
  });

  it('recupera la fase completata se il tab era in background', () => {
    const engine = createEngine();
    engine.start();

    // Nessun tick per un'ora: i timer del browser sono stati sospesi.
    clock.advance(60 * MIN);
    engine.tick();

    expect(engine.status()).toBe('finished');
    expect(engine.completedCycles()).toBe(1);
    expect(engine.phase()).toBe('shortBreak');
  });

  it('una pausa dopo la scadenza completa la fase invece di riprenderla', () => {
    const engine = createEngine();
    engine.start();
    clock.advance(24 * MIN);
    engine.pause();
    engine.resume();
    clock.advance(2 * MIN);
    engine.pause(); // già scaduto: non deve riprendere la pausa
    expect(engine.status()).toBe('finished');
    expect(engine.completedCycles()).toBe(1);
  });

  it('esegue lavoro → pausa breve → lavoro, e la pausa termina con il lavoro successivo', () => {
    const engine = createEngine();
    engine.start();
    clock.advance(25 * MIN);
    engine.tick();
    expect(engine.phase()).toBe('shortBreak');

    engine.start();
    expect(engine.status()).toBe('break');
    clock.advance(5 * MIN);
    engine.tick();
    expect(engine.status()).toBe('finished');
    expect(engine.phase()).toBe('work');
    expect(engine.completedCycles()).toBe(1);
  });

  it('usa la pausa lunga dopo N cicli di lavoro', () => {
    const engine = createEngine();
    const cycles = PRESETS[0].cyclesBeforeLongBreak;
    const phases: string[] = [];

    for (let i = 0; i < cycles; i++) {
      engine.start();
      clock.advance(25 * MIN);
      engine.tick();
      phases.push(engine.phase());
      engine.start();
      clock.advance(engine.currentDurationMs());
      engine.tick();
    }

    expect(phases.slice(0, cycles - 1).every((p) => p === 'shortBreak')).toBe(true);
    expect(phases[cycles - 1]).toBe('longBreak');
    expect(engine.completedCycles()).toBe(cycles);
  });

  it('toggle avvia, mette in pausa e riprende', () => {
    const engine = createEngine();
    engine.toggle();
    expect(engine.status()).toBe('running');
    engine.toggle();
    expect(engine.status()).toBe('paused');
    engine.toggle();
    expect(engine.status()).toBe('running');
  });

  it('stop riporta a idle e azzera i cicli', () => {
    const engine = createEngine();
    engine.start();
    clock.advance(25 * MIN);
    engine.tick();
    engine.stop();
    expect(engine.status()).toBe('idle');
    expect(engine.phase()).toBe('work');
    expect(engine.completedCycles()).toBe(0);
    expect(engine.remainingMs()).toBe(25 * MIN);
  });

  it('cambia preset solo a sessione ferma', () => {
    const engine = createEngine();
    expect(engine.setPreset(PRESETS[1])).toBe(true);
    expect(engine.remainingMs()).toBe(50 * MIN);

    engine.start();
    expect(engine.setPreset(PRESETS[2])).toBe(false);
    expect(engine.preset().id).toBe(PRESETS[1].id);
  });

  it('accetta un preset personalizzato', () => {
    const engine = createEngine();
    const custom = createCustomPreset({
      workMinutes: 40,
      shortBreakMinutes: 7,
      longBreakMinutes: 20,
      cyclesBeforeLongBreak: 3,
    });
    expect(engine.setPreset(custom)).toBe(true);
    expect(engine.remainingMs()).toBe(40 * MIN);
  });

  describe('persistenza', () => {
    it('una ricarica riprende la sessione in corso con il tempo corretto', () => {
      const first = createEngine();
      first.start();
      clock.advance(10 * MIN);
      first.tick();

      clock.advance(3 * MIN); // la pagina è chiusa per 3 minuti
      const reloaded = createEngine();
      expect(reloaded.status()).toBe('running');
      expect(reloaded.remainingMs()).toBe(12 * MIN);
    });

    it('una ricarica riprende anche una pausa manuale', () => {
      const first = createEngine();
      first.start();
      clock.advance(8 * MIN);
      first.pause();

      clock.advance(60 * MIN);
      const reloaded = createEngine();
      expect(reloaded.status()).toBe('paused');
      expect(reloaded.remainingMs()).toBe(17 * MIN);
    });

    it('una ricarica dopo la scadenza segna la fase come terminata', () => {
      const first = createEngine();
      first.start();
      clock.advance(30 * MIN);

      const reloaded = createEngine();
      expect(reloaded.status()).toBe('finished');
      expect(reloaded.completedCycles()).toBe(1);
      expect(reloaded.phase()).toBe('shortBreak');
    });

    it('conserva il preset scelto', () => {
      const first = createEngine();
      first.setPreset(PRESETS[2]);
      const reloaded = createEngine();
      expect(reloaded.preset().id).toBe(PRESETS[2].id);
      expect(reloaded.remainingMs()).toBe(90 * MIN);
    });

    it('ignora dati salvati corrotti e riparte da idle', () => {
      storage.value = '{"version":1,"status":"running","endsAt":"non-un-numero"}';
      const engine = createEngine();
      expect(engine.status()).toBe('idle');
      expect(engine.remainingMs()).toBe(25 * MIN);
    });

    it('ignora il JSON non valido', () => {
      storage.value = '{non json';
      const engine = createEngine();
      expect(engine.status()).toBe('idle');
    });
  });
});

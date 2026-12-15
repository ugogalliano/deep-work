import {
  createCustomPreset,
  DEFAULT_PRESET,
  isValidPreset,
  MS_PER_MINUTE,
  nextPhaseAfterWork,
  PRESET_LIMITS,
  PRESETS,
  phaseDurationMs,
} from './timer.model';

describe('timer model', () => {
  it('offre i preset 25/5, 50/10 e 90/20', () => {
    expect(PRESETS.map((p) => p.name)).toEqual(['25/5', '50/10', '90/20']);
    expect(PRESETS.map((p) => [p.workMinutes, p.shortBreakMinutes])).toEqual([
      [25, 5],
      [50, 10],
      [90, 20],
    ]);
  });

  it('usa 25/5 come default', () => {
    expect(DEFAULT_PRESET.id).toBe('25-5');
  });

  it('calcola la durata di ogni fase in millisecondi', () => {
    const preset = PRESETS[0];
    expect(phaseDurationMs(preset, 'work')).toBe(25 * MS_PER_MINUTE);
    expect(phaseDurationMs(preset, 'shortBreak')).toBe(5 * MS_PER_MINUTE);
    expect(phaseDurationMs(preset, 'longBreak')).toBe(15 * MS_PER_MINUTE);
  });

  it('il preset personalizzato porta i valori nei limiti e li arrotonda', () => {
    const custom = createCustomPreset({
      workMinutes: 999,
      shortBreakMinutes: 0,
      longBreakMinutes: 12.4,
      cyclesBeforeLongBreak: 2.6,
    });
    expect(custom.workMinutes).toBe(PRESET_LIMITS.workMinutes.max);
    expect(custom.shortBreakMinutes).toBe(PRESET_LIMITS.shortBreakMinutes.min);
    expect(custom.longBreakMinutes).toBe(12);
    expect(custom.cyclesBeforeLongBreak).toBe(3);
    expect(isValidPreset(custom)).toBe(true);
  });

  it('pausa lunga ogni N cicli, corta negli altri casi', () => {
    const preset = PRESETS[0]; // 4 cicli
    expect(nextPhaseAfterWork(1, preset)).toBe('shortBreak');
    expect(nextPhaseAfterWork(2, preset)).toBe('shortBreak');
    expect(nextPhaseAfterWork(3, preset)).toBe('shortBreak');
    expect(nextPhaseAfterWork(4, preset)).toBe('longBreak');
    expect(nextPhaseAfterWork(5, preset)).toBe('shortBreak');
    expect(nextPhaseAfterWork(8, preset)).toBe('longBreak');
  });

  it('riconosce i preset validi e scarta quelli corrotti', () => {
    expect(isValidPreset(PRESETS[1])).toBe(true);
    expect(isValidPreset(null)).toBe(false);
    expect(isValidPreset({ ...PRESETS[0], workMinutes: 0 })).toBe(false);
    expect(isValidPreset({ ...PRESETS[0], workMinutes: 25.5 })).toBe(false);
    expect(isValidPreset({ ...PRESETS[0], id: 42 })).toBe(false);
  });
});

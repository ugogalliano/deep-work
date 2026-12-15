export const MS_PER_MINUTE = 60_000;

export type TimerPhase = 'work' | 'shortBreak' | 'longBreak';

/**
 * - idle: nessuna sessione attiva, pronto a partire con un lavoro.
 * - running: lavoro in corso.
 * - break: pausa in corso.
 * - paused: in pausa manuale (la fase è in `phase`).
 * - finished: una fase è terminata; `phase` indica quella successiva, in attesa di avvio.
 */
export type TimerStatus = 'idle' | 'running' | 'break' | 'paused' | 'finished';

export interface TimerPreset {
  readonly id: string;
  readonly name: string;
  readonly workMinutes: number;
  readonly shortBreakMinutes: number;
  readonly longBreakMinutes: number;
  readonly cyclesBeforeLongBreak: number;
}

export interface CustomPresetValues {
  readonly workMinutes: number;
  readonly shortBreakMinutes: number;
  readonly longBreakMinutes: number;
  readonly cyclesBeforeLongBreak: number;
}

export const PRESET_LIMITS = {
  workMinutes: { min: 1, max: 240 },
  shortBreakMinutes: { min: 1, max: 60 },
  longBreakMinutes: { min: 1, max: 120 },
  cyclesBeforeLongBreak: { min: 1, max: 12 },
} as const;

/** Preset predefiniti. Le pause lunghe sono un default ragionevole per ciascun preset. */
export const PRESETS: readonly TimerPreset[] = [
  {
    id: '25-5',
    name: '25/5',
    workMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    cyclesBeforeLongBreak: 4,
  },
  {
    id: '50-10',
    name: '50/10',
    workMinutes: 50,
    shortBreakMinutes: 10,
    longBreakMinutes: 20,
    cyclesBeforeLongBreak: 4,
  },
  {
    id: '90-20',
    name: '90/20',
    workMinutes: 90,
    shortBreakMinutes: 20,
    longBreakMinutes: 30,
    cyclesBeforeLongBreak: 4,
  },
];

export const DEFAULT_PRESET: TimerPreset = PRESETS[0];

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)));
}

/** Crea un preset personalizzato, portando ogni valore nei limiti consentiti. */
export function createCustomPreset(values: CustomPresetValues): TimerPreset {
  return {
    id: 'custom',
    name: 'Personalizzato',
    workMinutes: clamp(
      values.workMinutes,
      PRESET_LIMITS.workMinutes.min,
      PRESET_LIMITS.workMinutes.max,
    ),
    shortBreakMinutes: clamp(
      values.shortBreakMinutes,
      PRESET_LIMITS.shortBreakMinutes.min,
      PRESET_LIMITS.shortBreakMinutes.max,
    ),
    longBreakMinutes: clamp(
      values.longBreakMinutes,
      PRESET_LIMITS.longBreakMinutes.min,
      PRESET_LIMITS.longBreakMinutes.max,
    ),
    cyclesBeforeLongBreak: clamp(
      values.cyclesBeforeLongBreak,
      PRESET_LIMITS.cyclesBeforeLongBreak.min,
      PRESET_LIMITS.cyclesBeforeLongBreak.max,
    ),
  };
}

function isInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

export function isValidPreset(value: unknown): value is TimerPreset {
  if (typeof value !== 'object' || value === null) return false;
  const p = value as Record<string, unknown>;
  return (
    typeof p['id'] === 'string' &&
    typeof p['name'] === 'string' &&
    isInRange(p['workMinutes'], PRESET_LIMITS.workMinutes.min, PRESET_LIMITS.workMinutes.max) &&
    isInRange(
      p['shortBreakMinutes'],
      PRESET_LIMITS.shortBreakMinutes.min,
      PRESET_LIMITS.shortBreakMinutes.max,
    ) &&
    isInRange(
      p['longBreakMinutes'],
      PRESET_LIMITS.longBreakMinutes.min,
      PRESET_LIMITS.longBreakMinutes.max,
    ) &&
    isInRange(
      p['cyclesBeforeLongBreak'],
      PRESET_LIMITS.cyclesBeforeLongBreak.min,
      PRESET_LIMITS.cyclesBeforeLongBreak.max,
    )
  );
}

export function phaseDurationMs(preset: TimerPreset, phase: TimerPhase): number {
  switch (phase) {
    case 'work':
      return preset.workMinutes * MS_PER_MINUTE;
    case 'shortBreak':
      return preset.shortBreakMinutes * MS_PER_MINUTE;
    case 'longBreak':
      return preset.longBreakMinutes * MS_PER_MINUTE;
  }
}

/**
 * Dopo un lavoro completato (`completedCycles` già incrementato), la pausa è lunga
 * ogni `cyclesBeforeLongBreak` cicli, corta altrimenti.
 */
export function nextPhaseAfterWork(completedCycles: number, preset: TimerPreset): TimerPhase {
  return completedCycles % preset.cyclesBeforeLongBreak === 0 ? 'longBreak' : 'shortBreak';
}

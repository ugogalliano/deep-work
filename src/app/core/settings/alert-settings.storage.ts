import { InjectionToken } from '@angular/core';

const STORAGE_KEY = 'deep-work:alerts';

export const AMBIENT_KINDS = ['off', 'white', 'brown', 'rain'] as const;
export type AmbientKind = (typeof AMBIENT_KINDS)[number];

export interface AlertPreferences {
  readonly chimeEnabled: boolean;
  /** Volume del suono di fine fase, da 0 a 1. */
  readonly chimeVolume: number;
  readonly ambient: AmbientKind;
  /** Volume del suono ambientale, da 0 a 1. */
  readonly ambientVolume: number;
  readonly notificationsEnabled: boolean;
  /** L'invito ad attivare le notifiche è già stato mostrato. */
  readonly notificationPromptDone: boolean;
  readonly keepScreenOn: boolean;
}

export const DEFAULT_ALERT_PREFERENCES: AlertPreferences = {
  chimeEnabled: true,
  chimeVolume: 0.6,
  ambient: 'off',
  ambientVolume: 0.4,
  notificationsEnabled: false,
  notificationPromptDone: false,
  keepScreenOn: true,
};

export interface AlertSettingsStorage {
  load(): string | null;
  save(serialized: string): void;
}

export const ALERT_SETTINGS_STORAGE = new InjectionToken<AlertSettingsStorage>(
  'AlertSettingsStorage',
  {
    providedIn: 'root',
    factory: () => ({
      load: () => {
        try {
          return localStorage.getItem(STORAGE_KEY);
        } catch {
          return null;
        }
      },
      save: (serialized) => {
        try {
          localStorage.setItem(STORAGE_KEY, serialized);
        } catch {
          // Le preferenze restano valide in memoria per questa visita.
        }
      },
    }),
  },
);

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function volume(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(1, Math.max(0, value))
    : fallback;
}

/** Ogni campo mancante o non valido torna al default, senza perdere gli altri. */
export function parseAlertPreferences(raw: string | null): AlertPreferences {
  const d = DEFAULT_ALERT_PREFERENCES;
  let data: unknown;
  try {
    data = JSON.parse(raw ?? 'null');
  } catch {
    return d;
  }
  if (typeof data !== 'object' || data === null) return d;
  const p = data as Record<string, unknown>;

  return {
    chimeEnabled: bool(p['chimeEnabled'], d.chimeEnabled),
    chimeVolume: volume(p['chimeVolume'], d.chimeVolume),
    ambient: AMBIENT_KINDS.find((kind) => kind === p['ambient']) ?? d.ambient,
    ambientVolume: volume(p['ambientVolume'], d.ambientVolume),
    notificationsEnabled: bool(p['notificationsEnabled'], d.notificationsEnabled),
    notificationPromptDone: bool(p['notificationPromptDone'], d.notificationPromptDone),
    keepScreenOn: bool(p['keepScreenOn'], d.keepScreenOn),
  };
}

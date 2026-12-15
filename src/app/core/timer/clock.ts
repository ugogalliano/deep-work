import { InjectionToken } from '@angular/core';

/** Sorgente del tempo. Iniettabile così i test possono controllare lo scorrere del tempo. */
export interface Clock {
  now(): number;
}

export const CLOCK = new InjectionToken<Clock>('Clock', {
  providedIn: 'root',
  factory: () => ({ now: () => Date.now() }),
});

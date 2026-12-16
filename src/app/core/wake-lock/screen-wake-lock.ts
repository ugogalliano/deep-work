import { InjectionToken } from '@angular/core';

export interface ScreenWakeLock {
  /** Chiede di tenere acceso lo schermo, oppure rilascia il blocco. */
  set(wanted: boolean): void;
  /** Il browser rilascia il blocco quando il tab è nascosto: al ritorno va richiesto. */
  reacquire(): void;
}

class BrowserWakeLock implements ScreenWakeLock {
  private wanted = false;
  private pending = false;
  private sentinel: WakeLockSentinel | null = null;

  set(wanted: boolean): void {
    this.wanted = wanted;
    if (wanted) {
      void this.acquire();
    } else {
      void this.sentinel?.release().catch(() => undefined);
      this.sentinel = null;
    }
  }

  reacquire(): void {
    if (this.wanted) void this.acquire();
  }

  private async acquire(): Promise<void> {
    if (this.pending || (this.sentinel && !this.sentinel.released)) return;
    if (typeof navigator === 'undefined' || !navigator.wakeLock) return;

    this.pending = true;
    try {
      const sentinel = await navigator.wakeLock.request('screen');
      // La sessione può essere finita mentre la richiesta era in corso.
      if (this.wanted) this.sentinel = sentinel;
      else await sentinel.release();
    } catch {
      // Tab nascosto o batteria scarica: si riprova al prossimo ritorno in primo piano.
    } finally {
      this.pending = false;
    }
  }
}

export const SCREEN_WAKE_LOCK = new InjectionToken<ScreenWakeLock>('ScreenWakeLock', {
  providedIn: 'root',
  factory: () => new BrowserWakeLock(),
});

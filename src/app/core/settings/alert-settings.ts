import { inject, Injectable, signal } from '@angular/core';
import {
  ALERT_SETTINGS_STORAGE,
  AlertPreferences,
  parseAlertPreferences,
} from './alert-settings.storage';

/** Preferenze di suoni, notifiche e schermo, salvate solo sul dispositivo. */
@Injectable({ providedIn: 'root' })
export class AlertSettings {
  private readonly storage = inject(ALERT_SETTINGS_STORAGE);
  private readonly state = signal(parseAlertPreferences(this.storage.load()));

  readonly preferences = this.state.asReadonly();

  update(changes: Partial<AlertPreferences>): void {
    this.state.update((current) => ({ ...current, ...changes }));
    this.storage.save(JSON.stringify({ version: 1, ...this.state() }));
  }
}

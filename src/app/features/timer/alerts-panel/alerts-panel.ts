import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { SessionAlerts } from '../../../core/alerts/session-alerts';
import { AlertSettings } from '../../../core/settings/alert-settings';
import { AmbientKind } from '../../../core/settings/alert-settings.storage';

const AMBIENT_OPTIONS: readonly { value: AmbientKind; label: string }[] = [
  { value: 'off', label: 'Nessuno' },
  { value: 'white', label: 'Rumore bianco' },
  { value: 'brown', label: 'Rumore marrone' },
  { value: 'rain', label: 'Pioggia' },
];

/** Suoni, notifiche e schermo acceso. Confluirà nelle impostazioni (Fase 6). */
@Component({
  selector: 'app-alerts-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './alerts-panel.html',
  styleUrl: './alerts-panel.scss',
})
export class AlertsPanel {
  protected readonly settings = inject(AlertSettings);
  protected readonly alerts = inject(SessionAlerts);

  protected readonly ambientOptions = AMBIENT_OPTIONS;
  protected readonly preferences = this.settings.preferences;
  protected readonly notificationsOn = computed(
    () => this.preferences().notificationsEnabled && this.alerts.permission() === 'granted',
  );

  protected checked(event: Event): boolean {
    return (event.target as HTMLInputElement).checked;
  }

  /** Lo slider va da 0 a 100, le preferenze da 0 a 1. */
  protected level(event: Event): number {
    return Number((event.target as HTMLInputElement).value) / 100;
  }

  protected percent(volume: number): number {
    return Math.round(volume * 100);
  }

  protected async toggleNotifications(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    if (!input.checked) {
      this.settings.update({ notificationsEnabled: false });
      return;
    }
    await this.alerts.enableNotifications();
    // Permesso negato: la casella torna spenta.
    input.checked = this.notificationsOn();
  }
}

import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { SessionAlerts } from '../../../core/alerts/session-alerts';

/** Invito discreto ad attivare le notifiche, durante la prima sessione. */
@Component({
  selector: 'app-notification-prompt',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './notification-prompt.html',
  styleUrl: './notification-prompt.scss',
})
export class NotificationPrompt {
  protected readonly alerts = inject(SessionAlerts);
}

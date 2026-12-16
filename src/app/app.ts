import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SessionAlerts } from './core/alerts/session-alerts';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: '<router-outlet />',
})
export class App {
  constructor() {
    // Suoni, notifiche e wake lock valgono in ogni pagina, non solo nel timer.
    inject(SessionAlerts);
  }
}

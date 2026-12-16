import { InjectionToken } from '@angular/core';

export type NotifierPermission = NotificationPermission | 'unsupported';

export interface Notifier {
  permission(): NotifierPermission;
  request(): Promise<NotifierPermission>;
  show(title: string, body: string): void;
}

function permission(): NotifierPermission {
  return typeof Notification === 'undefined' ? 'unsupported' : Notification.permission;
}

export const NOTIFIER = new InjectionToken<Notifier>('Notifier', {
  providedIn: 'root',
  factory: () => ({
    permission,
    request: async () => {
      if (typeof Notification === 'undefined') return 'unsupported';
      try {
        return await Notification.requestPermission();
      } catch {
        return permission();
      }
    },
    show: (title, body) => {
      if (permission() !== 'granted') return;
      try {
        const notification = new Notification(title, { body, tag: 'deep-work:phase' });
        notification.onclick = () => {
          window.focus();
          notification.close();
        };
      } catch {
        // Alcuni browser mobili richiedono un service worker (Fase 7): resta il suono.
      }
    },
  }),
});

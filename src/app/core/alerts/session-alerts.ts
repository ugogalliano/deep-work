import { DOCUMENT } from '@angular/common';
import { computed, DestroyRef, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { AUDIO_OUTPUT } from '../audio/audio-output';
import { NOTIFIER } from '../notifications/notifier';
import { AlertSettings } from '../settings/alert-settings';
import { AlertPreferences } from '../settings/alert-settings.storage';
import { CLOCK } from '../timer/clock';
import { PhaseCompletion, TimerEngine } from '../timer/timer-engine';
import { SCREEN_WAKE_LOCK } from '../wake-lock/screen-wake-lock';

/** Oltre questo ritardo (computer sospeso) l'avviso non serve più. */
const STALE_AFTER_MS = 5 * 60_000;

/** Collega il timer a suoni, notifiche e wake lock. Creato una sola volta dall'app. */
@Injectable({ providedIn: 'root' })
export class SessionAlerts {
  private readonly engine = inject(TimerEngine);
  private readonly settings = inject(AlertSettings);
  private readonly audio = inject(AUDIO_OUTPUT);
  private readonly notifier = inject(NOTIFIER);
  private readonly wakeLock = inject(SCREEN_WAKE_LOCK);
  private readonly clock = inject(CLOCK);
  private readonly document = inject(DOCUMENT);

  private readonly permissionState = signal(this.notifier.permission());
  readonly permission = this.permissionState.asReadonly();

  /** Invito gentile: solo durante la prima sessione, mai prima di averla avviata. */
  readonly showNotificationPrompt = computed(
    () =>
      this.engine.isActive() &&
      this.permissionState() === 'default' &&
      !this.settings.preferences().notificationPromptDone,
  );

  constructor() {
    this.syncAudio();
    this.watchPhaseEnd();
    this.expireNotificationPrompt();
    effect(() => this.wakeLock.set(this.keepScreenOn() && this.engine.isActive()));
    this.listen();
  }

  previewChime(): void {
    this.audio.previewChime();
  }

  dismissNotificationPrompt(): void {
    this.settings.update({ notificationPromptDone: true });
  }

  /** Va chiamato da un clic: il browser mostra la sua richiesta solo così. */
  async enableNotifications(): Promise<void> {
    this.dismissNotificationPrompt();
    const result = await this.notifier.request();
    this.permissionState.set(result);
    this.settings.update({ notificationsEnabled: result === 'granted' });
  }

  // Ogni preferenza è isolata in un computed: cambiarne una non riavvia gli altri effetti.
  private readonly chimeEnabled = this.preference('chimeEnabled');
  private readonly keepScreenOn = this.preference('keepScreenOn');

  private preference<K extends keyof AlertPreferences>(key: K) {
    return computed(() => this.settings.preferences()[key]);
  }

  private syncAudio(): void {
    const chimeVolume = this.preference('chimeVolume');
    const ambientVolume = this.preference('ambientVolume');
    const ambient = this.preference('ambient');

    effect(() => this.audio.setChimeVolume(chimeVolume()));
    effect(() => this.audio.setAmbientVolume(ambientVolume()));

    effect(() => {
      const kind = ambient();
      this.audio.setAmbient(this.engine.status() === 'running' && kind !== 'off' ? kind : null);
    });

    effect(() => {
      const status = this.engine.status();
      const endsAt = this.engine.endsAt();
      const enabled = this.chimeEnabled();
      // Se l'audio si sblocca dopo (es. ricarica a sessione in corso), si riprogramma.
      this.audio.ready();
      if (enabled && this.engine.isActive() && endsAt !== null) {
        this.audio.scheduleChime(endsAt - this.clock.now());
      } else if (!enabled || status !== 'finished') {
        this.audio.cancelChime();
      }
    });
  }

  private watchPhaseEnd(): void {
    // Un timeout singolo fino alla scadenza subisce meno rallentamenti di un intervallo.
    effect((onCleanup) => {
      const endsAt = this.engine.endsAt();
      if (!this.engine.isActive() || endsAt === null) return;
      const id = setTimeout(() => this.engine.tick(), Math.max(0, endsAt - this.clock.now()));
      onCleanup(() => clearTimeout(id));
    });

    effect(() => {
      const completion = this.engine.completion();
      if (completion) untracked(() => this.announce(completion));
    });
  }

  private announce({ phase, endedAt }: PhaseCompletion): void {
    if (this.clock.now() - endedAt > STALE_AFTER_MS) {
      this.audio.cancelChime();
      return;
    }
    const preferences = this.settings.preferences();
    if (preferences.chimeEnabled) this.audio.completeChime();

    // Se l'app è davanti agli occhi, la notifica sarebbe solo rumore.
    const away = this.document.visibilityState === 'hidden' || !this.document.hasFocus();
    if (!preferences.notificationsEnabled || !away) return;
    if (phase === 'work') this.notifier.show('Focus completato', 'È il momento di una pausa.');
    else this.notifier.show('Pausa terminata', 'Pronto per un nuovo focus?');
  }

  /** L'invito ignorato non torna nelle sessioni successive. */
  private expireNotificationPrompt(): void {
    let prompted = false;
    effect(() => {
      if (this.showNotificationPrompt()) {
        prompted = true;
      } else if (prompted && !this.engine.isActive() && this.engine.status() !== 'paused') {
        prompted = false;
        untracked(() => this.dismissNotificationPrompt());
      }
    });
  }

  private listen(): void {
    const unlock = (): void => {
      const { chimeEnabled, ambient } = this.settings.preferences();
      if (chimeEnabled || ambient !== 'off') this.audio.unlock();
    };
    const onVisible = (): void => {
      if (this.document.visibilityState !== 'visible') return;
      this.permissionState.set(this.notifier.permission());
      this.wakeLock.reacquire();
      this.engine.tick();
    };
    // In fase di cattura: l'audio è sbloccato prima che il clic avvii il timer.
    // `click` copre il tocco, che non sempre sblocca l'audio su `pointerdown`.
    const gestures = ['pointerdown', 'click', 'keydown'] as const;
    for (const type of gestures) this.document.addEventListener(type, unlock, true);
    // Attivando un suono dal pannello, la preferenza cambia solo con `change`, dopo il clic:
    // lo si ascolta in risalita, quando il componente l'ha già salvata.
    this.document.addEventListener('change', unlock);
    this.document.addEventListener('visibilitychange', onVisible);

    inject(DestroyRef).onDestroy(() => {
      for (const type of gestures) this.document.removeEventListener(type, unlock, true);
      this.document.removeEventListener('change', unlock);
      this.document.removeEventListener('visibilitychange', onVisible);
      this.audio.cancelChime();
      this.audio.setAmbient(null);
      this.wakeLock.set(false);
    });
  }
}

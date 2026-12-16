import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  HostListener,
  inject,
  Injector,
  afterNextRender,
  ElementRef,
  signal,
  viewChild,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { SessionJournal } from '../../../core/session/session-journal';
import { formatClock, phaseLabel, spokenRemaining, tabTitle } from '../../../core/timer/format';
import { TimerEngine } from '../../../core/timer/timer-engine';
import { TimerPreset } from '../../../core/timer/timer.model';
import { AlertsPanel } from '../alerts-panel/alerts-panel';
import { NotificationPrompt } from '../notification-prompt/notification-prompt';
import { PresetSelector } from '../preset-selector/preset-selector';
import { ProgressRing } from '../progress-ring/progress-ring';
import { ReviewResult, SessionReview } from '../session-review/session-review';
import { ThoughtParking } from '../thought-parking/thought-parking';

const TICK_INTERVAL_MS = 250;
const MS_PER_MINUTE = 60_000;

/** Elementi in cui la barra spaziatrice ha già un significato proprio. */
const SPACE_OWNERS = 'input, textarea, select, button, a, summary, [contenteditable="true"]';

@Component({
  selector: 'app-timer-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AlertsPanel,
    NotificationPrompt,
    PresetSelector,
    ProgressRing,
    SessionReview,
    ThoughtParking,
  ],
  templateUrl: './timer-page.html',
  styleUrl: './timer-page.scss',
  host: { '[class.zen]': 'zen()' },
})
export class TimerPage {
  protected readonly engine = inject(TimerEngine);
  protected readonly journal = inject(SessionJournal);
  private readonly title = inject(Title);
  private readonly injector = inject(Injector);
  private readonly primary = viewChild<ElementRef<HTMLButtonElement>>('primary');

  protected readonly zen = signal(false);
  protected readonly copyMessage = signal('');
  private fullscreenEntered = false;

  private readonly parking = viewChild(ThoughtParking);

  protected readonly clock = computed(() => formatClock(this.engine.remainingMs()));
  protected readonly label = computed(() => phaseLabel(this.engine.phase()));
  protected readonly isBreak = computed(() => this.engine.phase() !== 'work');

  /** Un lavoro sta per iniziare: fermo, oppure in attesa dopo una pausa. */
  protected readonly awaitingWork = computed(() => {
    const status = this.engine.status();
    return (status === 'idle' || status === 'finished') && this.engine.phase() === 'work';
  });

  /** Un lavoro è appena finito e va rivisto prima di proseguire. */
  protected readonly awaitingReview = computed(
    () =>
      this.engine.status() === 'finished' &&
      this.engine.phase() !== 'work' &&
      this.journal.active(),
  );

  protected readonly inProgress = computed(() => {
    const status = this.engine.status();
    return status === 'running' || status === 'break' || status === 'paused';
  });

  protected readonly canLogDistraction = computed(
    () => this.engine.phase() === 'work' && this.inProgress() && this.journal.active(),
  );

  /** Testo per lo screen reader: cambia solo a ogni minuto o cambio di stato. */
  protected readonly announcement = computed(() => {
    const status = this.engine.status();
    const label = this.label();
    switch (status) {
      case 'idle':
        return '';
      case 'finished':
        return this.awaitingReview()
          ? "Sessione completata. Valuta com'è andata."
          : `Fase terminata. Prossima: ${label}.`;
      default: {
        const minutes = Math.max(1, Math.ceil(this.engine.remainingMs() / MS_PER_MINUTE));
        const prefix = status === 'paused' ? `${label} in pausa` : label;
        return `${prefix}: ${spokenRemaining(minutes * MS_PER_MINUTE)} rimanenti.`;
      }
    }
  });

  protected readonly primaryLabel = computed(() => {
    switch (this.engine.status()) {
      case 'finished':
        return `Avvia ${this.label()}`;
      case 'paused':
        return 'Riprendi';
      case 'running':
      case 'break':
        return 'Pausa';
      default:
        return 'Avvia';
    }
  });

  constructor() {
    // Il tempo rimanente si calcola dall'orologio: il tick serve ad aggiornare la UI
    // e a chiudere la fase. Gira solo mentre qualcosa è in corso.
    effect((onCleanup) => {
      if (!this.engine.isActive()) return;
      const id = setInterval(() => this.engine.tick(), TICK_INTERVAL_MS);
      onCleanup(() => clearInterval(id));
    });

    effect(() => {
      this.title.setTitle(
        tabTitle(this.engine.status(), this.engine.phase(), this.engine.remainingMs()),
      );
    });

    inject(DestroyRef).onDestroy(() => {
      this.title.setTitle(tabTitle('idle', 'work', 0));
      if (this.fullscreenEntered && document.fullscreenElement) void document.exitFullscreen();
    });
  }

  protected onPresetChange(preset: TimerPreset): void {
    this.engine.setPreset(preset);
  }

  protected start(): void {
    const startingWork = this.awaitingWork();
    this.engine.start();
    if (startingWork && this.engine.status() === 'running') this.journal.begin();
    this.focusPrimary();
  }

  /** Dopo un cambio di schermata il focus non deve finire su <body>. */
  private focusPrimary(): void {
    afterNextRender(() => this.primary()?.nativeElement.focus(), { injector: this.injector });
  }

  protected toggle(): void {
    if (this.awaitingWork() || this.engine.status() === 'finished') this.start();
    else this.engine.toggle();
  }

  protected stop(): void {
    this.engine.stop();
    this.journal.abandon();
  }

  protected onIntention(event: Event): void {
    this.journal.setIntention((event.target as HTMLInputElement).value);
  }

  protected readonly parkThought = (text: string): boolean => this.journal.parkThought(text);

  protected finishReview(result: ReviewResult): void {
    // Il riepilogo verrà salvato nella cronologia con la Fase 5.
    this.journal.complete(result.rating);
    this.copyMessage.set('');
    this.focusPrimary();
  }

  protected async copyThoughts(): Promise<void> {
    const text = this.journal
      .thoughts()
      .map((t) => `- ${t.text}`)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      this.copyMessage.set('Pensieri copiati.');
    } catch {
      this.copyMessage.set('Copia non riuscita: i pensieri restano nella lista.');
    }
  }

  protected async toggleZen(): Promise<void> {
    if (this.zen()) {
      await this.leaveZen();
      return;
    }
    this.zen.set(true);
    try {
      await document.documentElement.requestFullscreen();
      this.fullscreenEntered = true;
      // Zen disattivato mentre la richiesta era in corso: esci anche dallo schermo intero.
      if (!this.zen()) await this.leaveZen();
    } catch {
      // Schermo intero non supportato o rifiutato: la modalità zen funziona comunque.
    }
  }

  private async leaveZen(): Promise<void> {
    this.zen.set(false);
    if (this.fullscreenEntered && document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        // Già uscito.
      }
    }
    this.fullscreenEntered = false;
  }

  @HostListener('document:fullscreenchange')
  protected onFullscreenChange(): void {
    // L'utente è uscito dallo schermo intero (es. con Esc): esce anche dalla modalità zen.
    if (this.fullscreenEntered && !document.fullscreenElement) {
      this.fullscreenEntered = false;
      this.zen.set(false);
    }
  }

  @HostListener('document:visibilitychange')
  protected onVisibilityChange(): void {
    // Un tab in background può rallentare gli intervalli: al ritorno riallinea subito.
    this.engine.tick();
  }

  @HostListener('document:keydown', ['$event'])
  protected onKeydown(event: KeyboardEvent): void {
    if (event.repeat || event.ctrlKey || event.metaKey) return;

    if (event.altKey) {
      this.onAltShortcut(event);
      return;
    }

    if (event.code === 'Escape' && this.zen() && !document.fullscreenElement) {
      void this.leaveZen();
      return;
    }

    if (event.code === 'Space' && !this.awaitingReview()) {
      const target = event.target as Element | null;
      if (target?.closest(SPACE_OWNERS)) return;
      event.preventDefault();
      this.toggle();
    }
  }

  private onAltShortcut(event: KeyboardEvent): void {
    switch (event.code) {
      case 'KeyP': {
        const parking = this.parking();
        if (!parking) return;
        event.preventDefault();
        parking.focus();
        break;
      }
      case 'KeyD':
        if (!this.canLogDistraction()) return;
        event.preventDefault();
        this.journal.registerDistraction();
        break;
      case 'KeyZ':
        event.preventDefault();
        void this.toggleZen();
        break;
    }
  }
}

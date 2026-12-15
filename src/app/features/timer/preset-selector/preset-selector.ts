import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import {
  createCustomPreset,
  PRESET_LIMITS,
  PRESETS,
  TimerPreset,
} from '../../../core/timer/timer.model';

/** Scelta del preset: 25/5, 50/10, 90/20 o personalizzato. */
@Component({
  selector: 'app-preset-selector',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './preset-selector.html',
  styleUrl: './preset-selector.scss',
})
export class PresetSelector {
  readonly preset = input.required<TimerPreset>();
  readonly disabled = input(false);
  readonly presetChange = output<TimerPreset>();

  protected readonly presets = PRESETS;
  protected readonly limits = PRESET_LIMITS;
  protected readonly selectedId = computed(() => this.preset().id);
  protected readonly customOpen = signal(false);

  protected readonly work = signal(this.initial('workMinutes'));
  protected readonly short = signal(this.initial('shortBreakMinutes'));
  protected readonly long = signal(this.initial('longBreakMinutes'));
  protected readonly cycles = signal(this.initial('cyclesBeforeLongBreak'));

  constructor() {
    // Dopo una ricarica con un preset personalizzato, i campi mostrano i suoi valori.
    effect(() => {
      const current = this.preset();
      if (current.id === 'custom') this.fill(current);
    });
  }

  private fill(current: TimerPreset): void {
    this.work.set(current.workMinutes);
    this.short.set(current.shortBreakMinutes);
    this.long.set(current.longBreakMinutes);
    this.cycles.set(current.cyclesBeforeLongBreak);
  }

  private initial(key: keyof typeof PRESET_LIMITS): number {
    const base = PRESETS[0];
    return base[key];
  }

  protected choose(preset: TimerPreset): void {
    this.customOpen.set(false);
    this.presetChange.emit(preset);
  }

  protected openCustom(): void {
    this.fill(this.preset());
    this.customOpen.set(true);
  }

  protected applyCustom(): void {
    this.presetChange.emit(
      createCustomPreset({
        workMinutes: this.work(),
        shortBreakMinutes: this.short(),
        longBreakMinutes: this.long(),
        cyclesBeforeLongBreak: this.cycles(),
      }),
    );
  }

  protected num(event: Event): number {
    const value = Number((event.target as HTMLInputElement).value);
    return Number.isFinite(value) ? value : 0;
  }
}

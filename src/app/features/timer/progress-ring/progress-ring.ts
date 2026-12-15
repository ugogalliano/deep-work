import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

const RADIUS = 90;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** Anello di avanzamento decorativo: il contenuto proiettato (il tempo) sta al centro. */
@Component({
  selector: 'app-progress-ring',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './progress-ring.html',
  styleUrl: './progress-ring.scss',
})
export class ProgressRing {
  /** Avanzamento da 0 a 1. */
  readonly progress = input.required<number>();

  protected readonly radius = RADIUS;
  protected readonly circumference = CIRCUMFERENCE;
  protected readonly offset = computed(() => {
    const clamped = Math.min(1, Math.max(0, this.progress()));
    return CIRCUMFERENCE * (1 - clamped);
  });
}

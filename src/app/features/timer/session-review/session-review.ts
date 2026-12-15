import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { RATING_LABELS, SessionRating } from '../../../core/session/session-journal';
import { ParkedThought } from '../../../core/session/session-journal.storage';

export interface ReviewResult {
  readonly rating: SessionRating | null;
}

/** Fine sessione: valutazione rapida (1–3) e revisione dei pensieri parcheggiati. */
@Component({
  selector: 'app-session-review',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './session-review.html',
  styleUrl: './session-review.scss',
})
export class SessionReview {
  readonly intention = input('');
  readonly distractions = input(0);
  /** Messaggio di esito per azioni come "Copia tutti". */
  readonly status = input('');
  readonly thoughts = input.required<readonly ParkedThought[]>();

  readonly remove = output<string>();
  readonly copyAll = output<void>();
  readonly done = output<ReviewResult>();

  protected readonly ratings: readonly SessionRating[] = [1, 2, 3];
  protected readonly labels = RATING_LABELS;
  protected readonly rating = signal<SessionRating | null>(null);

  private readonly title = viewChild.required<ElementRef<HTMLElement>>('title');

  constructor() {
    // La revisione compare al posto dei controlli: porta il focus sul titolo.
    afterNextRender(() => this.title().nativeElement.focus());
  }

  protected finish(): void {
    this.done.emit({ rating: this.rating() });
  }

  protected skip(): void {
    this.done.emit({ rating: null });
  }
}

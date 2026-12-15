import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { MAX_THOUGHT_LENGTH } from '../../../core/session/session-journal.storage';

/**
 * Parcheggio pensieri: un campo rapido per annotare ciò che distrae, senza lasciare il lavoro.
 * Invio parcheggia il pensiero e tiene il focus nel campo, pronto per il successivo.
 */
@Component({
  selector: 'app-thought-parking',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './thought-parking.html',
  styleUrl: './thought-parking.scss',
})
export class ThoughtParking {
  /** Parcheggia il testo; restituisce `false` se non è stato salvato. */
  readonly parker = input.required<(text: string) => boolean>();

  protected readonly maxLength = MAX_THOUGHT_LENGTH;
  protected readonly text = signal('');
  protected readonly feedback = signal('');

  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');

  /** Porta il focus sul campo (scorciatoia da tastiera). */
  focus(): void {
    this.field().nativeElement.focus();
  }

  protected submit(event: Event): void {
    event.preventDefault();
    const value = this.text().trim();
    if (value === '') return;
    if (this.parker()(value)) {
      this.text.set('');
      this.feedback.set('Pensiero parcheggiato. Torna al lavoro.');
    } else {
      this.feedback.set('Non salvato: la lista è piena. Elimina qualche pensiero nella revisione.');
    }
    this.field().nativeElement.focus();
  }
}

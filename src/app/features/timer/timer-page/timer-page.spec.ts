import { TestBed } from '@angular/core/testing';
import { ComponentFixture } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { JOURNAL_STORAGE, JournalStorage } from '../../../core/session/session-journal.storage';
import { SessionJournal } from '../../../core/session/session-journal';
import { CLOCK, Clock } from '../../../core/timer/clock';
import { TIMER_STATE_STORAGE, TimerStateStorage } from '../../../core/timer/timer-state.storage';
import { TimerEngine } from '../../../core/timer/timer-engine';
import { TimerPage } from './timer-page';

class FakeClock implements Clock {
  private time = 1_000_000_000;
  now(): number {
    return this.time;
  }
  advance(ms: number): void {
    this.time += ms;
  }
}

class MemoryStorage implements TimerStateStorage, JournalStorage {
  value: string | null = null;
  load(): string | null {
    return this.value;
  }
  save(serialized: string): void {
    this.value = serialized;
  }
}

describe('TimerPage', () => {
  let clock: FakeClock;
  let fixture: ComponentFixture<TimerPage>;
  let el: HTMLElement;
  let engine: TimerEngine;
  let journal: SessionJournal;

  const q = <T extends HTMLElement>(selector: string): T | null => el.querySelector<T>(selector);
  const buttonByText = (text: string): HTMLButtonElement | undefined =>
    Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.trim() === text);

  async function render(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function press(key: { code: string; altKey?: boolean }, target: Element = document.body): void {
    target.dispatchEvent(new KeyboardEvent('keydown', { ...key, bubbles: true, cancelable: true }));
  }

  beforeEach(async () => {
    clock = new FakeClock();
    TestBed.configureTestingModule({
      imports: [TimerPage],
      providers: [
        { provide: CLOCK, useValue: clock },
        { provide: TIMER_STATE_STORAGE, useValue: new MemoryStorage() },
        { provide: JOURNAL_STORAGE, useValue: new MemoryStorage() },
      ],
    });
    fixture = TestBed.createComponent(TimerPage);
    el = fixture.nativeElement as HTMLElement;
    engine = TestBed.inject(TimerEngine);
    journal = TestBed.inject(SessionJournal);
    await render();
  });

  it('da fermo mostra 25:00, il campo intenzione e il pulsante Avvia', () => {
    expect(q('.time')?.textContent?.trim()).toBe('25:00');
    expect(q('#intention-input')).not.toBeNull();
    expect(buttonByText('Avvia')).toBeDefined();
    expect(q('app-thought-parking')).toBeNull();
  });

  it("avviando, l'intenzione entra nella sessione e compaiono parcheggio e distrazioni", async () => {
    const input = q<HTMLInputElement>('#intention-input')!;
    input.value = 'Scrivere il capitolo 2';
    input.dispatchEvent(new Event('input'));

    buttonByText('Avvia')!.click();
    await render();

    expect(engine.status()).toBe('running');
    expect(journal.active()).toBe(true);
    expect(journal.intention()).toBe('Scrivere il capitolo 2');
    expect(q('#intention-input')).toBeNull();
    expect(q('.goal')?.textContent).toContain('Scrivere il capitolo 2');
    expect(q('app-thought-parking')).not.toBeNull();
    expect(buttonByText('Mi sono distratto')).toBeDefined();
  });

  it('il titolo della scheda segue il timer', async () => {
    buttonByText('Avvia')!.click();
    clock.advance(60_000);
    engine.tick();
    await render();

    expect(TestBed.inject(Title).getTitle()).toBe('24:00 · Focus');
  });

  it('parcheggia un pensiero senza interrompere il timer', async () => {
    buttonByText('Avvia')!.click();
    await render();

    const field = q<HTMLInputElement>('#thought-input')!;
    field.value = 'chiamare Anna';
    field.dispatchEvent(new Event('input'));
    await render();
    q<HTMLFormElement>('app-thought-parking form')!.dispatchEvent(new Event('submit'));
    await render();

    expect(journal.thoughts().map((t) => t.text)).toEqual(['chiamare Anna']);
    expect(engine.status()).toBe('running');
    expect(field.value).toBe('');
  });

  it('registra le distrazioni con il pulsante e con Alt+D', async () => {
    buttonByText('Avvia')!.click();
    await render();

    buttonByText('Mi sono distratto')!.click();
    press({ code: 'KeyD', altKey: true });
    await render();

    expect(journal.distractions()).toBe(2);
    expect(q('.distraction')?.textContent).toContain('2');
  });

  it('Spazio avvia e mette in pausa, ma non quando si scrive in un campo', async () => {
    press({ code: 'Space' });
    expect(engine.status()).toBe('running');
    press({ code: 'Space' });
    expect(engine.status()).toBe('paused');

    await render();
    press({ code: 'Space' }, q('#thought-input') ?? document.body);
    expect(engine.status()).toBe('paused');

    press({ code: 'Space' });
    expect(engine.status()).toBe('running');
  });

  it('a fine lavoro mostra la revisione e blocca la barra spaziatrice', async () => {
    buttonByText('Avvia')!.click();
    journal.parkThought('email');
    clock.advance(25 * 60_000);
    engine.tick();
    await render();

    expect(engine.status()).toBe('finished');
    expect(q('app-session-review')).not.toBeNull();
    expect(q('app-session-review')?.textContent).toContain('email');

    press({ code: 'Space' });
    expect(engine.status()).toBe('finished');
  });

  it('chiudendo la revisione valutazione e pensieri vengono azzerati e si può iniziare la pausa', async () => {
    buttonByText('Avvia')!.click();
    journal.parkThought('email');
    clock.advance(25 * 60_000);
    engine.tick();
    await render();

    q<HTMLInputElement>('input[name="rating"][value="3"]')!.click();
    buttonByText('Chiudi la sessione')!.click();
    await render();

    expect(journal.active()).toBe(false);
    expect(journal.thoughts()).toEqual([]);
    expect(q('app-session-review')).toBeNull();
    expect(buttonByText('Avvia Pausa breve')).toBeDefined();
  });

  it('una ricarica durante la revisione la fa riapparire con i pensieri', async () => {
    buttonByText('Avvia')!.click();
    journal.parkThought('email');
    clock.advance(25 * 60_000);
    engine.tick();

    const timerStorage = TestBed.inject(TIMER_STATE_STORAGE);
    const journalStorage = TestBed.inject(JOURNAL_STORAGE);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [TimerPage],
      providers: [
        { provide: CLOCK, useValue: clock },
        { provide: TIMER_STATE_STORAGE, useValue: timerStorage },
        { provide: JOURNAL_STORAGE, useValue: journalStorage },
      ],
    });
    fixture = TestBed.createComponent(TimerPage);
    el = fixture.nativeElement as HTMLElement;
    await render();

    expect(q('app-session-review')?.textContent).toContain('email');
  });

  it('il pulsante principale resta lo stesso nodo tra avvio e pausa (il focus non si perde)', async () => {
    const before = buttonByText('Avvia')!;
    before.click();
    await render();
    expect(q('button.primary')).toBe(before);
    expect(before.textContent?.trim()).toBe('Pausa');
  });

  it('Stop azzera la sessione ma conserva i pensieri parcheggiati', async () => {
    buttonByText('Avvia')!.click();
    journal.parkThought('da non perdere');
    await render();

    buttonByText('Stop')!.click();
    await render();

    expect(engine.status()).toBe('idle');
    expect(journal.active()).toBe(false);
    expect(journal.thoughts().length).toBe(1);
  });

  it('il selettore di preset è disabilitato durante la sessione', async () => {
    expect(q<HTMLFieldSetElement>('app-preset-selector fieldset')?.disabled).toBe(false);
    buttonByText('Avvia')!.click();
    await render();
    expect(q<HTMLFieldSetElement>('app-preset-selector fieldset')?.disabled).toBe(true);
  });

  it('cambiando preset aggiorna il tempo mostrato', async () => {
    const radio = q<HTMLInputElement>('input[name="preset"][value="50-10"]')!;
    radio.click();
    await render();
    expect(q('.time')?.textContent?.trim()).toBe('50:00');
  });
});

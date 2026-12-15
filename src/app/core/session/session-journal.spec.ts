import { TestBed } from '@angular/core/testing';
import { CLOCK } from '../timer/clock';
import { SessionJournal } from './session-journal';
import {
  JOURNAL_STORAGE,
  JournalStorage,
  MAX_INTENTION_LENGTH,
  MAX_THOUGHT_LENGTH,
  parseJournal,
} from './session-journal.storage';

class MemoryStorage implements JournalStorage {
  value: string | null = null;

  load(): string | null {
    return this.value;
  }

  save(serialized: string): void {
    this.value = serialized;
  }
}

describe('SessionJournal', () => {
  let storage: MemoryStorage;

  /** Crea un diario nuovo. Riusare `storage` simula una ricarica della pagina. */
  function createJournal(): SessionJournal {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: CLOCK, useValue: { now: () => 1_000 } },
        { provide: JOURNAL_STORAGE, useValue: storage },
      ],
    });
    return TestBed.inject(SessionJournal);
  }

  beforeEach(() => {
    storage = new MemoryStorage();
  });

  it('parte vuoto', () => {
    const journal = createJournal();
    expect(journal.intention()).toBe('');
    expect(journal.active()).toBe(false);
    expect(journal.thoughts()).toEqual([]);
    expect(journal.distractions()).toBe(0);
  });

  it("conserva l'intenzione e la limita in lunghezza", () => {
    const journal = createJournal();
    journal.setIntention('x'.repeat(MAX_INTENTION_LENGTH + 50));
    expect(journal.intention().length).toBe(MAX_INTENTION_LENGTH);
  });

  it("begin() attiva la sessione, ripulisce l'intenzione dagli spazi e azzera le distrazioni", () => {
    const journal = createJournal();
    journal.setIntention('  Scrivere il capitolo 2  ');
    journal.begin();
    expect(journal.active()).toBe(true);
    expect(journal.intention()).toBe('Scrivere il capitolo 2');
    expect(journal.distractions()).toBe(0);
  });

  describe('pensieri parcheggiati', () => {
    it('aggiunge un pensiero con testo pulito', () => {
      const journal = createJournal();
      expect(journal.parkThought('  chiamare Anna  ')).toBe(true);
      expect(journal.thoughts().map((t) => t.text)).toEqual(['chiamare Anna']);
    });

    it('rifiuta testo vuoto o solo spazi', () => {
      const journal = createJournal();
      expect(journal.parkThought('   ')).toBe(false);
      expect(journal.thoughts()).toEqual([]);
    });

    it('tronca i pensieri troppo lunghi', () => {
      const journal = createJournal();
      journal.parkThought('y'.repeat(MAX_THOUGHT_LENGTH + 10));
      expect(journal.thoughts()[0].text.length).toBe(MAX_THOUGHT_LENGTH);
    });

    it('assegna id distinti e permette di rimuoverli', () => {
      const journal = createJournal();
      journal.parkThought('uno');
      journal.parkThought('due');
      const [first, second] = journal.thoughts();
      expect(first.id).not.toBe(second.id);

      journal.removeThought(first.id);
      expect(journal.thoughts().map((t) => t.text)).toEqual(['due']);
      expect(journal.thoughtCount()).toBe(1);
    });
  });

  describe('distrazioni', () => {
    it('contano solo durante una sessione attiva', () => {
      const journal = createJournal();
      journal.registerDistraction();
      expect(journal.distractions()).toBe(0);

      journal.begin();
      journal.registerDistraction();
      journal.registerDistraction();
      expect(journal.distractions()).toBe(2);
    });
  });

  describe('fine sessione', () => {
    it('complete() restituisce il riepilogo e azzera tutto, pensieri compresi', () => {
      const journal = createJournal();
      journal.setIntention('Bozza');
      journal.begin();
      journal.registerDistraction();
      journal.parkThought('email');

      const summary = journal.complete(3);

      expect(summary).toEqual({
        intention: 'Bozza',
        rating: 3,
        distractions: 1,
        thoughtCount: 1,
      });
      expect(journal.active()).toBe(false);
      expect(journal.intention()).toBe('');
      expect(journal.distractions()).toBe(0);
      expect(journal.thoughts()).toEqual([]);
    });

    it('complete(null) consente di saltare la valutazione', () => {
      const journal = createJournal();
      journal.begin();
      expect(journal.complete(null).rating).toBeNull();
    });

    it('abandon() azzera la sessione ma conserva i pensieri', () => {
      const journal = createJournal();
      journal.setIntention('Bozza');
      journal.begin();
      journal.registerDistraction();
      journal.parkThought('da non perdere');

      journal.abandon();

      expect(journal.active()).toBe(false);
      expect(journal.intention()).toBe('');
      expect(journal.distractions()).toBe(0);
      expect(journal.thoughts().map((t) => t.text)).toEqual(['da non perdere']);
    });
  });

  describe('persistenza', () => {
    it('una ricarica non perde sessione, distrazioni e pensieri', () => {
      const journal = createJournal();
      journal.setIntention('Studiare');
      journal.begin();
      journal.registerDistraction();
      journal.parkThought('comprare latte');

      const reloaded = createJournal();

      expect(reloaded.active()).toBe(true);
      expect(reloaded.intention()).toBe('Studiare');
      expect(reloaded.distractions()).toBe(1);
      expect(reloaded.thoughts().map((t) => t.text)).toEqual(['comprare latte']);
    });

    it('riparte pulito se i dati salvati sono corrotti', () => {
      storage.value = '{non è json';
      const journal = createJournal();
      expect(journal.active()).toBe(false);
      expect(journal.thoughts()).toEqual([]);
    });
  });
});

describe('parseJournal', () => {
  const valid = {
    version: 1,
    intention: 'x',
    active: true,
    distractions: 2,
    thoughts: [{ id: 'a', text: 'ciao', at: 5 }],
  };

  it('accetta uno snapshot valido', () => {
    expect(parseJournal(JSON.stringify(valid))).toEqual(valid);
  });

  it('rifiuta versione sconosciuta, tipi errati e pensieri malformati', () => {
    expect(parseJournal(null)).toBeNull();
    expect(parseJournal(JSON.stringify({ ...valid, version: 2 }))).toBeNull();
    expect(parseJournal(JSON.stringify({ ...valid, active: 'sì' }))).toBeNull();
    expect(parseJournal(JSON.stringify({ ...valid, distractions: -1 }))).toBeNull();
    expect(parseJournal(JSON.stringify({ ...valid, distractions: 1.5 }))).toBeNull();
    expect(parseJournal(JSON.stringify({ ...valid, thoughts: 'no' }))).toBeNull();
  });

  it('scarta il singolo pensiero malformato senza perdere il resto', () => {
    const raw = JSON.stringify({
      ...valid,
      thoughts: [{ id: 'a', text: '', at: 1 }, ...valid.thoughts],
    });
    expect(parseJournal(raw)).toEqual(valid);
  });
});

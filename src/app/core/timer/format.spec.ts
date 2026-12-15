import { formatClock, spokenRemaining, tabTitle } from './format';

describe('formatClock', () => {
  it('formatta mm:ss', () => {
    expect(formatClock(25 * 60_000)).toBe('25:00');
    expect(formatClock(61_000)).toBe('01:01');
  });

  it('arrotonda per eccesso, così 00:00 compare solo a fine fase', () => {
    expect(formatClock(1)).toBe('00:01');
    expect(formatClock(59_001)).toBe('01:00');
    expect(formatClock(0)).toBe('00:00');
  });

  it("usa h:mm:ss da un'ora in su", () => {
    expect(formatClock(90 * 60_000)).toBe('1:30:00');
  });

  it('non va sotto zero', () => {
    expect(formatClock(-500)).toBe('00:00');
  });
});

describe('tabTitle', () => {
  it('mostra il tempo e la fase', () => {
    expect(tabTitle('running', 'work', 12 * 60_000 + 34_000)).toBe('12:34 · Focus');
    expect(tabTitle('break', 'shortBreak', 5 * 60_000)).toBe('05:00 · Pausa breve');
  });

  it('segnala la pausa manuale', () => {
    expect(tabTitle('paused', 'work', 60_000)).toBe('01:00 · Focus (in pausa)');
  });

  it('torna al nome app da fermo e indica la fase pronta a fine fase', () => {
    expect(tabTitle('idle', 'work', 0)).toBe('DeepWork');
    expect(tabTitle('finished', 'longBreak', 0)).toBe('Pronto · Pausa lunga');
  });
});

describe('spokenRemaining', () => {
  it('usa secondi sotto il minuto e minuti sopra', () => {
    expect(spokenRemaining(30_000)).toBe('30 secondi');
    expect(spokenRemaining(1_000)).toBe('1 secondo');
    expect(spokenRemaining(60_000)).toBe('1 minuto');
    expect(spokenRemaining(24 * 60_000 + 1_000)).toBe('25 minuti');
  });
});

import { createNoiseLoop } from './noise';

describe('createNoiseLoop', () => {
  for (const kind of ['white', 'brown', 'rain'] as const) {
    it(`genera 10 secondi udibili e senza clipping (${kind})`, () => {
      const samples = createNoiseLoop(kind, 8000);

      expect(samples.length).toBe(80_000);
      expect(samples.every((v) => Math.abs(v) <= 1)).toBe(true);
      expect(samples.some((v) => Math.abs(v) > 0.05)).toBe(true);
    });
  }
});

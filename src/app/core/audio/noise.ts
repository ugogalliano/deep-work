import type { AmbientKind } from '../settings/alert-settings.storage';

export type NoiseKind = Exclude<AmbientKind, 'off'>;

const LOOP_SECONDS = 10;
const CROSSFADE_SECONDS = 0.5;

function white(length: number, random: () => number): Float32Array<ArrayBuffer> {
  return Float32Array.from({ length }, () => (random() * 2 - 1) * 0.3);
}

/** Rumore marrone: rumore bianco integrato, con perdita per non derivare. */
function brown(length: number, random: () => number): Float32Array<ArrayBuffer> {
  let last = 0;
  return Float32Array.from({ length }, () => {
    last = (last + 0.02 * (random() * 2 - 1)) / 1.02;
    return last * 3.5;
  });
}

/** Pioggia: un fruscio attutito più gocce brevi sparse a caso. */
function rain(length: number, sampleRate: number, random: () => number): Float32Array<ArrayBuffer> {
  let smooth = 0;
  const out = Float32Array.from({ length }, () => {
    smooth += 0.25 * (random() * 2 - 1 - smooth);
    return smooth * 0.5;
  });

  const drops = Math.round((length / sampleRate) * 40);
  const dropLength = Math.round(sampleRate * 0.012);
  for (let d = 0; d < drops; d++) {
    const start = Math.floor(random() * (length - dropLength));
    const gain = 0.05 + random() * 0.25;
    for (let i = 0; i < dropLength; i++) {
      out[start + i] += (random() * 2 - 1) * gain * Math.exp((-6 * i) / dropLength);
    }
  }
  return out;
}

/**
 * Campioni mono di un rumore da riprodurre in loop: la coda è sfumata nella testa,
 * così il punto di giunzione non fa "clic".
 */
export function createNoiseLoop(
  kind: NoiseKind,
  sampleRate: number,
  random: () => number = Math.random,
): Float32Array<ArrayBuffer> {
  const length = Math.round(sampleRate * LOOP_SECONDS);
  const fade = Math.round(sampleRate * CROSSFADE_SECONDS);
  const total = length + fade;
  const source =
    kind === 'white'
      ? white(total, random)
      : kind === 'brown'
        ? brown(total, random)
        : rain(total, sampleRate, random);

  const loop = source.slice(0, length);
  for (let i = 0; i < fade; i++) {
    const mix = i / fade;
    loop[i] = source[i] * mix + source[length + i] * (1 - mix);
  }
  return loop.map((v) => Math.max(-1, Math.min(1, v)));
}

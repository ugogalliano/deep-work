import { InjectionToken, Signal, signal } from '@angular/core';
import { createNoiseLoop, NoiseKind } from './noise';

export interface AudioOutput {
  /** `true` quando il browser consente davvero di riprodurre suoni. */
  readonly ready: Signal<boolean>;
  /** Da chiamare dentro un gesto dell'utente (regole di autoplay). */
  unlock(): void;
  /**
   * Programma il suono di fine fase sull'orologio audio. In background quell'orologio può restare
   * indietro rispetto a quello di sistema: per questo `completeChime()` suona comunque alla scadenza.
   */
  scheduleChime(delayMs: number): void;
  /** Annulla un suono programmato e non ancora partito. */
  cancelChime(): void;
  /** La fase è scaduta: suona subito, a meno che il suono programmato sia già partito. */
  completeChime(): void;
  previewChime(): void;
  setChimeVolume(volume: number): void;
  setAmbient(kind: NoiseKind | null): void;
  setAmbientVolume(volume: number): void;
}

/** Tre note ascendenti (Do, Mi, Sol). */
const NOTES_HZ = [523.25, 659.25, 783.99];
const NOTE_GAP_S = 0.18;
const NOTE_LENGTH_S = 1.2;
const FADE_S = 0.4;
/** Scarto tollerato fra orologio di sistema e orologio audio. */
const DRIFT_S = 1;

interface Chime {
  readonly at: number;
  readonly nodes: readonly OscillatorNode[];
}

class WebAudioOutput implements AudioOutput {
  private readonly readyState = signal(false);
  readonly ready = this.readyState.asReadonly();

  private context: AudioContext | null = null;
  private chimeGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private chime: Chime | null = null;
  private ambient: { kind: NoiseKind; source: AudioBufferSourceNode; gain: GainNode } | null = null;
  private wantedAmbient: NoiseKind | null = null;
  private chimeVolume = 0;
  private ambientVolume = 0;

  unlock(): void {
    if (typeof AudioContext === 'undefined') return;
    const context = this.context ?? this.create();
    if (context.state !== 'running') void context.resume().catch(() => undefined);
  }

  scheduleChime(delayMs: number): void {
    this.cancelChime();
    const context = this.context;
    if (!context || context.state !== 'running') return;
    this.chime = this.play(context.currentTime + Math.max(0, delayMs) / 1000);
  }

  cancelChime(): void {
    const chime = this.chime;
    this.chime = null;
    // Un suono già partito si lascia finire: dura poco.
    if (!chime || !this.context || chime.at <= this.context.currentTime) return;
    for (const node of chime.nodes) node.stop();
  }

  completeChime(): void {
    const context = this.context;
    if (!context || context.state !== 'running') return;
    // Dopo una sospensione del computer, o un lungo periodo in background, l'orologio audio resta
    // indietro: in quel caso il suono programmato non arriverebbe in tempo, quindi si suona ora.
    if (this.chime && context.currentTime >= this.chime.at - DRIFT_S) return;
    this.cancelChime();
    this.chime = this.play(context.currentTime);
  }

  previewChime(): void {
    this.unlock();
    if (this.context) this.play(this.context.currentTime + 0.05);
  }

  setChimeVolume(volume: number): void {
    this.chimeVolume = volume;
    if (this.chimeGain) this.chimeGain.gain.value = volume;
  }

  setAmbient(kind: NoiseKind | null): void {
    this.wantedAmbient = kind;
    this.syncAmbient();
  }

  setAmbientVolume(volume: number): void {
    this.ambientVolume = volume;
    if (this.ambientGain) this.ambientGain.gain.value = volume;
  }

  private create(): AudioContext {
    const context = new AudioContext();
    this.context = context;
    this.chimeGain = context.createGain();
    this.chimeGain.gain.value = this.chimeVolume;
    this.chimeGain.connect(context.destination);
    this.ambientGain = context.createGain();
    this.ambientGain.gain.value = this.ambientVolume;
    this.ambientGain.connect(context.destination);
    context.onstatechange = () => {
      this.readyState.set(context.state === 'running');
      this.syncAmbient();
    };
    this.readyState.set(context.state === 'running');
    return context;
  }

  private play(at: number): Chime {
    const context = this.context!;
    const nodes = NOTES_HZ.map((frequency, i) => {
      const start = at + i * NOTE_GAP_S;
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      oscillator.frequency.value = frequency;
      envelope.gain.setValueAtTime(0, start);
      envelope.gain.linearRampToValueAtTime(0.3, start + 0.02);
      envelope.gain.exponentialRampToValueAtTime(0.001, start + NOTE_LENGTH_S);
      oscillator.connect(envelope).connect(this.chimeGain!);
      oscillator.start(start);
      oscillator.stop(start + NOTE_LENGTH_S);
      return oscillator;
    });
    return { at, nodes };
  }

  private syncAmbient(): void {
    const context = this.context;
    if (!context || context.state !== 'running') return;
    if ((this.ambient?.kind ?? null) === this.wantedAmbient) return;

    if (this.ambient) {
      const { source, gain } = this.ambient;
      gain.gain.setValueAtTime(gain.gain.value, context.currentTime);
      gain.gain.linearRampToValueAtTime(0, context.currentTime + FADE_S);
      source.stop(context.currentTime + FADE_S);
      this.ambient = null;
    }

    const kind = this.wantedAmbient;
    if (!kind) return;

    const samples = createNoiseLoop(kind, context.sampleRate);
    const buffer = context.createBuffer(1, samples.length, context.sampleRate);
    buffer.copyToChannel(samples, 0);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, context.currentTime);
    gain.gain.linearRampToValueAtTime(1, context.currentTime + FADE_S);
    source.connect(gain).connect(this.ambientGain!);
    source.start();
    this.ambient = { kind, source, gain };
  }
}

export const AUDIO_OUTPUT = new InjectionToken<AudioOutput>('AudioOutput', {
  providedIn: 'root',
  factory: () => new WebAudioOutput(),
});

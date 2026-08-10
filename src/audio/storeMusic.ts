/**
 * Store music, synthesised in the browser.
 *
 * A shop needs a soundtrack that never ends and never repeats obviously, and
 * the honest options are a long file or a generator. A file is megabytes a
 * merchant has to host, a licence somebody has to buy, and a loop point people
 * learn in ninety seconds. This is a few kilobytes of code that plays forever.
 *
 * It is deliberately quiet and deliberately simple: a bass, a pad, a hat and a
 * kick, over a four-bar progression. Background music that asks to be listened
 * to is not background music.
 *
 * Scheduling follows the standard Web Audio pattern: a coarse timer that looks
 * a little way ahead and books notes against the audio clock, because
 * setTimeout is far too jittery to place a hi-hat.
 */

export interface MusicMood {
  bpm: number;
  /** Root MIDI note of each bar in the progression. */
  roots: number[];
  /** Semitones above the root, per bar. Minor and major triads. */
  chords: number[][];
  /** Cutoff of the master filter. Lower sits further back in the room. */
  cutoff: number;
  /** How present the hats and kick are. Nightlife wants a pulse; a boutique does not. */
  drums: number;
}

/** Am, F, C, G. The progression every neon-lit thing has used since 1984. */
const ARCADE: MusicMood = {
  bpm: 96,
  roots: [45, 41, 48, 43],
  chords: [
    [0, 3, 7],
    [0, 4, 7],
    [0, 4, 7],
    [0, 4, 7],
  ],
  cutoff: 2600,
  drums: 1,
};

/** Slower, warmer, no kick. For rooms where a beat would be rude. */
const CALM: MusicMood = {
  bpm: 72,
  roots: [48, 45, 50, 43],
  chords: [
    [0, 4, 7],
    [0, 3, 7],
    [0, 3, 7],
    [0, 4, 7],
  ],
  cutoff: 1500,
  drums: 0,
};

export function moodFor(templateId: string): MusicMood {
  return templateId === "arcade" ? ARCADE : CALM;
}

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

const LOOKAHEAD_MS = 90;
const SCHEDULE_WINDOW = 0.28;

export class StoreMusic {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  /** Everything is voiced through here, so one filter sets the whole mood. */
  private bus: BiquadFilterNode | null = null;
  private timer: number | null = null;
  private noise: AudioBuffer | null = null;
  /** Next unplayed sixteenth, in absolute steps since the music started. */
  private step = 0;
  private nextTime = 0;
  private volume = 0.16;

  constructor(private mood: MusicMood) {}

  get running() {
    return this.timer !== null;
  }

  /**
   * Must be called from a user gesture. Browsers will hand back a suspended
   * context otherwise, and the store would open in silence with no clue why.
   */
  async start() {
    if (this.timer !== null) return;

    if (!this.ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();

      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = this.mood.cutoff;

      this.master = this.ctx.createGain();
      this.master.gain.value = 0;
      filter.connect(this.master).connect(this.ctx.destination);
      this.bus = filter;

      this.noise = this.makeNoise(this.ctx);
    }

    await this.ctx.resume();
    // Fade in, because music that begins at full volume reads as a mistake.
    this.master!.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master!.gain.setValueAtTime(this.master!.gain.value, this.ctx.currentTime);
    this.master!.gain.linearRampToValueAtTime(this.volume, this.ctx.currentTime + 1.6);

    this.nextTime = this.ctx.currentTime + 0.08;
    this.timer = window.setInterval(() => this.schedule(), LOOKAHEAD_MS);
  }

  stop() {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    if (this.ctx && this.master) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setValueAtTime(this.master.gain.value, now);
      this.master.gain.linearRampToValueAtTime(0, now + 0.35);
    }
  }

  dispose() {
    this.stop();
    // Give the fade time to finish before tearing the graph down, or the last
    // moment of the store is a click.
    window.setTimeout(() => {
      this.ctx?.close();
      this.ctx = null;
    }, 500);
  }

  private makeNoise(ctx: AudioContext) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 0.4, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  private schedule() {
    const ctx = this.ctx;
    if (!ctx) return;
    const secondsPerStep = 60 / this.mood.bpm / 4;

    while (this.nextTime < ctx.currentTime + SCHEDULE_WINDOW) {
      this.play(this.step, this.nextTime);
      this.step += 1;
      this.nextTime += secondsPerStep;
    }
  }

  private play(step: number, at: number) {
    const { roots, chords, drums } = this.mood;
    const bar = Math.floor(step / 16) % roots.length;
    const beat = step % 16;
    const root = roots[bar];
    const chord = chords[bar];

    // Pad: one long chord per bar, so the room always has a floor under it.
    if (beat === 0) {
      const length = (60 / this.mood.bpm) * 4;
      for (const semitone of chord) {
        this.pad(hz(root + semitone + 24), at, length);
      }
    }

    // Bass: root on the beat, fifth on the offbeats, an octave lift halfway
    // through the bar so four bars do not feel like one bar four times.
    if (beat % 4 === 0) {
      const lift = beat === 8 ? 12 : 0;
      this.bass(hz(root + lift), at, (60 / this.mood.bpm) * 0.7);
    }

    if (!drums) return;

    if (beat === 0 || beat === 8) this.kick(at);
    if (beat % 2 === 0) this.hat(at, beat % 4 === 0 ? 0.05 : 0.028);
  }

  private pad(frequency: number, at: number, length: number) {
    const ctx = this.ctx!;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.075, at + 0.9);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    gain.connect(this.bus!);

    // Two saws a few cents apart. The beating between them is the whole sound.
    for (const detune of [-6, 6]) {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.value = frequency;
      osc.detune.value = detune;
      osc.connect(gain);
      osc.start(at);
      osc.stop(at + length + 0.1);
    }
  }

  private bass(frequency: number, at: number, length: number) {
    const ctx = this.ctx!;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(900, at);
    filter.frequency.exponentialRampToValueAtTime(220, at + length);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.22, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);

    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.value = frequency;
    osc.connect(filter).connect(gain).connect(this.bus!);
    osc.start(at);
    osc.stop(at + length + 0.05);
  }

  private kick(at: number) {
    const ctx = this.ctx!;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.34, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.24);

    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(120, at);
    osc.frequency.exponentialRampToValueAtTime(42, at + 0.11);
    osc.connect(gain).connect(this.bus!);
    osc.start(at);
    osc.stop(at + 0.26);
  }

  private hat(at: number, level: number) {
    const ctx = this.ctx!;
    const source = ctx.createBufferSource();
    source.buffer = this.noise;

    const filter = ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = 7200;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(level, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.05);

    source.connect(filter).connect(gain).connect(this.bus!);
    source.start(at);
    source.stop(at + 0.06);
  }
}

/**
 * All sound is synthesised at runtime with the Web Audio API. No files, no
 * network, no load time. Each colour has its own pitch, so placing a hand of
 * blocks always makes a small melody.
 */

const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];

export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private enabled = true;

  setEnabled(value: boolean): void {
    this.enabled = value;
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(value ? 0.5 : 0, this.ctx.currentTime, 0.02);
    }
  }

  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -18;
      compressor.knee.value = 20;
      compressor.ratio.value = 6;
      compressor.attack.value = 0.003;
      compressor.release.value = 0.25;
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? 0.5 : 0;
      this.master.connect(compressor);
      compressor.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {
        /* a later gesture will unlock audio */
      });
    }
  }

  private get ready(): boolean {
    return Boolean(this.ctx && this.master && this.enabled);
  }

  private tone(
    freq: number,
    dur: number,
    type: OscillatorType,
    gain: number,
    when = 0,
    glideTo?: number,
    attack = 0.006,
  ): void {
    if (!this.ready) return;
    const ctx = this.ctx!;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (glideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, glideTo), t0 + dur);
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env);
    env.connect(this.master!);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  private noise(dur: number, gain: number, freq: number, type: BiquadFilterType, when = 0): void {
    if (!this.ready) return;
    const ctx = this.ctx!;
    if (!this.noiseBuffer) {
      const length = Math.floor(ctx.sampleRate * 0.7);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buffer;
    }
    const t0 = ctx.currentTime + when;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, t0);
    filter.Q.value = type === 'bandpass' ? 1.2 : 0.7;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(env);
    env.connect(this.master!);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  pickup(): void {
    this.tone(880, 0.055, 'sine', 0.07, 0, 1180, 0.004);
    this.noise(0.03, 0.05, 3600, 'highpass');
  }

  place(color: number): void {
    const note = 196 * Math.pow(2, PENTA[color % PENTA.length] / 12);
    this.tone(note, 0.1, 'triangle', 0.13, 0, note * 0.92);
    this.tone(note * 0.5, 0.14, 'sine', 0.16, 0, note * 0.45);
    this.noise(0.045, 0.14, 1900, 'bandpass');
  }

  invalid(): void {
    this.tone(132, 0.12, 'sine', 0.13, 0, 96, 0.008);
    this.noise(0.06, 0.05, 500, 'lowpass');
  }

  rotate(): void {
    this.tone(520, 0.14, 'sine', 0.1, 0, 880, 0.01);
    this.noise(0.08, 0.05, 4200, 'highpass');
  }

  undo(): void {
    this.tone(740, 0.16, 'sine', 0.1, 0, 420, 0.01);
  }

  clear(streak: number, lines: number): void {
    const step = PENTA[Math.min(PENTA.length - 1, Math.max(0, streak - 1))];
    const root = 523.25 * Math.pow(2, step / 12);
    const partials = [1, 2.005, 3.01, 4.2];
    partials.forEach((mult, i) => {
      this.tone(root * mult, 1.15 - i * 0.2, 'sine', 0.115 / (i + 1), i * 0.006, undefined, 0.004);
    });
    this.tone(root * 0.5, 0.5, 'triangle', 0.09, 0, root * 0.48);
    this.noise(0.5, 0.07, 6200, 'highpass');
    if (lines >= 2) {
      this.tone(72, 0.55, 'sine', 0.22, 0, 42);
      this.noise(0.24, 0.1, 380, 'lowpass');
    }
  }

  token(): void {
    this.tone(1318.5, 0.08, 'sine', 0.1);
    this.tone(1760, 0.12, 'sine', 0.09, 0.07);
  }

  perfect(): void {
    [0, 4, 7, 12, 16].forEach((semi, i) => {
      this.tone(523.25 * Math.pow(2, semi / 12), 0.5, 'sine', 0.1, i * 0.055, undefined, 0.004);
    });
    this.noise(0.4, 0.05, 8000, 'highpass');
  }

  start(): void {
    this.noise(0.4, 0.05, 300, 'bandpass');
    [261.63, 329.63, 392].forEach((f) => this.tone(f, 0.7, 'sine', 0.055, 0.02, undefined, 0.05));
  }

  over(): void {
    [0, -3, -7, -12].forEach((semi, i) => {
      this.tone(
        392 * Math.pow(2, semi / 12),
        0.7,
        'triangle',
        0.1,
        i * 0.13,
        undefined,
        0.01,
      );
    });
    this.noise(0.5, 0.04, 420, 'lowpass');
  }
}

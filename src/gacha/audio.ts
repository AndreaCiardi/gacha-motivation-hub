import type { Rarity } from "./types";

/** Synthesised wooden sound set: no audio files to upload. */
class GachaAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private unlocked = false;
  private rollGain: GainNode | null = null;

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.45, this.ctx.currentTime, 0.02);
    }
  }

  public unlock(): void {
    if (typeof window === "undefined") return;
    this.unlocked = true;
    const ctx = this.ensureContext();
    if (ctx && ctx.state === "suspended") void ctx.resume();
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined" || !this.unlocked) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.45;
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -10;
      limiter.knee.value = 12;
      limiter.ratio.value = 8;
      master.connect(limiter);
      limiter.connect(ctx.destination);
      this.ctx = ctx;
      this.masterGain = master;
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return this.ctx;
  }

  private isPlayable(): boolean {
    if (this.muted || typeof document === "undefined" || document.hidden) return false;
    return this.ensureContext() !== null;
  }

  /** Cuts the rolling sound, for example when the path is skipped. */
  public stopRoll(): void {
    if (!this.ctx || !this.rollGain) return;
    this.rollGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
    this.rollGain = null;
  }

  /** One decaying partial. */
  private partial(
    freq: number,
    start: number,
    duration: number,
    peak: number,
    output?: AudioNode,
  ): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(peak, start + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(output ?? this.masterGain);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  /** Wooden knock: two inharmonic partials with a very short tail. */
  private knock(freq: number, start: number, peak: number, output?: AudioNode): void {
    this.partial(freq, start, 0.09, peak, output);
    this.partial(freq * 2.76, start, 0.035, peak * 0.45, output);
  }

  /** Marimba-like note for the reveal. */
  private marimba(freq: number, start: number, duration: number, peak: number): void {
    this.partial(freq, start, duration, peak);
    this.partial(freq * 4, start, duration * 0.18, peak * 0.3);
  }

  public playHover(): void {
    if (!this.isPlayable() || !this.ctx) return;
    this.knock(980, this.ctx.currentTime, 0.07);
  }

  public playKnobClick(stepIndex = 0): void {
    if (!this.isPlayable() || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.knock(420 + stepIndex * 35, now, 0.32);
    this.knock(610 + stepIndex * 35, now + 0.055, 0.18);
  }

  public playBounce(bounceIndex = 0): void {
    if (!this.isPlayable() || !this.ctx) return;
    this.knock(
      bounceIndex === 0 ? 260 : 320,
      this.ctx.currentTime,
      bounceIndex === 0 ? 0.45 : 0.22,
    );
  }

  /** Marble rolling on wood: filtered noise plus the clacks of the joints. */
  public playRoll(duration: number): void {
    if (!this.isPlayable() || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const length = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      const t = i / ctx.sampleRate;
      const wobble = 0.65 + 0.35 * Math.sin(t * (14 + t * 5));
      const envelope = Math.min(1, t * 5, (duration - t) * 5);
      data[i] = (Math.random() * 2 - 1) * wobble * envelope;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(380, now);
    filter.frequency.linearRampToValueAtTime(720, now + duration);
    filter.Q.value = 1.1;
    // Rolling noise and joint clacks share one bus, so skipping can silence both
    const gain = ctx.createGain();
    gain.connect(this.masterGain);
    this.rollGain = gain;
    const level = ctx.createGain();
    level.gain.value = 0.2;
    noise.connect(filter);
    filter.connect(level);
    level.connect(gain);
    noise.start(now);
    let t = 0.2;
    let step = 0.42;
    let i = 0;
    while (t < duration - 0.15) {
      this.knock(i % 2 ? 520 : 440, now + t, 0.12, gain);
      t += step;
      step = Math.max(0.2, step * 0.93);
      i += 1;
    }
  }

  public playPop(): void {
    if (!this.isPlayable() || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.knock(300, now, 0.4);
    this.knock(720, now + 0.045, 0.3);
  }

  public playReveal(rarity: Rarity): void {
    if (!this.isPlayable() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes: Record<Rarity, number[]> = {
      common: [523.25],
      rare: [523.25, 783.99],
      epic: [523.25, 659.25, 783.99, 987.77],
      legendary: [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51],
    };
    notes[rarity].forEach((freq, i) => this.marimba(freq, now + i * 0.11, 0.8, 0.26));
    if (rarity === "legendary") {
      [523.25, 783.99, 1046.5, 1318.51].forEach((f) => this.partial(f, now + 0.72, 1.9, 0.09));
    }
  }
}

export const gachaAudio = new GachaAudioEngine();

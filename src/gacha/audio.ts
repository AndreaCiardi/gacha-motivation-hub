import type { Rarity } from "./types";

class GachaAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private unlocked = false;

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.36, now, 0.02);
    }
  }

  public unlock(): void {
    if (typeof window === "undefined") return;
    this.unlocked = true;
    const ctx = this.ensureContext();
    if (ctx && ctx.state === "suspended") {
      void ctx.resume();
    }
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
      master.gain.value = this.muted ? 0 : 0.36;
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -10;
      limiter.knee.value = 12;
      limiter.ratio.value = 8;
      master.connect(limiter);
      limiter.connect(ctx.destination);
      this.ctx = ctx;
      this.masterGain = master;
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private isPlayable(): boolean {
    if (this.muted || typeof document === "undefined" || document.hidden) return false;
    return this.ensureContext() !== null;
  }

  public playHover(): void {
    if (!this.isPlayable() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.028);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  public playKnobClick(stepIndex = 0): void {
    if (!this.isPlayable() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const baseFreq = 260 + stepIndex * 28;
    osc.type = "square";
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.045);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 920;
    filter.Q.value = 1.6;

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playBounce(bounceIndex = 0): void {
    if (!this.isPlayable() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const level = bounceIndex === 0 ? 0.34 : 0.19;
    const pitch = bounceIndex === 0 ? 155 : 195;
    osc.type = "sine";
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.09);
    gain.gain.setValueAtTime(level, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playPop(): void {
    if (!this.isPlayable() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    // Short filtered noise burst
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.08);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.22));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.075);
    filter.Q.value = 1.4;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.32, now);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(now);

    // Hollow capsule pop tone
    const osc = this.ctx.createOscillator();
    const oGain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.06);
    oGain.gain.setValueAtTime(0.24, now);
    oGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
    osc.connect(oGain);
    oGain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playReveal(rarity: Rarity): void {
    if (!this.isPlayable() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    // C5=523.25, E5=659.25, G5=783.99, B5=987.77, C6=1046.50, E6=1318.51
    if (rarity === "common") {
      this.playTone(523.25, now, 0.45, 0.24, "triangle");
      return;
    }
    if (rarity === "rare") {
      this.playTone(523.25, now, 0.38, 0.22, "triangle");
      this.playTone(783.99, now + 0.13, 0.55, 0.25, "triangle");
      return;
    }
    if (rarity === "epic") {
      const notes = [523.25, 659.25, 783.99, 987.77];
      notes.forEach((freq, idx) => {
        const start = now + idx * 0.095;
        this.playTone(freq, start, 0.55, 0.21, "triangle");
        // Soft echo delay
        this.playTone(freq, start + 0.24, 0.45, 0.08, "sine");
      });
      return;
    }
    // Legendary: arpeggio up to C6 & E6 + sustained chord + ~2s shimmer
    const arp = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51];
    arp.forEach((freq, idx) => {
      this.playTone(freq, now + idx * 0.085, 0.8, 0.19, "triangle");
    });
    const chordStart = now + 0.32;
    [523.25, 783.99, 1046.5, 1318.51].forEach((freq) => {
      this.playTone(freq, chordStart, 1.9, 0.11, "sine");
    });
    // High harmonic shimmer over ~2s
    [2093.0, 2637.02, 3135.96].forEach((freq, idx) => {
      this.playTone(freq, chordStart + 0.1 + idx * 0.18, 1.4, 0.045, "sine");
    });
  }

  private playTone(
    freq: number,
    startTime: number,
    duration: number,
    peakGain: number,
    type: OscillatorType,
  ): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }
}

export const gachaAudio = new GachaAudioEngine();
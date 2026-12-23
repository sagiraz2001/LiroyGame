const MUTE_KEY = 'liroy_run_muted';

type AudioCtxConstructor = typeof AudioContext;

function getAudioContextConstructor(): AudioCtxConstructor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    AudioContext?: AudioCtxConstructor;
    webkitAudioContext?: AudioCtxConstructor;
  };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean;
  private unlocked = false;

  constructor() {
    this.muted = this.readMutedPref();
  }

  private readMutedPref(): boolean {
    try {
      return localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      return false;
    }
  }

  private saveMutedPref(): void {
    try {
      localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
    } catch {
      // ignore storage errors in private mode
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.saveMutedPref();
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    this.saveMutedPref();
    if (!this.muted) {
      this.unlock();
    }
    return this.muted;
  }

  public unlock(): void {
    try {
      const Ctor = getAudioContextConstructor();
      if (!Ctor) return;
      if (!this.ctx) {
        this.ctx = new Ctor();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      if (!this.unlocked && this.ctx) {
        const buffer = this.ctx.createBuffer(1, 1, 22050);
        const src = this.ctx.createBufferSource();
        src.buffer = buffer;
        src.connect(this.ctx.destination);
        src.start(0);
        this.unlocked = true;
      }
    } catch {
      // audio is best-effort on constrained browsers
    }
  }

  private getReadyContext(): AudioContext | null {
    if (this.muted) return null;
    try {
      const Ctor = getAudioContextConstructor();
      if (!Ctor) return null;
      if (!this.ctx) {
        this.ctx = new Ctor();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private tone(
    ctx: AudioContext,
    type: OscillatorType,
    freqStart: number,
    freqEnd: number,
    startTime: number,
    duration: number,
    gainPeak: number
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freqStart), startTime);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), startTime + duration);
    }
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(gainPeak, startTime + Math.min(0.015, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private noise(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    gainPeak: number,
    q = 1.2
  ): void {
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(80, freqStart), startTime);
    if (freqEnd !== freqStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(80, freqEnd), startTime + duration);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(gainPeak, startTime + Math.min(0.015, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }

  public playLaneSwitch(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.tone(ctx, 'triangle', 260, 420, t, 0.065, 0.08);
    this.noise(ctx, t, 0.05, 'bandpass', 1100, 1900, 0.03, 1.8);
  }

  public playJump(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.tone(ctx, 'sine', 210, 560, t, 0.16, 0.15);
    this.tone(ctx, 'triangle', 315, 720, t + 0.02, 0.14, 0.07);
  }

  public playSlide(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.noise(ctx, t, 0.18, 'bandpass', 1800, 420, 0.11, 1.4);
    this.tone(ctx, 'sine', 340, 140, t, 0.14, 0.06);
  }

  public playBanana(combo: number): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const step = Math.min(combo, 12);
    const base = 523.25 * Math.pow(1.045, step);
    this.tone(ctx, 'sine', base, base * 1.02, t, 0.09, 0.14);
    this.tone(ctx, 'triangle', base * 1.25, base * 1.3, t + 0.045, 0.11, 0.11);
  }

  public playEggplant(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.tone(ctx, 'sine', 300, 620, t, 0.11, 0.15);
    this.tone(ctx, 'triangle', 490, 780, t + 0.065, 0.14, 0.14);
  }

  public playFish(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    // Water splash
    this.noise(ctx, t, 0.24, 'bandpass', 900, 2900, 0.13, 1.2);
    // Joyful ascending catch chime
    this.tone(ctx, 'sine', 587.33, 610, t + 0.02, 0.1, 0.14);
    this.tone(ctx, 'sine', 783.99, 820, t + 0.09, 0.12, 0.14);
    this.tone(ctx, 'triangle', 1046.5, 1120, t + 0.16, 0.22, 0.13);
  }

  public playHummus(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    // Warm creamy golden shield chord
    const notes = [392.0, 493.88, 587.33, 783.99];
    notes.forEach((n, idx) => {
      this.tone(ctx, 'triangle', n, n * 1.015, t + idx * 0.05, 0.28, 0.1);
    });
    this.tone(ctx, 'sine', 196, 392, t, 0.14, 0.1);
  }

  public playShieldBreak(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    // Wood crate shatter + bass thud + heroic wipe chime
    this.noise(ctx, t, 0.24, 'bandpass', 1400, 320, 0.22, 0.9);
    this.tone(ctx, 'sawtooth', 160, 58, t, 0.18, 0.15);
    this.tone(ctx, 'triangle', 523.25, 783.99, t + 0.05, 0.24, 0.13);
  }

  public playBeans(isGolden = false): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    // Metallic tin pop
    this.tone(ctx, 'square', 680, 920, t, 0.055, 0.06);
    this.tone(ctx, 'triangle', 340, isGolden ? 1040 : 620, t + 0.04, 0.18, 0.13);
    if (isGolden) {
      this.tone(ctx, 'sine', 880, 1320, t + 0.1, 0.22, 0.14);
    }
  }

  public playTurboStart(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    // Comedic bubbly bean jet toot + rising bubbles + whoosh!
    this.tone(ctx, 'sawtooth', 115, 72, t, 0.18, 0.14);
    this.tone(ctx, 'sawtooth', 130, 290, t + 0.09, 0.32, 0.09);
    this.noise(ctx, t + 0.05, 0.62, 'bandpass', 380, 2600, 0.16, 1.3);
    const bubbleFreqs = [340, 480, 620, 790, 980];
    bubbleFreqs.forEach((f, i) => {
      this.tone(ctx, 'sine', f, f * 1.45, t + 0.06 + i * 0.075, 0.09, 0.11);
    });
  }

  public playTurboSmash(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.tone(ctx, 'sawtooth', 190, 65, t, 0.14, 0.15);
    this.noise(ctx, t, 0.16, 'lowpass', 2000, 380, 0.18, 1.1);
  }

  public playCrash(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    // Comedic bonk + splash + descending slide
    this.tone(ctx, 'sawtooth', 240, 90, t, 0.22, 0.18);
    this.noise(ctx, t + 0.02, 0.3, 'lowpass', 1800, 300, 0.2, 0.8);
    this.tone(ctx, 'triangle', 392, 349.23, t + 0.16, 0.14, 0.11);
    this.tone(ctx, 'triangle', 329.63, 220, t + 0.3, 0.36, 0.12);
  }

  public playNewHighScore(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const melody = [523.25, 659.25, 783.99, 1046.5];
    melody.forEach((freq, i) => {
      this.tone(ctx, 'triangle', freq, freq * 1.01, t + i * 0.11, 0.26, 0.14);
      this.tone(ctx, 'sine', freq * 0.5, freq * 0.5, t + i * 0.11, 0.22, 0.07);
    });
  }

  public playCoin(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.tone(ctx, 'sine', 987.77, 1020, t, 0.06, 0.11);
    this.tone(ctx, 'sine', 1318.5, 1360, t + 0.045, 0.11, 0.12);
  }

  public playBuy(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.tone(ctx, 'triangle', 587.33, 600, t, 0.08, 0.12);
    this.tone(ctx, 'triangle', 880, 900, t + 0.06, 0.1, 0.12);
    this.tone(ctx, 'sine', 1174.66, 1240, t + 0.12, 0.2, 0.12);
  }

  public playEquip(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.tone(ctx, 'sine', 420, 680, t, 0.075, 0.12);
  }
}

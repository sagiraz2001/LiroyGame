import { MusicTrackId } from './shopCatalog';

const MUTE_KEY = 'liroy_run_muted';
const MUSIC_MUTE_KEY = 'liroy_run_music_muted';

type AudioCtxConstructor = typeof AudioContext;

function getAudioContextConstructor(): AudioCtxConstructor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    AudioContext?: AudioCtxConstructor;
    webkitAudioContext?: AudioCtxConstructor;
  };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

interface TrackPattern {
  bpm: number;
  bassWave: OscillatorType;
  leadWave: OscillatorType;
  bassNotes: readonly number[]; // 16-step MIDI note or 0 for rest
  leadNotes: readonly number[]; // 16-step MIDI note or 0 for rest
  kickSteps: readonly number[]; // 16 steps: 1 or 0
  hatSteps: readonly number[];
  snareSteps: readonly number[];
  leadGain: number;
  bassGain: number;
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

const TRACK_PATTERNS: Record<MusicTrackId, TrackPattern> = {
  // Default free track: Fun upbeat "חומוס, בננות, חציל ושעועית" coastal groove!
  track_hummus_groove: {
    bpm: 124,
    bassWave: 'triangle',
    leadWave: 'sine',
    // C major / Mixolydian cheerful bounce
    bassNotes: [48, 0, 48, 55, 53, 0, 55, 0, 48, 0, 52, 55, 57, 0, 55, 52],
    leadNotes: [72, 0, 76, 79, 0, 76, 74, 72, 77, 0, 76, 74, 79, 0, 84, 0],
    kickSteps: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0],
    snareSteps: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
    hatSteps: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0],
    leadGain: 0.055,
    bassGain: 0.09,
  },
  // Psytrance: Rolling 16th-note rolling bass + acid arps at 138 BPM
  track_psytrance: {
    bpm: 138,
    bassWave: 'sawtooth',
    leadWave: 'sawtooth',
    bassNotes: [45, 45, 45, 45, 45, 45, 45, 45, 48, 48, 48, 48, 43, 43, 43, 43],
    leadNotes: [69, 0, 72, 76, 0, 81, 76, 0, 72, 76, 0, 84, 81, 76, 72, 0],
    kickSteps: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snareSteps: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hatSteps: [0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1],
    leadGain: 0.04,
    bassGain: 0.065,
  },
  // Leroy King of Hummus: Punchy EDM / Electro House
  track_hummus_king: {
    bpm: 128,
    bassWave: 'sawtooth',
    leadWave: 'square',
    bassNotes: [43, 0, 55, 0, 43, 0, 55, 46, 48, 0, 60, 0, 46, 0, 58, 0],
    leadNotes: [67, 70, 0, 74, 0, 79, 0, 74, 72, 0, 75, 79, 0, 74, 70, 0],
    kickSteps: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snareSteps: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0],
    hatSteps: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1],
    leadGain: 0.036,
    bassGain: 0.072,
  },
  // Cyber Eggplant: Retro-futuristic Synthwave
  track_cyber_eggplant: {
    bpm: 118,
    bassWave: 'sawtooth',
    leadWave: 'triangle',
    bassNotes: [40, 40, 52, 40, 40, 40, 52, 40, 43, 43, 55, 43, 45, 45, 57, 45],
    leadNotes: [76, 0, 79, 0, 83, 0, 79, 76, 74, 0, 79, 0, 76, 0, 0, 0],
    kickSteps: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0],
    snareSteps: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hatSteps: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1],
    leadGain: 0.055,
    bassGain: 0.068,
  },
  // Disco Beans: Funky octave bass & bright disco stabs
  track_disco_beans: {
    bpm: 122,
    bassWave: 'triangle',
    leadWave: 'square',
    bassNotes: [45, 57, 0, 45, 57, 0, 48, 60, 50, 62, 0, 50, 43, 55, 45, 57],
    leadNotes: [69, 0, 72, 0, 76, 0, 0, 79, 77, 0, 76, 0, 72, 74, 76, 0],
    kickSteps: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snareSteps: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hatSteps: [0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 1],
    leadGain: 0.035,
    bassGain: 0.095,
  },
};

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean;
  private musicMuted: boolean;
  private unlocked = false;

  // Procedural music sequencer state
  private activeTrackId: MusicTrackId = 'track_hummus_groove';
  private musicPlaying = false;
  private previewingTrackId: MusicTrackId | null = null;
  private tempoScale = 1.0;
  private schedulerId: number | null = null;
  private nextNoteTime = 0;
  private currentStep = 0;
  private customAudioEl: HTMLAudioElement | null = null;
  private customAudioUrl: string | null = null;

  constructor() {
    this.muted = this.readBoolPref(MUTE_KEY);
    this.musicMuted = this.readBoolPref(MUSIC_MUTE_KEY);
  }

  private readBoolPref(key: string): boolean {
    try {
      return localStorage.getItem(key) === '1';
    } catch {
      return false;
    }
  }

  private saveBoolPref(key: string, val: boolean): void {
    try {
      localStorage.setItem(key, val ? '1' : '0');
    } catch {
      // ignore storage errors in private mode
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public isMusicMuted(): boolean {
    return this.musicMuted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.saveBoolPref(MUTE_KEY, muted);
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    this.saveBoolPref(MUTE_KEY, this.muted);
    if (!this.muted) {
      this.unlock();
    }
    return this.muted;
  }

  public toggleMusicMute(): boolean {
    this.musicMuted = !this.musicMuted;
    this.saveBoolPref(MUSIC_MUTE_KEY, this.musicMuted);
    if (this.musicMuted) {
      this.pauseCustomAudio();
    } else {
      this.unlock();
      if (this.musicPlaying) {
        this.resumeCustomAudio();
      }
    }
    return this.musicMuted;
  }

  private customTrackMap: Partial<Record<MusicTrackId, string>> = {};
  private manifestLoaded = false;

  public async loadCustomAudioManifest(): Promise<void> {
    if (this.manifestLoaded || typeof fetch === 'undefined') return;
    this.manifestLoaded = true;
    try {
      const res = await fetch('/audio/manifest.json');
      if (!res.ok) return;
      const data = (await res.json()) as Record<string, string>;
      for (const [key, val] of Object.entries(data)) {
        if (typeof val === 'string' && val.trim()) {
          this.customTrackMap[key as MusicTrackId] = val.startsWith('/') ? val : `/audio/${val}`;
        }
      }
      if (this.customTrackMap[this.activeTrackId]) {
        this.customAudioUrl = this.customTrackMap[this.activeTrackId] ?? null;
      }
    } catch {
      // Fallback seamlessly to procedural Web Audio music
    }
  }

  public setActiveTrack(trackId: MusicTrackId, customMp3Url?: string): void {
    this.activeTrackId = trackId;
    this.customAudioUrl = customMp3Url ?? this.customTrackMap[trackId] ?? null;
    if (this.customAudioEl) {
      this.customAudioEl.pause();
      this.customAudioEl = null;
    }
  }

  public setTempoScale(scale: number): void {
    this.tempoScale = Math.max(0.95, Math.min(1.3, scale));
  }

  public unlock(): void {
    try {
      const Ctor = getAudioContextConstructor();
      if (!Ctor) return;
      if (!this.ctx) {
        this.ctx = new Ctor();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().then(() => {
          if (this.ctx && (this.musicPlaying || this.previewingTrackId)) {
            this.nextNoteTime = this.ctx.currentTime + 0.04;
          }
        });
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

  /* ============ Music Sequencer ============ */

  public startMusic(): void {
    this.unlock();
    this.musicPlaying = true;
    this.previewingTrackId = null;

    if (this.customAudioUrl && !this.musicMuted) {
      this.playCustomAudio(this.customAudioUrl);
      return;
    }

    this.ensureSchedulerRunning();
  }

  public stopMusic(): void {
    this.musicPlaying = false;
    this.pauseCustomAudio();
    if (!this.previewingTrackId) {
      this.stopScheduler();
    }
  }

  public previewTrack(trackId: MusicTrackId): void {
    this.unlock();
    this.previewingTrackId = trackId;
    this.currentStep = 0;
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().then(() => {
          if (this.ctx && this.previewingTrackId === trackId) {
            this.nextNoteTime = this.ctx.currentTime + 0.04;
          }
        });
      }
      this.nextNoteTime = this.ctx.currentTime + 0.04;
    }
    this.ensureSchedulerRunning();
  }

  public stopPreview(): void {
    this.previewingTrackId = null;
    if (!this.musicPlaying) {
      this.stopScheduler();
    }
  }

  private playCustomAudio(url: string): void {
    try {
      if (!this.customAudioEl) {
        const audio = new Audio(url);
        audio.loop = true;
        audio.volume = 0.45;
        this.customAudioEl = audio;
      }
      void this.customAudioEl.play().catch(() => {
        // Fallback to procedural music if custom MP3 fails
        this.customAudioUrl = null;
        this.ensureSchedulerRunning();
      });
    } catch {
      this.customAudioUrl = null;
      this.ensureSchedulerRunning();
    }
  }

  private pauseCustomAudio(): void {
    try {
      this.customAudioEl?.pause();
    } catch {
      // ignore
    }
  }

  private resumeCustomAudio(): void {
    if (this.customAudioEl && !this.musicMuted) {
      void this.customAudioEl.play().catch(() => undefined);
    }
  }

  private ensureSchedulerRunning(): void {
    if (this.schedulerId !== null || typeof window === 'undefined') return;
    const ctx = this.getReadyContext(true);
    if (!ctx) return;
    this.nextNoteTime = ctx.currentTime + 0.05;
    this.currentStep = 0;
    this.schedulerId = window.setInterval(() => {
      this.scheduleMusicAhead();
    }, 30);
  }

  private stopScheduler(): void {
    if (this.schedulerId !== null) {
      clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
  }

  private scheduleMusicAhead(): void {
    const isPreview = Boolean(this.previewingTrackId);
    if (!isPreview && (!this.musicPlaying || this.musicMuted)) return;

    const ctx = this.getReadyContext(true);
    if (!ctx) return;

    const trackId = this.previewingTrackId ?? this.activeTrackId;
    const pattern = TRACK_PATTERNS[trackId] ?? TRACK_PATTERNS.track_hummus_groove;
    const effectiveBpm = pattern.bpm * (isPreview ? 1 : this.tempoScale);
    const secondsPer16th = 60 / effectiveBpm / 4;

    if (this.nextNoteTime < ctx.currentTime - 0.25) {
      this.nextNoteTime = ctx.currentTime + 0.03;
    }

    while (this.nextNoteTime < ctx.currentTime + 0.14) {
      this.scheduleStep(ctx, pattern, this.currentStep, this.nextNoteTime, secondsPer16th);
      this.nextNoteTime += secondsPer16th;
      this.currentStep = (this.currentStep + 1) % 16;
    }
  }

  private scheduleStep(
    ctx: AudioContext,
    p: TrackPattern,
    step: number,
    time: number,
    stepDur: number
  ): void {
    if (p.kickSteps[step]) {
      this.tone(ctx, 'sine', 135, 42, time, 0.12, 0.16);
    }
    if (p.snareSteps[step]) {
      this.noise(ctx, time, 0.11, 'highpass', 1100, 2400, 0.065, 0.8);
      this.tone(ctx, 'triangle', 190, 110, time, 0.07, 0.045);
    }
    if (p.hatSteps[step]) {
      this.noise(ctx, time, 0.04, 'highpass', 5800, 7500, 0.025, 1.0);
    }

    const bassMidi = p.bassNotes[step];
    if (bassMidi > 0) {
      const freq = midiToFreq(bassMidi);
      this.tone(ctx, p.bassWave, freq, freq, time, stepDur * 0.9, p.bassGain);
    }

    const leadMidi = p.leadNotes[step];
    if (leadMidi > 0) {
      const freq = midiToFreq(leadMidi);
      this.tone(ctx, p.leadWave, freq, freq * 1.003, time, stepDur * 1.4, p.leadGain);
    }
  }

  /* ============ Low-level Synthesis Helpers ============ */

  private getReadyContext(allowWhenSfxMuted = false): AudioContext | null {
    if (!allowWhenSfxMuted && this.muted) return null;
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
    osc.frequency.setValueAtTime(Math.max(35, freqStart), startTime);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(35, freqEnd), startTime + duration);
    }
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(gainPeak, startTime + Math.min(0.014, duration * 0.25));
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
    gain.gain.linearRampToValueAtTime(gainPeak, startTime + Math.min(0.012, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }

  /* ============ SFX ============ */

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
    this.tone(ctx, 'sine', 210, 580, t, 0.16, 0.15);
    this.tone(ctx, 'triangle', 315, 740, t + 0.02, 0.14, 0.07);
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
    this.noise(ctx, t, 0.24, 'bandpass', 900, 2900, 0.13, 1.2);
    this.tone(ctx, 'sine', 587.33, 610, t + 0.02, 0.1, 0.14);
    this.tone(ctx, 'sine', 783.99, 820, t + 0.09, 0.12, 0.14);
    this.tone(ctx, 'triangle', 1046.5, 1120, t + 0.16, 0.22, 0.13);
  }

  public playHummus(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime;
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
    this.noise(ctx, t, 0.24, 'bandpass', 1400, 320, 0.22, 0.9);
    this.tone(ctx, 'sawtooth', 160, 58, t, 0.18, 0.15);
    this.tone(ctx, 'triangle', 523.25, 783.99, t + 0.05, 0.24, 0.13);
  }

  public playBeans(isGolden = false): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime;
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

  public playFever(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((f, idx) => {
      this.tone(ctx, 'sawtooth', f, f * 1.02, t + idx * 0.045, 0.22, 0.08);
      this.tone(ctx, 'triangle', f, f * 1.01, t + idx * 0.045, 0.25, 0.11);
    });
  }
}

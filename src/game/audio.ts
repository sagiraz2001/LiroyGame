import { DEFAULT_TRACK_ID, getShopItem, MusicTrackId } from './shopCatalog';

const MUTE_KEY = 'liroy_run_muted';
const MUSIC_MUTE_KEY = 'liroy_run_music_muted';
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

type AudioCtxConstructor = typeof AudioContext;

function getAudioContextConstructor(): AudioCtxConstructor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    AudioContext?: AudioCtxConstructor;
    webkitAudioContext?: AudioCtxConstructor;
  };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

export interface AudioDiagnostics {
  state: string;
  currentTime: number;
  rms: number;
  peak: number;
  peakHold: number;
  freqEnergy: number;
  activeTrack: MusicTrackId;
  previewingTrack: MusicTrackId | null;
  musicMuted: boolean;
  sfxMuted: boolean;
  customAudioFailed: number;
  isPlaybackActive: boolean;
}

type AccentStyle = 'leroy' | 'psytrance' | 'beans' | 'reggae' | 'banana';

interface TrackPattern {
  steps: 32;
  bpm: number;
  bassWave: OscillatorType;
  leadWave: OscillatorType;
  chordWave: OscillatorType;
  bassNotes: readonly number[]; // 32-step MIDI note or 0 for rest
  leadNotes: readonly number[]; // 32-step MIDI note or 0 for rest
  chordSteps: readonly (readonly number[])[]; // 32-step chord MIDI arrays
  kickSteps: readonly number[];
  snareSteps: readonly number[];
  hatSteps: readonly number[];
  percSteps: readonly number[]; // 0=rest, 1=low perc, 2=high perc, 3=clap/pop
  accentStyle: AccentStyle;
  leadGain: number;
  bassGain: number;
  chordGain: number;
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

const E: readonly number[] = [];

const TRACK_PATTERNS: Record<MusicTrackId, TrackPattern> = {
  // 1. Default free anthem: "לירוי הרמן – ההמנון הרשמי" (128 BPM Israeli EDM / Electro-Pop)
  'leroy-theme': {
    steps: 32,
    bpm: 128,
    bassWave: 'sawtooth',
    leadWave: 'square',
    chordWave: 'triangle',
    bassNotes: [
      48, 0, 48, 55, 48, 0, 60, 0, 44, 0, 44, 51, 44, 0, 56, 0,
      41, 0, 41, 48, 41, 0, 53, 0, 43, 0, 55, 0, 43, 55, 46, 0,
    ],
    leadNotes: [
      72, 0, 75, 79, 0, 79, 77, 75, 72, 0, 75, 80, 0, 79, 75, 0,
      77, 0, 75, 72, 0, 70, 72, 75, 79, 0, 77, 74, 79, 82, 84, 0,
    ],
    chordSteps: [
      [60, 63, 67], E, E, E, E, E, [60, 63, 67], E, [56, 60, 63], E, E, E, E, E, [56, 60, 63], E,
      [53, 56, 60], E, E, E, E, E, [53, 56, 60], E, [55, 59, 62], E, E, E, [55, 59, 62], E, E, E,
    ],
    kickSteps:  [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0],
    snareSteps: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
    hatSteps:   [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0],
    percSteps:  [0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 1, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 3, 0, 2, 0, 0, 3, 0],
    accentStyle: 'leroy',
    leadGain: 0.22,
    bassGain: 0.30,
    chordGain: 0.14,
  },

  // 2. "טראנס החומוס" (138 BPM Psytrance / Middle-Eastern Hijaz groove + darbuka + riser)
  'hummus-song': {
    steps: 32,
    bpm: 138,
    bassWave: 'sawtooth',
    leadWave: 'sawtooth',
    chordWave: 'sine',
    bassNotes: [
      38, 38, 38, 50, 38, 38, 38, 50, 39, 39, 39, 51, 39, 39, 39, 51,
      38, 38, 38, 50, 42, 42, 42, 54, 43, 43, 43, 55, 45, 45, 38, 50,
    ],
    leadNotes: [
      74, 75, 78, 79, 81, 0, 78, 75, 74, 0, 75, 78, 79, 78, 75, 74,
      81, 0, 82, 81, 79, 78, 79, 81, 86, 0, 81, 79, 78, 75, 74, 0,
    ],
    chordSteps: [
      [62, 66, 69], E, E, E, E, E, E, E, [63, 67, 70], E, E, E, E, E, E, E,
      [62, 66, 69], E, E, E, E, E, E, E, [67, 70, 74], E, E, E, [69, 73, 76], E, E, E,
    ],
    kickSteps:  [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snareSteps: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0],
    hatSteps:   [0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1],
    percSteps:  [1, 0, 2, 0, 0, 2, 1, 0, 2, 0, 1, 0, 2, 2, 0, 2, 1, 0, 2, 0, 0, 2, 1, 2, 3, 0, 2, 2, 1, 2, 2, 3],
    accentStyle: 'psytrance',
    leadGain: 0.20,
    bassGain: 0.28,
    chordGain: 0.14,
  },

  // 3. "טורבו שעועית" (124 BPM Funky Disco / Slap-Bass + brass stabs + turbo whoosh)
  'beans-song': {
    steps: 32,
    bpm: 124,
    bassWave: 'triangle',
    leadWave: 'square',
    chordWave: 'sawtooth',
    bassNotes: [
      45, 57, 0, 45, 57, 0, 48, 60, 50, 62, 0, 50, 43, 55, 45, 57,
      45, 57, 0, 48, 50, 62, 0, 50, 52, 64, 0, 52, 47, 59, 45, 0,
    ],
    leadNotes: [
      69, 0, 72, 74, 76, 0, 0, 79, 77, 0, 76, 72, 74, 0, 0, 0,
      76, 79, 0, 81, 0, 79, 76, 74, 72, 0, 74, 76, 79, 0, 81, 0,
    ],
    chordSteps: [
      E, E, [64, 67, 72], E, E, E, [64, 67, 72], E, E, E, [62, 65, 69], E, E, E, [62, 65, 69], E,
      E, E, [64, 67, 72], E, E, E, [62, 66, 69], E, [64, 68, 71], E, [64, 68, 71], E, E, E, [69, 72, 76], E,
    ],
    kickSteps:  [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0],
    snareSteps: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hatSteps:   [0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 1, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 1],
    percSteps:  [0, 0, 0, 3, 0, 0, 2, 0, 0, 0, 0, 3, 0, 0, 0, 0, 0, 0, 0, 3, 0, 0, 2, 0, 0, 3, 0, 0, 0, 2, 0, 0],
    accentStyle: 'beans',
    leadGain: 0.21,
    bassGain: 0.36,
    chordGain: 0.14,
  },

  // 4. "רגאיי הדייגים" (110 BPM Sunny Coastal Reggae / off-beat skank + steel drum)
  'fishing-song': {
    steps: 32,
    bpm: 110,
    bassWave: 'sine',
    leadWave: 'triangle',
    chordWave: 'triangle',
    bassNotes: [
      43, 0, 0, 50, 43, 0, 47, 0, 48, 0, 0, 55, 48, 0, 52, 0,
      50, 0, 0, 57, 50, 0, 54, 0, 43, 0, 50, 0, 43, 0, 47, 50,
    ],
    leadNotes: [
      79, 0, 74, 0, 71, 0, 74, 79, 76, 0, 72, 0, 76, 0, 79, 0,
      78, 0, 74, 0, 78, 0, 81, 0, 79, 78, 74, 0, 71, 0, 0, 0,
    ],
    chordSteps: [
      E, E, [67, 71, 74], E, E, E, [67, 71, 74], E, E, E, [64, 67, 72], E, E, E, [64, 67, 72], E,
      E, E, [66, 69, 74], E, E, E, [66, 69, 74], E, E, E, [67, 71, 74], E, E, E, [67, 71, 74], E,
    ],
    kickSteps:  [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0],
    snareSteps: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    hatSteps:   [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1],
    percSteps:  [0, 0, 0, 0, 2, 0, 0, 1, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 1, 0, 0, 0, 2, 0, 0, 0, 0],
    accentStyle: 'reggae',
    leadGain: 0.27,
    bassGain: 0.38,
    chordGain: 0.18,
  },

  // 5. "בננה בביס אחד" (132 BPM Tropical Electro / Arcade marimba-pluck groove)
  'banana-song': {
    steps: 32,
    bpm: 132,
    bassWave: 'sawtooth',
    leadWave: 'triangle',
    chordWave: 'square',
    bassNotes: [
      41, 0, 53, 0, 41, 0, 48, 0, 45, 0, 57, 0, 45, 0, 52, 0,
      46, 0, 58, 0, 46, 0, 53, 0, 48, 0, 60, 0, 48, 55, 52, 0,
    ],
    leadNotes: [
      77, 81, 0, 84, 81, 77, 0, 79, 81, 0, 84, 86, 84, 0, 81, 77,
      82, 86, 0, 89, 86, 82, 0, 84, 86, 84, 81, 79, 77, 81, 84, 0,
    ],
    chordSteps: [
      [65, 69, 72], E, E, [65, 69, 72], E, E, [65, 69, 72], E, [64, 69, 72], E, E, E, E, E, [64, 69, 72], E,
      [65, 70, 74], E, E, [65, 70, 74], E, E, [65, 70, 74], E, [67, 72, 76], E, E, E, [67, 72, 76], E, E, E,
    ],
    kickSteps:  [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0],
    snareSteps: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 1, 0, 1],
    hatSteps:   [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1],
    percSteps:  [0, 2, 0, 3, 0, 2, 0, 0, 0, 2, 0, 3, 0, 0, 2, 0, 0, 2, 0, 3, 0, 2, 0, 0, 0, 3, 0, 3, 0, 2, 3, 0],
    accentStyle: 'banana',
    leadGain: 0.28,
    bassGain: 0.28,
    chordGain: 0.14,
  },
};

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private analyser: AnalyserNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private timeDomainBuf: Uint8Array<ArrayBuffer> | null = null;
  private freqBuf: Uint8Array<ArrayBuffer> | null = null;

  private muted: boolean;
  private musicMuted: boolean;
  private unlocked = false;
  private silentWavPlayed = false;
  private peakHold = 0;
  private peakHoldUntil = 0;
  private pickupPitchStep = 0;
  private lastPickupPerfMs = 0;

  private static readonly PICKUP_SEMITONES = [0, 2, 4, 5, 7, 9, 11, 12];

  public resetPickupPitch(): void {
    this.pickupPitchStep = 0;
    this.lastPickupPerfMs = 0;
  }

  public getPickupPitchStep(): number {
    if (this.lastPickupPerfMs > 0 && performance.now() - this.lastPickupPerfMs > 1200) {
      return 0;
    }
    return SoundEngine.PICKUP_SEMITONES[this.pickupPitchStep] ?? 12;
  }

  private nextPickupPitchRatio(): number {
    const now = performance.now();
    if (this.lastPickupPerfMs > 0 && now - this.lastPickupPerfMs <= 1150) {
      this.pickupPitchStep = Math.min(
        SoundEngine.PICKUP_SEMITONES.length - 1,
        this.pickupPitchStep + 1
      );
    } else {
      this.pickupPitchStep = 0;
    }
    this.lastPickupPerfMs = now;
    const semis = SoundEngine.PICKUP_SEMITONES[this.pickupPitchStep] ?? 12;
    return Math.pow(2, semis / 12);
  }

  private activeTrackId: MusicTrackId = DEFAULT_TRACK_ID;
  private ownedTracks: MusicTrackId[] = [DEFAULT_TRACK_ID];
  private musicShuffle = false;
  private musicPlaying = false;
  private previewingTrackId: MusicTrackId | null = null;
  private tempoScale = 1.0;
  private schedulerId: number | null = null;
  private nextNoteTime = 0;
  private currentStep = 0;
  private totalStepsPlayed = 0;

  private customAudioEl: HTMLAudioElement | null = null;
  private customAudioUrl: string | null = null;
  private customTrackMap: Partial<Record<MusicTrackId, string>> = {};
  private failedCustomUrls = new Set<string>();
  private customAudioFailed = 0;
  private manifestLoaded = false;

  private stateListeners = new Set<(running: boolean) => void>();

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

  public subscribeState(cb: (running: boolean) => void): () => void {
    this.stateListeners.add(cb);
    cb(this.ctx?.state === 'running');
    return () => {
      this.stateListeners.delete(cb);
    };
  }

  private notifyStateListeners(): void {
    const running = this.ctx?.state === 'running';
    for (const cb of this.stateListeners) {
      try {
        cb(running);
      } catch {
        // ignore listener errors
      }
    }
  }

  private ensureAudioGraph(ctx: AudioContext): {
    masterGain: GainNode;
    sfxBus: GainNode;
    analyser: AnalyserNode;
  } {
    if (!this.masterGain || !this.compressor || !this.analyser || !this.sfxBus) {
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.6, ctx.currentTime);

      const comp = ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-14, ctx.currentTime);
      comp.knee.setValueAtTime(12, ctx.currentTime);
      comp.ratio.setValueAtTime(4, ctx.currentTime);
      comp.attack.setValueAtTime(0.004, ctx.currentTime);
      comp.release.setValueAtTime(0.15, ctx.currentTime);

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.45;

      const sfx = ctx.createGain();
      sfx.gain.setValueAtTime(this.muted ? 0.0001 : 1.0, ctx.currentTime);

      sfx.connect(master);
      master.connect(comp);
      comp.connect(analyser);
      analyser.connect(ctx.destination);

      this.masterGain = master;
      this.compressor = comp;
      this.analyser = analyser;
      this.sfxBus = sfx;
      this.timeDomainBuf = new Uint8Array(new ArrayBuffer(analyser.fftSize));
      this.freqBuf = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
    }
    return {
      masterGain: this.masterGain,
      sfxBus: this.sfxBus,
      analyser: this.analyser,
    };
  }

  private getSfxBus(ctx: AudioContext): GainNode {
    const { sfxBus } = this.ensureAudioGraph(ctx);
    return sfxBus;
  }

  private getMusicBus(ctx: AudioContext): GainNode {
    const { masterGain } = this.ensureAudioGraph(ctx);
    if (!this.musicBus) {
      const bus = ctx.createGain();
      bus.gain.setValueAtTime(1.0, ctx.currentTime);
      bus.connect(masterGain);
      this.musicBus = bus;
    }
    return this.musicBus;
  }

  private resetMusicBus(): void {
    this.peakHold = 0;
    this.peakHoldUntil = 0;

    if (this.musicBus && this.ctx) {
      const oldBus = this.musicBus;
      this.musicBus = null;
      try {
        const now = this.ctx.currentTime;
        oldBus.gain.cancelScheduledValues(now);
        oldBus.gain.setValueAtTime(Math.max(0.0001, oldBus.gain.value), now);
        oldBus.gain.exponentialRampToValueAtTime(0.0001, now + 0.025);
        window.setTimeout(() => {
          try {
            oldBus.disconnect();
          } catch {
            // ignore
          }
        }, 40);
      } catch {
        try {
          oldBus.disconnect();
        } catch {
          // ignore
        }
      }
    } else {
      this.musicBus = null;
    }

    if (this.customAudioEl) {
      try {
        this.customAudioEl.pause();
        this.customAudioEl.currentTime = 0;
      } catch {
        // ignore
      }
      this.customAudioEl = null;
    }
  }

  private handleContextStateChange(): void {
    const ctx = this.ctx;
    if (ctx && ctx.state === 'running' && (this.musicPlaying || this.previewingTrackId)) {
      if (this.nextNoteTime < ctx.currentTime) {
        this.nextNoteTime = ctx.currentTime + 0.02;
      }
      this.scheduleMusicAhead();
    }
    this.notifyStateListeners();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public isMusicMuted(): boolean {
    return this.musicMuted;
  }

  public isContextRunning(): boolean {
    return this.ctx?.state === 'running';
  }

  public isPreviewActuallyPlaying(trackId: MusicTrackId): boolean {
    if (this.previewingTrackId !== trackId) return false;
    if (this.customAudioEl && !this.customAudioEl.paused && !this.customAudioEl.error) {
      return true;
    }
    return this.ctx?.state === 'running';
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.saveBoolPref(MUTE_KEY, muted);
    if (this.sfxBus && this.ctx) {
      this.sfxBus.gain.setValueAtTime(muted ? 0.0001 : 1.0, this.ctx.currentTime);
    }
    if (muted) {
      this.peakHold = 0;
      this.peakHoldUntil = 0;
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    if (!this.muted) {
      this.unlock();
    }
    return this.muted;
  }

  public toggleMusicMute(): boolean {
    this.musicMuted = !this.musicMuted;
    this.saveBoolPref(MUSIC_MUTE_KEY, this.musicMuted);
    if (this.musicMuted) {
      this.resetMusicBus();
    } else {
      this.unlock();
      if (this.musicPlaying) {
        if (this.customAudioUrl && !this.failedCustomUrls.has(this.customAudioUrl)) {
          void this.playCustomAudio(this.customAudioUrl, false);
        } else {
          if (this.ctx) this.nextNoteTime = this.ctx.currentTime + 0.02;
          this.ensureSchedulerRunning();
          this.scheduleMusicAhead();
        }
      }
    }
    return this.musicMuted;
  }

  public getAudioDiagnostics(): AudioDiagnostics {
    const ctx = this.ctx;
    let rms = 0;
    let peak = 0;
    let freqEnergy = 0;

    if (ctx && this.analyser && this.timeDomainBuf && this.freqBuf && ctx.state === 'running') {
      this.analyser.getByteTimeDomainData(this.timeDomainBuf);
      let sumSq = 0;
      for (let i = 0; i < this.timeDomainBuf.length; i++) {
        const norm = (this.timeDomainBuf[i] - 128) / 128;
        const abs = Math.abs(norm);
        if (abs > peak) peak = abs;
        sumSq += norm * norm;
      }
      rms = Math.sqrt(sumSq / this.timeDomainBuf.length);

      this.analyser.getByteFrequencyData(this.freqBuf);
      let freqSum = 0;
      for (let i = 0; i < this.freqBuf.length; i++) {
        freqSum += this.freqBuf[i];
      }
      freqEnergy = freqSum / this.freqBuf.length;

      const now = performance.now();
      if (peak >= this.peakHold || now > this.peakHoldUntil) {
        this.peakHold = peak;
        this.peakHoldUntil = now + 450;
      }
    }

    const customActive = Boolean(this.customAudioEl && !this.customAudioEl.paused && !this.customAudioEl.error);
    const isPlaybackActive =
      customActive ||
      (Boolean(this.previewingTrackId || (this.musicPlaying && !this.musicMuted)) &&
        ctx?.state === 'running');

    return {
      state: ctx ? ctx.state : 'uninitialized',
      currentTime: ctx ? Number(ctx.currentTime.toFixed(3)) : 0,
      rms: Number(rms.toFixed(4)),
      peak: Number(peak.toFixed(4)),
      peakHold: Number(this.peakHold.toFixed(4)),
      freqEnergy: Number(freqEnergy.toFixed(2)),
      activeTrack: this.activeTrackId,
      previewingTrack: this.previewingTrackId,
      musicMuted: this.musicMuted,
      sfxMuted: this.muted,
      customAudioFailed: this.customAudioFailed,
      isPlaybackActive,
    };
  }

  public async loadCustomAudioManifest(): Promise<void> {
    if (this.manifestLoaded || typeof fetch === 'undefined') return;
    this.manifestLoaded = true;
    try {
      const res = await fetch('/audio/manifest.json');
      const contentType = (res.headers.get('content-type') ?? '').toLowerCase();
      // Cloudflare Workers SPA fallback guard: never parse HTML as manifest JSON
      if (!res.ok || !contentType.includes('json')) return;
      const data = (await res.json()) as Record<string, unknown>;
      const entries =
        data.available && typeof data.available === 'object'
          ? (data.available as Record<string, unknown>)
          : data;
      for (const [key, val] of Object.entries(entries)) {
        if (typeof val === 'string' && val.trim()) {
          const url = val.startsWith('/') ? val : `/audio/${val}`;
          this.customTrackMap[key as MusicTrackId] = url;
        }
      }
      if (this.customTrackMap[this.activeTrackId]) {
        this.customAudioUrl = this.customTrackMap[this.activeTrackId] ?? null;
      }
      this.notifyStateListeners();
    } catch {
      // Fallback seamlessly to procedural Web Audio music
    }
  }

  public hasVocalTrack(trackId: MusicTrackId): boolean {
    const url = this.customTrackMap[trackId];
    return Boolean(url && !this.failedCustomUrls.has(url));
  }

  public setOwnedTracks(tracks: MusicTrackId[]): void {
    this.ownedTracks = tracks.length > 0 ? Array.from(new Set(tracks)) : [DEFAULT_TRACK_ID];
  }

  public setMusicShuffle(enabled: boolean): void {
    this.musicShuffle = enabled;
  }

  public isMusicShuffle(): boolean {
    return this.musicShuffle;
  }

  public getActiveTrackId(): MusicTrackId {
    return this.activeTrackId;
  }

  public getCurrentLyricLine(trackId?: MusicTrackId): string | null {
    const id = trackId ?? this.previewingTrackId ?? this.activeTrackId;
    const item = getShopItem(id);
    const lines = item?.lyricLines;
    if (!lines || lines.length === 0) return null;
    if (this.customAudioEl && !this.customAudioEl.paused) {
      return lines[Math.floor(this.customAudioEl.currentTime / 4.2) % lines.length] ?? null;
    }
    return lines[Math.floor(this.totalStepsPlayed / 32) % lines.length] ?? null;
  }

  public setActiveTrack(trackId: MusicTrackId, customMp3Url?: string): void {
    const changed = this.activeTrackId !== trackId;
    this.activeTrackId = trackId;
    this.customAudioUrl = customMp3Url ?? this.customTrackMap[trackId] ?? null;
    if (changed && this.musicPlaying) {
      this.resetMusicBus();
      this.currentStep = 0;
      this.totalStepsPlayed = 0;
      if (this.customAudioUrl && !this.musicMuted && !this.failedCustomUrls.has(this.customAudioUrl)) {
        void this.playCustomAudio(this.customAudioUrl, false);
      } else {
        if (this.ctx) {
          this.nextNoteTime = this.ctx.currentTime + 0.02;
        }
        this.ensureSchedulerRunning();
        this.scheduleMusicAhead();
      }
    }
  }

  public setTempoScale(scale: number): void {
    this.tempoScale = Math.max(0.95, Math.min(1.25, scale));
    if (this.customAudioEl) {
      try {
        this.customAudioEl.playbackRate = Math.max(0.95, Math.min(1.15, this.tempoScale));
      } catch {
        // ignore
      }
    }
  }

  public getBeatPulse(timeFallback: number): number {
    if ((!this.musicPlaying && !this.previewingTrackId) || (this.musicMuted && !this.previewingTrackId)) {
      return 0;
    }
    const trackId = this.previewingTrackId ?? this.activeTrackId;
    const pattern = TRACK_PATTERNS[trackId] ?? TRACK_PATTERNS[DEFAULT_TRACK_ID];
    const bpm = pattern.bpm * (this.previewingTrackId ? 1 : this.tempoScale);
    const t = this.ctx && this.ctx.state === 'running' ? this.ctx.currentTime : timeFallback;
    const beatsPerSec = bpm / 60;
    const frac = (t * beatsPerSec) % 1;
    return Math.pow(Math.max(0, 1 - frac), 2.4);
  }

  /**
   * 100% synchronous iOS Safari / Mobile Chrome user-gesture unlock.
   * Call directly at the top of pointerdown/touchstart/click/keydown handlers before any await!
   */
  public unlock(): void {
    try {
      // iOS 17+ route audio through media playback channel (works even on Ring/Silent switch)
      if (typeof navigator !== 'undefined' && 'audioSession' in navigator) {
        try {
          (navigator as Navigator & { audioSession?: { type: string } }).audioSession!.type = 'playback';
        } catch {
          // ignore on unsupported browsers
        }
      }

      const Ctor = getAudioContextConstructor();
      if (!Ctor) return;
      if (!this.ctx) {
        this.ctx = new Ctor();
        this.ensureAudioGraph(this.ctx);
        this.ctx.onstatechange = () => this.handleContextStateChange();
      } else {
        this.ensureAudioGraph(this.ctx);
      }

      const ctx = this.ctx;
      const stateStr = ctx.state as string;
      if (stateStr === 'suspended' || stateStr === 'interrupted') {
        void ctx.resume().then(() => {
          if (this.ctx) {
            if (this.musicPlaying || this.previewingTrackId) {
              this.nextNoteTime = this.ctx.currentTime + 0.02;
              this.scheduleMusicAhead();
            }
          }
          this.notifyStateListeners();
        });
      }

      if (!this.unlocked) {
        const { masterGain } = this.ensureAudioGraph(ctx);
        const buffer = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.connect(masterGain);
        src.start(0);
        this.unlocked = true;
      }

      if (!this.silentWavPlayed && typeof Audio !== 'undefined') {
        this.silentWavPlayed = true;
        try {
          const silent = new Audio(SILENT_WAV_DATA_URI);
          silent.setAttribute('playsinline', '');
          silent.volume = 0.01;
          void silent.play().catch(() => {
            this.silentWavPlayed = false;
          });
        } catch {
          // ignore
        }
      }
    } catch {
      // audio is best-effort on constrained browsers
    }
  }

  /* ============ Music Sequencer ============ */

  public startMusic(): void {
    this.unlock();
    this.stopScheduler();
    this.resetMusicBus();

    if (this.musicShuffle && this.ownedTracks.length > 1) {
      const pool = this.ownedTracks.filter((t) => t !== this.activeTrackId);
      const picked = pool[Math.floor(Math.random() * pool.length)] ?? this.ownedTracks[0];
      this.activeTrackId = picked;
      this.customAudioUrl = this.customTrackMap[picked] ?? null;
    }
    this.musicPlaying = true;
    this.previewingTrackId = null;
    this.currentStep = 0;
    this.totalStepsPlayed = 0;

    if (this.customAudioUrl && !this.musicMuted && !this.failedCustomUrls.has(this.customAudioUrl)) {
      void this.playCustomAudio(this.customAudioUrl, false);
      return;
    }

    if (this.ctx) {
      this.nextNoteTime = this.ctx.currentTime + 0.02;
    }
    this.ensureSchedulerRunning();
    this.scheduleMusicAhead();
  }

  public stopMusic(): void {
    this.musicPlaying = false;
    this.resetMusicBus();
    if (!this.previewingTrackId) {
      this.stopScheduler();
    }
    this.notifyStateListeners();
  }

  public previewTrack(trackId: MusicTrackId): void {
    this.unlock();
    this.stopScheduler();
    this.resetMusicBus();

    this.previewingTrackId = trackId;
    this.currentStep = 0;
    this.totalStepsPlayed = 0;

    const customUrl = this.customTrackMap[trackId];
    if (customUrl && !this.failedCustomUrls.has(customUrl)) {
      void this.playCustomAudio(customUrl, true);
      this.notifyStateListeners();
      return;
    }

    if (this.ctx) {
      this.nextNoteTime = this.ctx.currentTime + 0.02;
    }
    this.ensureSchedulerRunning();
    this.scheduleMusicAhead();
    this.notifyStateListeners();
  }

  public stopPreview(): void {
    this.previewingTrackId = null;
    this.resetMusicBus();
    if (!this.musicPlaying) {
      this.stopScheduler();
    }
    this.notifyStateListeners();
  }

  private fallbackToSynth(url: string, isPreview: boolean): void {
    this.failedCustomUrls.add(url);
    this.customAudioFailed++;
    if (!isPreview) {
      this.customAudioUrl = null;
    }
    this.customAudioEl = null;
    if (this.previewingTrackId || (this.musicPlaying && !this.musicMuted)) {
      if (this.ctx) {
        this.nextNoteTime = this.ctx.currentTime + 0.02;
      }
      this.ensureSchedulerRunning();
      this.scheduleMusicAhead();
    }
    this.notifyStateListeners();
  }

  private async playCustomAudio(url: string, isPreview = false): Promise<void> {
    if (this.failedCustomUrls.has(url)) {
      this.fallbackToSynth(url, isPreview);
      return;
    }
    try {
      // Cloudflare Workers SPA fallback guard: verify response is actually audio/* before loading!
      const headRes = await fetch(url, { method: 'HEAD' });
      const contentType = (headRes.headers.get('content-type') ?? '').toLowerCase();
      if (!headRes.ok || !contentType.startsWith('audio/')) {
        this.fallbackToSynth(url, isPreview);
        return;
      }

      if (isPreview && !this.previewingTrackId) return;
      if (!isPreview && (!this.musicPlaying || this.musicMuted)) return;

      const audio = new Audio(url);
      audio.setAttribute('playsinline', '');
      audio.preload = 'auto';
      audio.loop = true;
      audio.volume = 0.5;
      audio.playbackRate = isPreview ? 1.0 : Math.max(0.95, Math.min(1.15, this.tempoScale));

      const ready = await new Promise<boolean>((resolve) => {
        const onReady = () => {
          cleanup();
          resolve(true);
        };
        const onErr = () => {
          cleanup();
          resolve(false);
        };
        const cleanup = () => {
          audio.removeEventListener('canplaythrough', onReady);
          audio.removeEventListener('error', onErr);
        };
        audio.addEventListener('canplaythrough', onReady, { once: true });
        audio.addEventListener('error', onErr, { once: true });
        audio.load();
      });

      if (!ready) {
        this.fallbackToSynth(url, isPreview);
        return;
      }

      if (isPreview && !this.previewingTrackId) return;
      if (!isPreview && (!this.musicPlaying || this.musicMuted)) return;

      this.customAudioEl = audio;
      await audio.play();
      this.notifyStateListeners();
    } catch {
      this.fallbackToSynth(url, isPreview);
    }
  }

  private ensureSchedulerRunning(): void {
    if (this.schedulerId !== null || typeof window === 'undefined') return;
    const ctx = this.getReadyContext(true);
    if (!ctx) return;
    if (this.nextNoteTime < ctx.currentTime) {
      this.nextNoteTime = ctx.currentTime + 0.02;
    }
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
    if (!ctx || ctx.state !== 'running') return;

    const trackId = this.previewingTrackId ?? this.activeTrackId;
    const pattern = TRACK_PATTERNS[trackId] ?? TRACK_PATTERNS[DEFAULT_TRACK_ID];
    const effectiveBpm = pattern.bpm * (isPreview ? 1 : this.tempoScale);
    const secondsPer16th = 60 / effectiveBpm / 4;
    const bus = this.getMusicBus(ctx);

    if (this.nextNoteTime < ctx.currentTime) {
      this.nextNoteTime = ctx.currentTime + 0.02;
    }

    while (this.nextNoteTime < ctx.currentTime + 0.14) {
      this.scheduleStep(ctx, bus, pattern, this.currentStep, this.nextNoteTime, secondsPer16th);
      this.nextNoteTime += secondsPer16th;
      this.currentStep = (this.currentStep + 1) % pattern.steps;
      this.totalStepsPlayed++;
    }
  }

  private scheduleStep(
    ctx: AudioContext,
    bus: AudioNode,
    p: TrackPattern,
    step: number,
    time: number,
    stepDur: number
  ): void {
    if (p.kickSteps[step]) {
      this.tone(ctx, 'sine', 140, 42, time, 0.13, 0.52, bus);
    }
    if (p.snareSteps[step]) {
      this.noise(ctx, time, 0.1, 'highpass', 1100, 2400, 0.22, 0.8, bus);
      this.tone(ctx, 'triangle', 195, 108, time, 0.075, 0.16, bus);
    }
    if (p.hatSteps[step]) {
      this.noise(ctx, time, 0.04, 'highpass', 5800, 7600, 0.1, 1.0, bus);
    }

    const perc = p.percSteps[step];
    if (perc === 1) {
      this.tone(ctx, 'sine', 185, 102, time, 0.095, 0.24, bus);
    } else if (perc === 2) {
      this.tone(ctx, 'triangle', 680, 420, time, 0.048, 0.16, bus);
      this.noise(ctx, time, 0.03, 'bandpass', 2400, 3200, 0.08, 2.2, bus);
    } else if (perc === 3) {
      this.noise(ctx, time, 0.068, 'bandpass', 1500, 2200, 0.16, 1.5, bus);
    }

    const bassMidi = p.bassNotes[step];
    if (bassMidi > 0) {
      const freq = midiToFreq(bassMidi);
      this.tone(ctx, p.bassWave, freq, freq, time, stepDur * 0.88, p.bassGain, bus);
    }

    const leadMidi = p.leadNotes[step];
    if (leadMidi > 0) {
      const freq = midiToFreq(leadMidi);
      this.tone(ctx, p.leadWave, freq, freq * 1.003, time, stepDur * 1.35, p.leadGain, bus);
    }

    const chord = p.chordSteps[step];
    if (chord && chord.length > 0) {
      const perVoice = p.chordGain / chord.length;
      for (const midi of chord) {
        const freq = midiToFreq(midi);
        this.tone(ctx, p.chordWave, freq, freq, time, stepDur * 1.8, perVoice, bus);
      }
    }

    if (p.accentStyle === 'leroy' && (step === 15 || step === 31)) {
      this.tone(ctx, 'sawtooth', 320, 1180, time, 0.085, 0.14, bus);
      this.noise(ctx, time + 0.04, 0.08, 'bandpass', 1000, 2800, 0.12, 1.4, bus);
    } else if (p.accentStyle === 'psytrance' && step >= 28) {
      const frac = (step - 28) / 3;
      this.noise(ctx, time, stepDur * 0.95, 'bandpass', 700 + frac * 1800, 1200 + frac * 2400, 0.12 + frac * 0.06, 2.0, bus);
    } else if (p.accentStyle === 'beans' && (step === 14 || step === 30)) {
      this.noise(ctx, time, 0.14, 'bandpass', 420, 2100, 0.15, 1.5, bus);
      this.tone(ctx, 'sine', 240, 520, time, 0.09, 0.16, bus);
    } else if (p.accentStyle === 'reggae' && (step === 0 || step === 16)) {
      this.noise(ctx, time, 0.28, 'bandpass', 1400, 750, 0.08, 1.1, bus);
    } else if (p.accentStyle === 'banana' && (step === 15 || step === 31)) {
      this.tone(ctx, 'square', 640, 280, time, 0.055, 0.14, bus);
      this.tone(ctx, 'triangle', 420, 960, time + 0.05, 0.06, 0.16, bus);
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
        this.ensureAudioGraph(this.ctx);
        this.ctx.onstatechange = () => this.handleContextStateChange();
      } else {
        this.ensureAudioGraph(this.ctx);
      }
      const stateStr = this.ctx.state as string;
      if (stateStr === 'suspended' || stateStr === 'interrupted') {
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
    gainPeak: number,
    dest?: AudioNode
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(35, freqStart), startTime);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(35, freqEnd), startTime + duration);
    }
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(gainPeak, startTime + Math.min(0.012, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    osc.connect(gain);
    gain.connect(dest ?? this.getSfxBus(ctx));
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
    q = 1.2,
    dest?: AudioNode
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
    gain.gain.linearRampToValueAtTime(gainPeak, startTime + Math.min(0.01, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest ?? this.getSfxBus(ctx));
    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }

  /* ============ SFX (routed via sfxBus -> masterGain -> compressor -> analyser -> destination) ============ */

  public playLaneSwitch(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const bus = this.getSfxBus(ctx);
    this.tone(ctx, 'triangle', 260, 420, t, 0.065, 0.24, bus);
    this.noise(ctx, t, 0.05, 'bandpass', 1100, 1900, 0.1, 1.8, bus);
  }

  public playJump(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const bus = this.getSfxBus(ctx);
    this.tone(ctx, 'sine', 210, 580, t, 0.16, 0.36, bus);
    this.tone(ctx, 'triangle', 315, 740, t + 0.02, 0.14, 0.2, bus);
  }

  public playSlide(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const bus = this.getSfxBus(ctx);
    this.noise(ctx, t, 0.18, 'bandpass', 1800, 420, 0.28, 1.4, bus);
    this.tone(ctx, 'sine', 340, 140, t, 0.14, 0.2, bus);
  }

  public playBanana(_combo: number): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const bus = this.getSfxBus(ctx);
    const ratio = this.nextPickupPitchRatio();
    const base = 523.25 * ratio;
    this.tone(ctx, 'sine', base, base * 1.02, t, 0.09, 0.34, bus);
    this.tone(ctx, 'triangle', base * 1.25, base * 1.3, t + 0.045, 0.11, 0.26, bus);
  }

  public playEggplant(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const bus = this.getSfxBus(ctx);
    this.tone(ctx, 'sine', 300, 620, t, 0.11, 0.36, bus);
    this.tone(ctx, 'triangle', 490, 780, t + 0.065, 0.14, 0.32, bus);
  }

  public playFish(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const bus = this.getSfxBus(ctx);
    const ratio = this.nextPickupPitchRatio();
    this.noise(ctx, t, 0.24, 'bandpass', 900, 2900, 0.28, 1.2, bus);
    this.tone(ctx, 'sine', 587.33 * ratio, 610 * ratio, t + 0.02, 0.1, 0.34, bus);
    this.tone(ctx, 'sine', 783.99 * ratio, 820 * ratio, t + 0.09, 0.12, 0.34, bus);
    this.tone(ctx, 'triangle', 1046.5 * ratio, 1120 * ratio, t + 0.16, 0.22, 0.3, bus);
  }

  public playHummus(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const bus = this.getSfxBus(ctx);
    const notes = [392.0, 493.88, 587.33, 783.99];
    notes.forEach((n, idx) => {
      this.tone(ctx, 'triangle', n, n * 1.015, t + idx * 0.05, 0.28, 0.28, bus);
    });
    this.tone(ctx, 'sine', 196, 392, t, 0.14, 0.26, bus);
  }

  public playShieldBreak(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const bus = this.getSfxBus(ctx);
    this.noise(ctx, t, 0.24, 'bandpass', 1400, 320, 0.4, 0.9, bus);
    this.tone(ctx, 'sawtooth', 160, 58, t, 0.18, 0.32, bus);
    this.tone(ctx, 'triangle', 523.25, 783.99, t + 0.05, 0.24, 0.3, bus);
  }

  public playBeans(isGolden = false): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const bus = this.getSfxBus(ctx);
    this.tone(ctx, 'square', 680, 920, t, 0.055, 0.2, bus);
    this.tone(ctx, 'triangle', 340, isGolden ? 1040 : 620, t + 0.04, 0.18, 0.32, bus);
    if (isGolden) {
      this.tone(ctx, 'sine', 880, 1320, t + 0.1, 0.22, 0.32, bus);
    }
  }

  public playTurboStart(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const bus = this.getSfxBus(ctx);
    this.tone(ctx, 'sawtooth', 115, 72, t, 0.18, 0.3, bus);
    this.tone(ctx, 'sawtooth', 130, 290, t + 0.09, 0.32, 0.24, bus);
    this.noise(ctx, t + 0.05, 0.62, 'bandpass', 380, 2600, 0.32, 1.3, bus);
    const bubbleFreqs = [340, 480, 620, 790, 980];
    bubbleFreqs.forEach((f, i) => {
      this.tone(ctx, 'sine', f, f * 1.45, t + 0.06 + i * 0.075, 0.09, 0.26, bus);
    });
  }

  public playBoostWarningBeep(urgent = false): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const bus = this.getSfxBus(ctx);
    const freq = urgent ? 980 : 760;
    this.tone(ctx, 'sine', freq, freq * 1.04, t, 0.07, 0.28, bus);
    this.tone(ctx, 'triangle', freq * 0.5, freq * 0.5, t, 0.06, 0.14, bus);
  }

  public playTurboSmash(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const bus = this.getSfxBus(ctx);
    this.tone(ctx, 'sawtooth', 190, 65, t, 0.14, 0.32, bus);
    this.noise(ctx, t, 0.16, 'lowpass', 2000, 380, 0.34, 1.1, bus);
  }

  public playCrash(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const bus = this.getSfxBus(ctx);
    this.tone(ctx, 'sawtooth', 240, 90, t, 0.22, 0.38, bus);
    this.noise(ctx, t + 0.02, 0.3, 'lowpass', 1800, 300, 0.4, 0.8, bus);
    this.tone(ctx, 'triangle', 392, 349.23, t + 0.16, 0.14, 0.26, bus);
    this.tone(ctx, 'triangle', 329.63, 220, t + 0.3, 0.36, 0.28, bus);
  }

  public playNewHighScore(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const bus = this.getSfxBus(ctx);
    const melody = [523.25, 659.25, 783.99, 1046.5];
    melody.forEach((freq, i) => {
      this.tone(ctx, 'triangle', freq, freq * 1.01, t + i * 0.11, 0.26, 0.32, bus);
      this.tone(ctx, 'sine', freq * 0.5, freq * 0.5, t + i * 0.11, 0.22, 0.18, bus);
    });
  }

  public playCoin(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const bus = this.getSfxBus(ctx);
    const ratio = this.nextPickupPitchRatio();
    this.tone(ctx, 'sine', 987.77 * ratio, 1020 * ratio, t, 0.06, 0.28, bus);
    this.tone(ctx, 'sine', 1318.5 * ratio, 1360 * ratio, t + 0.045, 0.11, 0.3, bus);
  }

  public playBuy(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const bus = this.getSfxBus(ctx);
    this.tone(ctx, 'triangle', 587.33, 600, t, 0.08, 0.3, bus);
    this.tone(ctx, 'triangle', 880, 900, t + 0.06, 0.1, 0.3, bus);
    this.tone(ctx, 'sine', 1174.66, 1240, t + 0.12, 0.2, 0.3, bus);
  }

  public playEquip(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const bus = this.getSfxBus(ctx);
    this.tone(ctx, 'sine', 420, 680, t, 0.075, 0.28, bus);
  }

  public playFever(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const bus = this.getSfxBus(ctx);
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((f, idx) => {
      this.tone(ctx, 'sawtooth', f, f * 1.02, t + idx * 0.045, 0.22, 0.22, bus);
      this.tone(ctx, 'triangle', f, f * 1.01, t + idx * 0.045, 0.25, 0.26, bus);
    });
  }

  public playSeagullSquawk(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const bus = this.getSfxBus(ctx);
    this.tone(ctx, 'sawtooth', 1120, 1680, t, 0.14, 0.22, bus);
    this.tone(ctx, 'sawtooth', 1580, 920, t + 0.12, 0.22, 0.20, bus);
    this.noise(ctx, t + 0.05, 0.24, 'bandpass', 1900, 1200, 0.16, 1.4, bus);
  }
}

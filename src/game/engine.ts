import { updateLeroyAnimation } from './animation';
import { GameAssets, getAssetsSummary } from './assets';
import { SoundEngine } from './audio';
import {
  AERIAL_COLLECT_MIN_PLAYER_Y,
  doesPlayerClearObstacleVertically,
  GRAVITY_APEX,
  GRAVITY_APEX_VY_THRESHOLD,
  GRAVITY_DOWN,
  GRAVITY_UP,
  NORMAL_JUMP_IMPULSE,
  PLAYER_SLIDE_HEIGHT,
  PLAYER_STAND_HEIGHT,
  RAMP_JUMP_IMPULSE,
} from './physicsConstants';
import { computeProjection, project, renderGame } from './renderer';
import { DEFAULT_WORLD_ID, WorldId } from './worlds';
import {
  DEFAULT_HOVERBOARD_ID,
  DEFAULT_TRACK_ID,
  EquippedGear,
  getDailyWordForDate,
  MusicTrackId,
  UpgradeLevels,
} from './shopCatalog';
import {
  BASE_START_SPEED,
  computeBaseSpeed,
  getDifficultyPhase,
  MAX_BOOST_SPEED,
  MAX_RUN_SPEED,
  Spawner,
} from './spawner';
import {
  ArmedConsumables,
  CameraZoomMode,
  CloudEntity,
  CollectibleEntity,
  CollectibleKind,
  DeathHazardKind,
  DuelTarget,
  FloatingText,
  GamePhase,
  GhostSample,
  HoverboardId,
  HudSnapshot,
  InputAction,
  Lane,
  ObstacleEntity,
  ObstacleVariant,
  Particle,
  PlayerState,
  RunMode,
  RunStats,
  SceneryBuoy,
  SeagullEntity,
  WordHuntPopup,
  WordHuntState,
} from './types';

const GHOST_TRACE_KEY = 'liroy_ghost_trace_v1';
const SEAGULL_EVENT_STEP = 1000;

function getTodaySeedKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

const TURBO_BASE_DURATION = 4.5;
const FEVER_BASE_DURATION = 3.8;
const HOVER_DURATION = 3.6;
const GOLDEN_RUSH_DURATION = 4.5;
const GIANT_BANANA_DURATION = 4.0;
const MAGNET_DURATION = 6.0;
const OPENING_X2_DURATION = 20.0;
const HEADSTART_TARGET_DIST = 250;
const HOVERBOARD_DURATION = 15.0;
const HOVERBOARD_COOLDOWN = 20.0;
const HOVERBOARD_MAX_USES_PER_RUN = 2;
const SKY_PIER_DURATION = 8.0;

const GLOBAL_BOOST_COOLDOWN_TIME = 21.0;
const GLOBAL_BOOST_COOLDOWN_DIST = 290;
const BOOST_WARNING_WINDOW = 0.8;

const COMBO_WINDOW = 2.6;
const MAX_FLOATING_TEXTS = 2;
const MAX_PARTICLES = 40;
const FLOATING_TEXT_LIFE = 0.55;
const DELTA_POPUP_DURATION = 0.7;
const EVENT_BANNER_DURATION = 1.6;
const MILESTONE_STEP = 500;

// Snappy asymmetric jump physics (unified with physicsConstants.ts)
const JUMP_IMPULSE = NORMAL_JUMP_IMPULSE;
const FAST_FALL_VY = -24.0;
const COYOTE_TIME = 0.085;
const INPUT_BUFFER_WINDOW = 0.13;
const SLIDE_DURATION = 0.6;
const SLIDE_GRACE = 0.055;
const LANE_SWITCH_SPEED = 18.0;

function computeMultiplier(comboCount: number): number {
  if (comboCount >= 22) return 5;
  if (comboCount >= 15) return 4;
  if (comboCount >= 9) return 3;
  if (comboCount >= 4) return 2;
  return 1;
}

function createInitialCounts(): Record<CollectibleKind, number> {
  return { hummus: 0, banana: 0, eggplant: 0, beans: 0, fish: 0 };
}

function createInitialPlayer(): PlayerState {
  return {
    targetLane: 0,
    laneX: 0,
    laneVel: 0,
    y: 0,
    vy: 0,
    isJumping: false,
    isSliding: false,
    slideTimer: 0,
    slideGraceTimer: 0,
    coyoteTimer: COYOTE_TIME,
    queuedSlideOnLand: false,
    runPhase: 0,
    squashX: 1,
    squashY: 1,
    landSquash: 0,
    tilt: 0,
    rodWhip: 0,
    hitTimer: 0,
    celebrateTimer: 0,
    animState: 'idle',
    hasShield: false,
    invulnTimer: 0,
    turboCharge: 0,
    turboTimer: 0,
    turboDuration: TURBO_BASE_DURATION,
    hoverBoardTimer: 0,
    giantBananaTimer: 0,
    magnetTimer: 0,
    rimFlashTimer: 0,
    crashProgress: 0,
  };
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onRunComplete?: (stats: RunStats) => void;
  onDebugAddCoins?: (amount: number) => void;
  onHoverboardConsumed?: () => void;
  onWordHuntLetterCollected?: (slotIndex: number) => void;
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private assets: GameAssets;
  private sound: SoundEngine;
  private spawner = new Spawner();
  private callbacks: EngineCallbacks;

  private phase: GamePhase = 'start';
  private rafId: number | null = null;
  private lastTimestamp = 0;
  private time = 0;
  private runTime = 0;

  private width = 390;
  private height = 844;
  private dpr = 1;
  private cameraZoom: CameraZoomMode = 'compact';

  private distance = 0;
  private nextMilestone = MILESTONE_STEP;
  private bonusScore = 0;
  private coinsEarned = 0;
  private walletCoins = 0;
  private highScore = 0;
  private bestDistance = 0;
  private isNewHighScore = false;
  private equippedGear: EquippedGear = {};
  private equippedWorld: WorldId = DEFAULT_WORLD_ID;
  private upgrades: UpgradeLevels = {};

  private comboCount = 0;
  private comboTimer = 0;
  private maxCombo = 0;
  private obstaclesSmashed = 0;
  private obstaclesJumped = 0;
  private feverProgress = 0;
  private feverTimer = 0;
  private feverDuration = FEVER_BASE_DURATION;

  // Anti-chaining global boost cooldown & expiry warning
  private boostCooldownTime = 0;
  private boostCooldownDist = 0;
  private boostExpiring = false;
  private boostWarningBeepStage = 0;

  // Aggregated HUD delta popups & major-event toast banner (eliminates floating-text spam)
  private scoreDeltaAccum = 0;
  private scoreDeltaTimer = 0;
  private coinDeltaAccum = 0;
  private coinDeltaTimer = 0;
  private fishEarned = 0;
  private fishDeltaAccum = 0;
  private fishDeltaTimer = 0;
  private openingX2Timer = 0;
  private openingX2BonusDist = 0;
  private headstartActive = false;
  private eventBanner: string | null = null;
  private eventBannerTimer = 0;
  private nearMissThrottleTimer = 0;

  private reviveUsed = false;
  private reviveTimer = 0;
  private lastHitFxX = 0;
  private lastHitFxY = 0;
  private recordGateDistance = 0;
  private recordGateLabel = '';
  private recordGateCleared = false;
  private nextGoldenRushDist = MILESTONE_STEP;
  private goldenRushTimer = 0;
  private tutorialStep: number | null = null;
  private tutorialPrompt: string | null = null;
  private hitStopTimer = 0;
  private rivalName: string | null = null;
  private rivalDistance = 0;
  private mode: RunMode = 'normal';
  private duelTarget: DuelTarget | null = null;
  private nearMisses = 0;
  private feverCount = 0;
  private seagullsSurvived = 0;
  private revivedUsedInRun = false;
  private killedBy: DeathHazardKind | undefined = undefined;
  private shieldBreakCooldownTimer = 0;
  private turboCooldownTimer = 0;

  // Hoverboard state
  private hoverboardTimer = 0;
  private hoverboardCooldown = 0;
  private hoverboardUsesInRun = 0;
  private hoverboardCount = 2;
  private equippedHoverboard: HoverboardId = DEFAULT_HOVERBOARD_ID;

  // Sky Pier Detour state
  private skyPierTimer = 0;
  private nextSkyRampDist = 780;
  private skyPierSpawnTimer = 0;
  private skyPierItemsSpawned = 0;
  private skyPierFishSpawned = 0;

  // 2,000m Storm Wave state
  private nextStormWaveDist = 2000;
  private stormWaveTimer = 0;
  private stormWavePhase: 'idle' | 'warning' | 'surge' = 'idle';
  private stormWaveSubTimer = 0;
  private stormWaveLane: Lane = 0;
  private stormWaveZ = 56;
  private stormWaveSurgesLeft = 0;
  private stormWaveHitInEvent = false;

  // Daily Word Hunt state
  private wordHuntWord = getDailyWordForDate(getTodaySeedKey());
  private wordHuntSlots: boolean[] = Array.from({ length: this.wordHuntWord.length }, () => false);
  private nextWordLetterDist = 190;
  private wordHuntPopup: WordHuntPopup | null = null;
  private wordHuntPopupTimer = 0;

  // Dynamic Cosmetic Weather (capped <= 45 particles)
  private weatherParticles: Array<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    size: number;
    kind: 'rain' | 'leaf';
  }> = [];
  private weatherKind: 'rain' | 'leaf' = 'rain';

  // 1,000m Seagull Attack state
  private nextSeagullDist = SEAGULL_EVENT_STEP;
  private seagullTimer = 0;
  private seagullLane: Lane = 0;
  private seagullPhase: 'idle' | 'warning' | 'swoop' = 'idle';
  private seagullSubTimer = 0;
  private seagullZ = 52;
  private seagullSwoopsLeft = 0;
  private seagullRobbedInEvent = false;

  // Holographic Ghost Rival state
  private showGhost = true;
  private bestGhostTrace: GhostSample[] = [];
  private currentGhostTrace: GhostSample[] = [];
  private nextGhostSampleDist = 20;
  private ghostOvertakeShown = false;

  private counts: Record<CollectibleKind, number> = createInitialCounts();

  private player: PlayerState = createInitialPlayer();
  private obstacles: ObstacleEntity[] = [];
  private collectibles: CollectibleEntity[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private clouds: CloudEntity[] = [];
  private seagulls: SeagullEntity[] = [];
  private buoys: SceneryBuoy[] = [];

  private bufferedAction: InputAction | null = null;
  private bufferedActionTimer = 0;

  private turboZoom = 0;
  private cameraPanX = 0;
  private shakeMagnitude = 0;
  private shakeX = 0;
  private shakeY = 0;
  private jetParticleAccum = 0;
  private trailParticleAccum = 0;
  private hudEmitAccum = 0;
  private lastHudSignature = '';

  constructor(
    canvas: HTMLCanvasElement,
    assets: GameAssets,
    sound: SoundEngine,
    callbacks: EngineCallbacks
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = ctx;
    this.assets = assets;
    this.sound = sound;
    this.callbacks = callbacks;

    this.initScenery();
    this.handleResize();
    this.exposeDebugHandle();
    this.emitHud(true);
  }

  private initScenery(): void {
    this.clouds = [
      { x: 0.16, y: 0.09, scale: 0.9, speed: 0.012 },
      { x: 0.56, y: 0.06, scale: 1.15, speed: 0.008 },
      { x: 0.85, y: 0.13, scale: 0.78, speed: 0.015 },
      { x: 0.36, y: 0.16, scale: 0.65, speed: 0.01 },
    ];

    this.seagulls = [
      { x: 0.25, y: 0.12, speed: 0.045, wingPhase: 0.2, scale: 1.0 },
      { x: 0.62, y: 0.09, speed: 0.036, wingPhase: 1.7, scale: 0.85 },
      { x: 0.78, y: 0.17, speed: 0.052, wingPhase: 3.1, scale: 0.72 },
    ];

    this.buoys = [];
    for (let i = 0; i < 6; i++) {
      this.buoys.push({
        side: i % 2 === 0 ? -1 : 1,
        z: 18 + i * 18,
        bobPhase: i * 1.1,
        color: i % 2 === 0 ? '#ef4444' : '#f97316',
      });
    }
  }

  public setAssets(assets: GameAssets): void {
    this.assets = assets;
    this.exposeDebugHandle();
  }

  public syncProfile(data: {
    highScore: number;
    bestDistance: number;
    coinsBalance: number;
    equipped: EquippedGear;
    upgrades?: UpgradeLevels;
    ownedTracks?: MusicTrackId[];
    musicShuffle?: boolean;
    recordGateDistance?: number;
    recordGateLabel?: string;
    rivalName?: string | null;
    rivalDistance?: number;
    hoverboards?: number;
    equippedHoverboard?: HoverboardId;
    wordHuntState?: WordHuntState;
  }): void {
    this.highScore = Math.max(0, data.highScore);
    this.bestDistance = Math.max(0, data.bestDistance);
    this.walletCoins = Math.max(0, data.coinsBalance);
    this.equippedGear = { ...data.equipped };
    if (data.upgrades) {
      this.upgrades = { ...data.upgrades };
    }
    if (typeof data.hoverboards === 'number') {
      this.hoverboardCount = Math.max(0, data.hoverboards);
    }
    if (data.equippedHoverboard) {
      this.equippedHoverboard = data.equippedHoverboard;
    }
    if (data.wordHuntState) {
      this.wordHuntWord = data.wordHuntState.word;
      if (this.phase === 'start') {
        this.wordHuntSlots = [...data.wordHuntState.collectedSlots];
      }
    }
    if (data.ownedTracks) {
      this.sound.setOwnedTracks(data.ownedTracks);
    }
    if (typeof data.musicShuffle === 'boolean') {
      this.sound.setMusicShuffle(data.musicShuffle);
    }
    if (typeof data.recordGateDistance === 'number') {
      this.recordGateDistance = Math.max(0, data.recordGateDistance);
    }
    if (typeof data.recordGateLabel === 'string') {
      this.recordGateLabel = data.recordGateLabel;
    }
    if (data.rivalName !== undefined) {
      this.rivalName = data.rivalName;
    }
    if (typeof data.rivalDistance === 'number') {
      this.rivalDistance = Math.max(0, data.rivalDistance);
    }
    const track = (this.equippedGear.music as MusicTrackId | undefined) ?? DEFAULT_TRACK_ID;
    this.sound.setActiveTrack(track);
    this.exposeDebugHandle();
    this.emitHud(true);
  }

  public setCameraZoom(mode: CameraZoomMode): void {
    this.cameraZoom = mode;
  }

  public getCameraZoom(): CameraZoomMode {
    return this.cameraZoom;
  }

  private getProjection(cameraLift = 0) {
    return computeProjection(
      this.width,
      this.height,
      this.turboZoom,
      cameraLift,
      this.cameraZoom,
      this.cameraPanX
    );
  }

  public handleResize(): void {
    const container = this.canvas.parentElement ?? this.canvas;
    const rect = container.getBoundingClientRect();
    const docEl = document.documentElement;
    const w = Math.max(
      1,
      Math.round(rect.width),
      container.clientWidth || 0,
      window.innerWidth || 0,
      docEl?.clientWidth || 0
    );
    const h = Math.max(
      1,
      Math.round(rect.height),
      container.clientHeight || 0,
      window.innerHeight || 0,
      docEl?.clientHeight || 0
    );
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.width = w;
    this.height = h;
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  public startLoop(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(0.05, Math.max(0, rawDt));
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public destroy(): void {
    this.sound.stopMusic();
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    delete window.__LIROY_GAME__;
  }

  private needsFirstRunTutorial(): boolean {
    try {
      return localStorage.getItem('liroy_tutorial_done_v1') !== '1';
    } catch {
      return false;
    }
  }

  private markTutorialDone(): void {
    this.tutorialStep = null;
    this.tutorialPrompt = null;
    try {
      localStorage.setItem('liroy_tutorial_done_v1', '1');
    } catch {
      // ignore
    }
  }

  private isMajorBoostActive(): boolean {
    return (
      this.headstartActive ||
      this.player.turboTimer > 0 ||
      this.feverTimer > 0 ||
      this.player.hoverBoardTimer > 0 ||
      this.goldenRushTimer > 0
    );
  }

  private isAnyTimedBuffActive(): boolean {
    return (
      this.isMajorBoostActive() ||
      this.player.magnetTimer > 0 ||
      this.player.giantBananaTimer > 0
    );
  }

  private isAnyProtectionActive(): boolean {
    return this.isMajorBoostActive() || this.player.invulnTimer > 0;
  }

  private isGlobalBoostCooldownActive(): boolean {
    return this.boostCooldownTime > 0 || this.boostCooldownDist > 0;
  }

  private triggerGlobalBoostCooldown(): void {
    this.boostCooldownTime = Math.max(this.boostCooldownTime, GLOBAL_BOOST_COOLDOWN_TIME);
    this.boostCooldownDist = Math.max(this.boostCooldownDist, GLOBAL_BOOST_COOLDOWN_DIST);
  }

  private clearPointBlankHazards(): void {
    const proj = this.getProjection(0);
    for (const o of this.obstacles) {
      if (o.kind !== 'ramp' && !o.smashed && o.z >= -1.2 && o.z <= 11.5) {
        o.smashed = true;
        o.smashTime = 0;
        o.smashVx = (o.lane <= this.player.laneX ? -1 : 1) * 180;
        o.smashVy = -220;
        o.smashRot = 5;
        const pos = project(proj, o.lane, Math.max(0, o.z), 0.35);
        this.spawnBurst(pos.x, pos.y, 6, ['#fde68a', '#d98a3f'], 'rect');
      }
    }
  }

  private addScoreDelta(pts: number): void {
    if (pts <= 0) return;
    const boosted = this.openingX2Timer > 0 ? pts * 2 : pts;
    this.bonusScore += boosted;
    this.scoreDeltaAccum += boosted;
    this.scoreDeltaTimer = DELTA_POPUP_DURATION;
  }

  private addCoinDelta(coins: number): void {
    if (coins <= 0) return;
    this.coinsEarned += coins;
    this.coinDeltaAccum += coins;
    this.coinDeltaTimer = DELTA_POPUP_DURATION;
  }

  private addFishDelta(fish: number): void {
    if (fish <= 0) return;
    this.fishEarned += fish;
    this.fishDeltaAccum += fish;
    this.fishDeltaTimer = DELTA_POPUP_DURATION;
  }

  private showEventBanner(text: string): void {
    this.eventBanner = text;
    this.eventBannerTimer = EVENT_BANNER_DURATION;
  }

  private readLocalQaDistance(): number {
    if (typeof window === 'undefined') return 0;
    const host = window.location.hostname;
    if (host !== '127.0.0.1' && host !== 'localhost') return 0;
    try {
      const raw = new URLSearchParams(window.location.search).get('qaDist');
      const parsed = raw ? Number(raw) : 0;
      return Number.isFinite(parsed) && parsed > 0 ? Math.min(20000, Math.floor(parsed)) : 0;
    } catch {
      return 0;
    }
  }

  public setShowGhost(show: boolean): void {
    this.showGhost = show;
  }

  public startGame(
    startWithFreeShield = false,
    forceTutorial = false,
    options?: {
      mode?: RunMode;
      duelTarget?: DuelTarget | null;
      armedConsumables?: Partial<ArmedConsumables>;
    }
  ): void {
    try {
      this.sound.unlock();
    } catch {
      // Never block starting a run if WebAudio is temporarily unavailable
    }
    this.mode = options?.mode ?? 'normal';
    this.duelTarget = options?.duelTarget ?? null;
    this.spawner.reset(this.mode === 'daily_challenge' ? getTodaySeedKey() : undefined);
    this.player = createInitialPlayer();
    const armed = this.mode === 'daily_challenge' ? undefined : options?.armedConsumables;
    if (startWithFreeShield || armed?.boost_start_shield) {
      this.player.hasShield = true;
    }
    this.obstacles = [];
    this.collectibles = [];
    this.particles = [];
    this.floatingTexts = [];
    this.distance = 0;
    this.nextMilestone = MILESTONE_STEP;
    this.runTime = 0;
    this.bonusScore = 0;
    this.coinsEarned = 0;
    this.fishEarned = 0;
    this.openingX2Timer = armed?.boost_x2_start ? OPENING_X2_DURATION : 0;
    this.openingX2BonusDist = 0;
    this.headstartActive = Boolean(armed?.boost_headstart_250);
    this.isNewHighScore = false;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.maxCombo = 0;
    this.obstaclesSmashed = 0;
    this.obstaclesJumped = 0;
    this.nearMisses = 0;
    this.feverCount = 0;
    this.seagullsSurvived = 0;
    this.revivedUsedInRun = false;
    this.killedBy = undefined;
    this.nextSeagullDist = SEAGULL_EVENT_STEP;
    this.seagullTimer = 0;
    this.seagullPhase = 'idle';
    this.seagullSubTimer = 0;
    this.seagullSwoopsLeft = 0;
    this.seagullRobbedInEvent = false;
    this.currentGhostTrace = [];
    this.nextGhostSampleDist = 20;
    this.ghostOvertakeShown = false;
    this.bestGhostTrace = this.loadBestGhostTrace();
    this.feverProgress = 0;
    this.feverTimer = 0;
    this.boostCooldownTime = 0;
    this.boostCooldownDist = 0;
    this.shieldBreakCooldownTimer = 0;
    this.turboCooldownTimer = 0;
    this.boostExpiring = false;
    this.boostWarningBeepStage = 0;
    this.scoreDeltaAccum = 0;
    this.scoreDeltaTimer = 0;
    this.coinDeltaAccum = 0;
    this.coinDeltaTimer = 0;
    this.fishDeltaAccum = 0;
    this.fishDeltaTimer = 0;
    this.eventBanner = null;
    this.eventBannerTimer = 0;
    this.nearMissThrottleTimer = 0;
    this.reviveUsed = false;
    this.reviveTimer = 0;
    this.recordGateCleared = false;
    this.nextGoldenRushDist = MILESTONE_STEP;
    this.goldenRushTimer = 0;
    this.hitStopTimer = 0;
    this.counts = createInitialCounts();
    this.turboZoom = 0;
    this.cameraPanX = 0;
    this.shakeMagnitude = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.bufferedAction = null;
    this.bufferedActionTimer = 0;

    const qaDist = forceTutorial || this.headstartActive ? 0 : this.readLocalQaDistance();

    if (!this.headstartActive && (forceTutorial || (qaDist === 0 && this.needsFirstRunTutorial()))) {
      this.tutorialStep = 0;
      this.tutorialPrompt = null;
      this.obstacles.push(
        { id: 9001, kind: 'low', variant: 0, lane: 0, z: 26, smashed: false, smashTime: 0, smashVx: 0, smashVy: 0, smashRot: 0, passed: false },
        { id: 9002, kind: 'high', variant: 0, lane: 0, z: 48, smashed: false, smashTime: 0, smashVx: 0, smashVy: 0, smashRot: 0, passed: false },
        { id: 9003, kind: 'full', variant: 0, lane: 0, z: 70, smashed: false, smashTime: 0, smashVx: 0, smashVy: 0, smashRot: 0, passed: false }
      );
    } else {
      this.tutorialStep = null;
      this.tutorialPrompt = null;
      if (qaDist > 0) {
        this.distance = qaDist;
        this.runTime = Math.min(180, qaDist / 26);
        this.nextMilestone = (Math.floor(qaDist / MILESTONE_STEP) + 1) * MILESTONE_STEP;
        this.nextSeagullDist = (Math.floor(qaDist / SEAGULL_EVENT_STEP) + 1) * SEAGULL_EVENT_STEP;
        const nextOdd500 =
          Math.floor((qaDist + MILESTONE_STEP) / (MILESTONE_STEP * 2)) * (MILESTONE_STEP * 2) +
          MILESTONE_STEP;
        this.nextGoldenRushDist = nextOdd500;
        this.spawner.syncDistance(qaDist);
      } else {
        this.spawner.seedOpening(this.collectibles);
      }
    }

    if (this.headstartActive) {
      this.showEventBanner('🚀 זינוק פתיחה 250מ׳!');
    } else if (this.openingX2Timer > 0) {
      this.showEventBanner('⚡ מכפיל פתיחה x2!');
    }

    // Reset Pillar 1 & 2 run state
    this.hoverboardTimer = 0;
    this.hoverboardCooldown = 0;
    this.hoverboardUsesInRun = 0;
    this.skyPierTimer = 0;
    this.nextSkyRampDist = 780 + Math.floor(Math.random() * 140);
    this.skyPierSpawnTimer = 0;
    this.skyPierItemsSpawned = 0;
    this.skyPierFishSpawned = 0;
    this.nextStormWaveDist = 2000;
    this.stormWaveTimer = 0;
    this.stormWavePhase = 'idle';
    this.stormWaveSubTimer = 0;
    this.stormWaveSurgesLeft = 0;
    this.stormWaveHitInEvent = false;
    this.nextWordLetterDist = 190;
    this.wordHuntPopup = null;
    this.wordHuntPopupTimer = 0;
    this.weatherParticles = [];
    this.weatherKind =
      this.equippedWorld === 'tropical' || this.equippedWorld === 'cyber' ? 'leaf' : 'rain';
    this.sound.resetPickupPitch?.();

    this.phase = 'playing';
    this.sound.setTempoScale(1.0);
    this.sound.startMusic();
    this.exposeDebugHandle();
    this.emitHud(true);
  }

  public activateHoverboard(): boolean {
    if (this.phase !== 'playing') return false;
    if (this.mode === 'daily_challenge') return false;
    if (
      this.hoverboardCount <= 0 ||
      this.hoverboardTimer > 0 ||
      this.hoverboardCooldown > 0 ||
      this.hoverboardUsesInRun >= HOVERBOARD_MAX_USES_PER_RUN ||
      this.headstartActive ||
      this.skyPierTimer > 0 ||
      this.feverTimer > 0 ||
      this.tutorialStep !== null
    ) {
      return false;
    }
    this.hoverboardCount--;
    this.hoverboardUsesInRun++;
    this.hoverboardTimer = HOVERBOARD_DURATION;
    this.callbacks.onHoverboardConsumed?.();
    this.sound.playHummus();
    this.showEventBanner('🛹 גלשן מרחף! 15ש׳');
    this.emitHud(true);
    return true;
  }

  private tryConsumeHoverboardBlast(): boolean {
    if (this.hoverboardTimer <= 0) return false;
    this.hoverboardTimer = 0;
    this.hoverboardCooldown = HOVERBOARD_COOLDOWN;
    this.player.invulnTimer = 1.4;
    this.hitStopTimer = 0.042;
    this.shakeMagnitude = Math.max(this.shakeMagnitude, 5);
    const proj = this.getProjection(0);
    for (const o of this.obstacles) {
      if (o.kind !== 'ramp' && o.kind !== 'sky_ramp' && !o.smashed && o.z >= -2 && o.z <= 22) {
        o.smashed = true;
        o.smashTime = 0;
        o.smashVx = (o.lane <= this.player.laneX ? -1 : 1) * 240;
        o.smashVy = -260;
        o.smashRot = 6;
        const pos = project(proj, o.lane, Math.max(0, o.z), 0.35);
        this.spawnBurst(pos.x, pos.y, 7, ['#00D4FF', '#FFB800', '#FFFFFF'], 'star');
      }
    }
    this.sound.playShieldBreak();
    this.triggerHaptic([35, 20, 25]);
    const pPos = project(proj, this.player.laneX, 0, this.player.y + 0.7);
    this.addFloatingText('💥 פיצוץ גלשן!', pPos.x, pPos.y - 24, '#00D4FF', '#0B0F17', 1.05);
    this.emitHud(true);
    return true;
  }

  public launchSkyPierDetour(): void {
    this.skyPierTimer = SKY_PIER_DURATION;
    this.skyPierSpawnTimer = 0.1;
    this.skyPierItemsSpawned = 0;
    this.skyPierFishSpawned = 0;
    this.player.y = 3.2;
    this.player.vy = 0;
    this.player.isJumping = false;
    this.player.isSliding = false;
    this.obstacles = [];
    this.hitStopTimer = 0.04;
    this.shakeMagnitude = Math.max(this.shakeMagnitude, 4.5);
    this.sound.playFever();
    this.showEventBanner('✨ רציף בונוס מוגבה!');
    this.emitHud(true);
  }

  private updateCosmeticWeather(dt: number): void {
    if (this.phase !== 'playing' && this.phase !== 'start') return;
    if (this.weatherParticles.length < 36 && Math.random() < dt * 18) {
      this.weatherParticles.push({
        x: Math.random() * this.width,
        y: -10,
        vx: this.weatherKind === 'rain' ? -45 : -25 + Math.random() * 50,
        vy: this.weatherKind === 'rain' ? 380 + Math.random() * 140 : 65 + Math.random() * 45,
        size: this.weatherKind === 'rain' ? 4 : 3.5,
        kind: this.weatherKind,
      });
    }
    for (let i = this.weatherParticles.length - 1; i >= 0; i--) {
      const p = this.weatherParticles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y > this.height + 20 || p.x < -30 || p.x > this.width + 30) {
        this.weatherParticles.splice(i, 1);
      }
    }
  }

  public goToStart(): void {
    this.phase = 'start';
    this.sound.resetPickupPitch?.();
    this.sound.stopMusic();
    this.obstacles = [];
    this.collectibles = [];
    this.particles = [];
    this.floatingTexts = [];
    this.player = createInitialPlayer();
    this.feverProgress = 0;
    this.feverTimer = 0;
    this.openingX2Timer = 0;
    this.openingX2BonusDist = 0;
    this.headstartActive = false;
    this.hoverboardTimer = 0;
    this.hoverboardCooldown = 0;
    this.skyPierTimer = 0;
    this.stormWavePhase = 'idle';
    this.stormWaveTimer = 0;
    this.wordHuntPopup = null;
    this.wordHuntPopupTimer = 0;
    this.boostCooldownTime = 0;
    this.boostCooldownDist = 0;
    this.boostExpiring = false;
    this.boostWarningBeepStage = 0;
    this.scoreDeltaAccum = 0;
    this.scoreDeltaTimer = 0;
    this.coinDeltaAccum = 0;
    this.coinDeltaTimer = 0;
    this.fishDeltaAccum = 0;
    this.fishDeltaTimer = 0;
    this.eventBanner = null;
    this.eventBannerTimer = 0;
    this.reviveTimer = 0;
    this.goldenRushTimer = 0;
    this.tutorialStep = null;
    this.tutorialPrompt = null;
    this.hitStopTimer = 0;
    this.turboZoom = 0;
    this.shakeMagnitude = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.exposeDebugHandle();
    this.emitHud(true);
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.hitStopTimer = 0;
      this.sound.resetPickupPitch?.();
      this.phase = 'paused';
      this.sound.stopMusic();
      this.emitHud(true);
    } else if (this.phase === 'paused') {
      this.sound.unlock();
      this.lastTimestamp = performance.now();
      this.phase = 'playing';
      this.sound.startMusic();
      this.emitHud(true);
    }
  }

  public pauseIfPlaying(): void {
    if (this.phase === 'playing') {
      this.hitStopTimer = 0;
      this.sound.resetPickupPitch?.();
      this.phase = 'paused';
      this.sound.stopMusic();
      this.emitHud(true);
    }
  }

  public toggleMute(): boolean {
    const muted = this.sound.toggleMute();
    this.emitHud(true);
    return muted;
  }

  public toggleMusicMute(): boolean {
    const musicMuted = this.sound.toggleMusicMute();
    this.emitHud(true);
    return musicMuted;
  }

  public handleAction(action: InputAction): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();

    // Only advance tutorial lesson when its prompt window is actively displayed
    if (this.tutorialStep !== null && this.tutorialPrompt !== null) {
      if (this.tutorialStep === 0 && action === 'jump') {
        this.tutorialStep = 1;
        this.tutorialPrompt = null;
      } else if (this.tutorialStep === 1 && action === 'slide') {
        this.tutorialStep = 2;
        this.tutorialPrompt = null;
      } else if (this.tutorialStep === 2 && (action === 'left' || action === 'right')) {
        this.markTutorialDone();
      }
    }

    const executed = this.tryExecuteAction(action);
    if (!executed) {
      this.bufferedAction = action;
      this.bufferedActionTimer = INPUT_BUFFER_WINDOW;
    }
  }

  private tryExecuteAction(action: InputAction): boolean {
    const p = this.player;
    if (action === 'left') {
      if (p.targetLane > -1) {
        p.targetLane = (p.targetLane - 1) as Lane;
        this.sound.playLaneSwitch();
        return true;
      }
      return true;
    }

    if (action === 'right') {
      if (p.targetLane < 1) {
        p.targetLane = (p.targetLane + 1) as Lane;
        this.sound.playLaneSwitch();
        return true;
      }
      return true;
    }

    if (action === 'jump') {
      const canJump = !p.isJumping || p.coyoteTimer > 0;
      if (canJump) {
        p.isSliding = false;
        p.slideTimer = 0;
        p.slideGraceTimer = 0;
        p.queuedSlideOnLand = false;
        p.isJumping = true;
        p.coyoteTimer = 0;
        p.vy = JUMP_IMPULSE;
        p.squashX = 0.8;
        p.squashY = 1.24;
        p.rodWhip = 0.7;
        this.sound.playJump();
        this.triggerHaptic(10);
        this.spawnDustBurst(0.5);
        return true;
      }
      return false;
    }

    if (action === 'slide') {
      if (p.isJumping) {
        p.vy = Math.min(p.vy, FAST_FALL_VY);
        p.queuedSlideOnLand = true;
        this.sound.playSlide();
        return true;
      }
      p.isSliding = true;
      p.slideTimer = SLIDE_DURATION;
      p.slideGraceTimer = SLIDE_GRACE;
      p.squashX = 1.22;
      p.squashY = 0.7;
      this.sound.playSlide();
      this.spawnDustBurst(0.55);
      return true;
    }

    return false;
  }

  private getUpgradeMultiplier(): number {
    return 1 + Math.min(5, Math.max(0, this.upgrades.upg_multiplier ?? 0)) * 0.08;
  }

  private getCurrentScore(): number {
    return (
      Math.floor((this.distance + this.openingX2BonusDist) * this.getUpgradeMultiplier()) +
      this.bonusScore
    );
  }

  private getEffectiveSpeed(): number {
    if (this.headstartActive) return 44.0;
    const base = computeBaseSpeed(this.distance, this.runTime);
    if (this.player.turboTimer > 0) return Math.min(MAX_BOOST_SPEED, base * 1.26);
    if (this.feverTimer > 0) return Math.min(38.0, base * 1.18);
    return base;
  }

  private update(dt: number): void {
    this.time += dt;
    const isPlaying = this.phase === 'playing';
    const scrollSpeed = isPlaying ? this.getEffectiveSpeed() : this.phase === 'start' ? 8.5 : 0;

    this.updateAmbientScenery(dt, scrollSpeed);

    const targetZoom = isPlaying && this.player.turboTimer > 0 ? 1 : 0;
    this.turboZoom += (targetZoom - this.turboZoom) * Math.min(1, dt * 6.5);

    if (this.shakeMagnitude > 0.2) {
      this.shakeMagnitude = Math.max(0, this.shakeMagnitude - dt * 40);
      this.shakeX = (Math.random() * 2 - 1) * this.shakeMagnitude;
      this.shakeY = (Math.random() * 2 - 1) * this.shakeMagnitude;
    } else {
      this.shakeMagnitude = 0;
      this.shakeX = 0;
      this.shakeY = 0;
    }

    if (this.phase !== 'paused') {
      this.updateParticlesAndTexts(dt);
    }

    if (this.phase === 'start') {
      this.distance += 6.5 * dt;
      updateLeroyAnimation(this.player, dt, 8, true);
      if (this.equippedGear.trail) {
        this.trailParticleAccum += dt;
        if (this.trailParticleAccum >= 0.11) {
          this.trailParticleAccum = 0;
          this.spawnCosmeticTrailParticle(this.equippedGear.trail);
        }
      }
      return;
    }

    if (this.phase === 'paused') {
      return;
    }

    if (this.phase === 'revive') {
      this.reviveTimer = Math.max(0, this.reviveTimer - dt);
      this.emitHud(false);
      if (this.reviveTimer <= 0) {
        this.declineRevive();
      }
      return;
    }

    if (this.phase === 'gameover') {
      if (this.player.crashProgress < 1) {
        this.player.crashProgress = Math.min(1, this.player.crashProgress + dt * 2.8);
      }
      return;
    }

    // === PLAYING UPDATE ===
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      return;
    }

    // HUD ephemeral popup/banner timers
    if (this.scoreDeltaTimer > 0) {
      this.scoreDeltaTimer = Math.max(0, this.scoreDeltaTimer - dt);
      if (this.scoreDeltaTimer === 0) this.scoreDeltaAccum = 0;
    }
    if (this.coinDeltaTimer > 0) {
      this.coinDeltaTimer = Math.max(0, this.coinDeltaTimer - dt);
      if (this.coinDeltaTimer === 0) this.coinDeltaAccum = 0;
    }
    if (this.fishDeltaTimer > 0) {
      this.fishDeltaTimer = Math.max(0, this.fishDeltaTimer - dt);
      if (this.fishDeltaTimer === 0) this.fishDeltaAccum = 0;
    }
    if (this.eventBannerTimer > 0) {
      this.eventBannerTimer = Math.max(0, this.eventBannerTimer - dt);
      if (this.eventBannerTimer === 0) this.eventBanner = null;
    }
    if (this.nearMissThrottleTimer > 0) {
      this.nearMissThrottleTimer = Math.max(0, this.nearMissThrottleTimer - dt);
    }

    // Interactive first-run micro-tutorial (tracks player lane until close, then slows cleanly)
    let simDt = dt;
    if (this.tutorialStep !== null) {
      const targetId = 9001 + this.tutorialStep;
      const tutObs = this.obstacles.find((o) => o.id === targetId);
      if (!tutObs || tutObs.z < -1.5) {
        if (this.tutorialStep >= 2) {
          this.markTutorialDone();
        } else {
          this.tutorialStep += 1;
          this.tutorialPrompt = null;
        }
      } else {
        if (tutObs.z > 14) {
          tutObs.lane = this.player.targetLane;
        }
        const promptRange = this.tutorialStep === 0 ? 8.5 : this.tutorialStep === 1 ? 9.5 : 12.5;
        if (tutObs.z <= promptRange && tutObs.z >= 1.5) {
          simDt = dt * 0.14;
          this.tutorialPrompt =
            this.tutorialStep === 0
              ? '⬆️ החלק למעלה לקפוץ'
              : this.tutorialStep === 1
                ? '⬇️ החלק למטה להתכופף'
                : '⬅️➡️ החלק לצד לעבור נתיב';
        } else {
          this.tutorialPrompt = null;
        }
      }
    }

    this.runTime += simDt;
    const baseSpeed = computeBaseSpeed(this.distance, this.runTime);
    const speed = this.getEffectiveSpeed();
    const deltaDist = speed * simDt;
    this.distance += deltaDist;
    if (this.openingX2Timer > 0) {
      this.openingX2BonusDist += deltaDist;
      this.openingX2Timer = Math.max(0, this.openingX2Timer - simDt);
    }
    if (this.headstartActive) {
      this.jetParticleAccum += simDt;
      if (this.jetParticleAccum >= 0.05) {
        this.jetParticleAccum = 0;
        this.spawnTurboJetParticle();
      }
      const projHead = this.getProjection(0);
      for (const o of this.obstacles) {
        if (o.kind !== 'ramp' && !o.smashed && o.z <= 4.5 && o.z >= -1.5) {
          o.smashed = true;
          o.smashTime = 0;
          o.smashVx = (o.lane <= this.player.laneX ? -1 : 1) * 200;
          o.smashVy = -240;
          o.smashRot = 5;
          const pos = project(projHead, o.lane, Math.max(0, o.z), 0.35);
          this.spawnBurst(pos.x, pos.y, 5, ['#22c55e', '#fde68a'], 'rect');
        }
      }
      if (this.distance >= HEADSTART_TARGET_DIST) {
        this.headstartActive = false;
        this.player.invulnTimer = 1.2;
        this.obstacles = this.obstacles.filter((o) => o.z > 24);
        this.turboCooldownTimer = 15.0;
        this.triggerGlobalBoostCooldown();
        this.showEventBanner('🚀 נחיתה בטוחה!');
      }
    }
    this.updateSeagullEvent(simDt);
    this.updateStormWaveEvent(simDt);
    this.updateCosmeticWeather(dt);
    this.updateGhostTrace();

    if (this.wordHuntPopupTimer > 0) {
      this.wordHuntPopupTimer = Math.max(0, this.wordHuntPopupTimer - dt);
      if (this.wordHuntPopupTimer <= 0) {
        this.wordHuntPopup = null;
      }
    }

    if (this.hoverboardCooldown > 0 && this.hoverboardTimer <= 0) {
      this.hoverboardCooldown = Math.max(0, this.hoverboardCooldown - simDt);
    }
    const prevHoverboard = this.hoverboardTimer;
    if (this.hoverboardTimer > 0) {
      this.hoverboardTimer = Math.max(0, this.hoverboardTimer - simDt);
      if (prevHoverboard > 0 && this.hoverboardTimer <= 0) {
        this.hoverboardCooldown = HOVERBOARD_COOLDOWN;
        this.showEventBanner('🛹 הגלשן נגמר!');
      }
    }

    const prevSkyPier = this.skyPierTimer;
    if (this.skyPierTimer > 0) {
      this.skyPierTimer = Math.max(0, this.skyPierTimer - simDt);
      if (prevSkyPier > 0 && this.skyPierTimer <= 0) {
        this.player.y = 0;
        this.player.vy = 0;
        this.player.isJumping = false;
        this.obstacles = this.obstacles.filter((o) => o.z < -6 || o.z > 34);
        this.player.invulnTimer = Math.max(this.player.invulnTimer, 1.4);
        this.showEventBanner('🛬 נחיתה בטוחה!');
      }
    }

    // Decrement global anti-chaining cooldown ONLY during regular unprotected play
    if (!this.isAnyProtectionActive()) {
      if (this.boostCooldownTime > 0) {
        this.boostCooldownTime = Math.max(0, this.boostCooldownTime - simDt);
      }
      if (this.boostCooldownDist > 0) {
        this.boostCooldownDist = Math.max(0, this.boostCooldownDist - deltaDist);
      }
      if (this.shieldBreakCooldownTimer > 0) {
        this.shieldBreakCooldownTimer = Math.max(0, this.shieldBreakCooldownTimer - simDt);
      }
      if (this.turboCooldownTimer > 0) {
        this.turboCooldownTimer = Math.max(0, this.turboCooldownTimer - simDt);
      }
    }

    // Track previous active boost timers so exact exit frame clears ONLY point-blank hazards & starts cooldown
    const prevTurbo = this.player.turboTimer;
    const prevFever = this.feverTimer;
    const prevHover = this.player.hoverBoardTimer;
    const prevRush = this.goldenRushTimer;

    if (this.player.turboTimer > 0) {
      this.player.turboTimer = Math.max(0, this.player.turboTimer - simDt);
      this.jetParticleAccum += simDt;
      if (this.jetParticleAccum >= 0.055) {
        this.jetParticleAccum = 0;
        this.spawnTurboJetParticle();
      }
    }
    if (this.feverTimer > 0) {
      this.feverTimer = Math.max(0, this.feverTimer - simDt);
      if (this.feverTimer <= 0) {
        this.feverProgress = 0;
      }
    }
    if (this.player.hoverBoardTimer > 0) {
      this.player.hoverBoardTimer = Math.max(0, this.player.hoverBoardTimer - simDt);
      if (Math.random() < simDt * 8) {
        const proj = this.getProjection(0);
        const pPos = project(proj, this.player.laneX, 0, this.player.y + 0.05);
        this.spawnBurst(pPos.x, pPos.y, 1, ['#fef3c7', '#22c55e'], 'circle');
      }
    }
    if (this.goldenRushTimer > 0) {
      this.goldenRushTimer = Math.max(0, this.goldenRushTimer - simDt);
    }
    if (this.player.giantBananaTimer > 0) {
      this.player.giantBananaTimer = Math.max(0, this.player.giantBananaTimer - simDt);
    }
    if (this.player.magnetTimer > 0) {
      this.player.magnetTimer = Math.max(0, this.player.magnetTimer - simDt);
    }
    if (this.player.invulnTimer > 0) {
      this.player.invulnTimer = Math.max(0, this.player.invulnTimer - simDt);
    }
    if (this.player.rimFlashTimer > 0) {
      this.player.rimFlashTimer = Math.max(0, this.player.rimFlashTimer - simDt);
    }

    const exitedTurboOrFever =
      (prevTurbo > 0 && this.player.turboTimer <= 0) ||
      (prevFever > 0 && this.feverTimer <= 0);
    const exitedMajor =
      exitedTurboOrFever ||
      (prevHover > 0 && this.player.hoverBoardTimer <= 0);
    if (exitedTurboOrFever) {
      this.turboCooldownTimer = 15.0;
    }
    if (exitedMajor) {
      this.clearPointBlankHazards();
      this.triggerGlobalBoostCooldown();
    } else if (prevRush > 0 && this.goldenRushTimer <= 0) {
      this.triggerGlobalBoostCooldown();
    }

    // Final 0.8s boost-ending visual + audio warning
    const endingCandidates: number[] = [];
    if (this.player.turboTimer > 0) endingCandidates.push(this.player.turboTimer);
    if (this.feverTimer > 0) endingCandidates.push(this.feverTimer);
    if (this.player.hoverBoardTimer > 0) endingCandidates.push(this.player.hoverBoardTimer);
    const minEndingTimer = endingCandidates.length > 0 ? Math.min(...endingCandidates) : 0;
    this.boostExpiring = minEndingTimer > 0 && minEndingTimer <= BOOST_WARNING_WINDOW;

    if (this.boostExpiring) {
      if (this.boostWarningBeepStage === 0 && minEndingTimer <= 0.8) {
        this.boostWarningBeepStage = 1;
        this.sound.playBoostWarningBeep(false);
      } else if (this.boostWarningBeepStage === 1 && minEndingTimer <= 0.5) {
        this.boostWarningBeepStage = 2;
        this.sound.playBoostWarningBeep(false);
      } else if (this.boostWarningBeepStage === 2 && minEndingTimer <= 0.25) {
        this.boostWarningBeepStage = 3;
        this.sound.playBoostWarningBeep(true);
      }
    } else {
      this.boostWarningBeepStage = 0;
    }

    // Dynamic music tempo scales gently with speed + +7% boost in Fever Mode
    const speedRatio = Math.max(
      0,
      Math.min(1, (baseSpeed - BASE_START_SPEED) / (MAX_RUN_SPEED - BASE_START_SPEED))
    );
    const turboActive = this.player.turboTimer > 0;
    const feverActive = this.feverTimer > 0;
    this.sound.setTempoScale(1 + speedRatio * 0.1 + (feverActive ? 0.07 : turboActive ? 0.08 : 0));

    // 500m / 1500m / 2500m Golden Fish Rush — never overlaps 1,000m Seagull Attack
    if (
      this.distance >= this.nextGoldenRushDist &&
      this.seagullTimer <= 0 &&
      !this.isAnyTimedBuffActive() &&
      !this.isAnyProtectionActive() &&
      !this.isGlobalBoostCooldownActive()
    ) {
      this.nextGoldenRushDist += MILESTONE_STEP * 2;
      this.goldenRushTimer = GOLDEN_RUSH_DURATION;
      this.sound.playFever();
      this.showEventBanner('גשם של דגים מוזהבים!');
    }

    // Record Gate Celebration!
    if (
      this.recordGateDistance >= 40 &&
      !this.recordGateCleared &&
      this.distance >= this.recordGateDistance
    ) {
      this.recordGateCleared = true;
      this.sound.playNewHighScore();
      if (this.seagullTimer <= 0) {
        this.showEventBanner('שברת שיא חדש!');
      }
      const proj = this.getProjection(0);
      const pPos = project(proj, this.player.laneX, 0, this.player.y + 0.9);
      this.spawnBurst(pPos.x, pPos.y, 12, ['#facc15', '#22d3ee', '#22c55e'], 'star');
    }

    // Major 500m Coin Milestones (no noisy 100m/200m spam, never overwrites Seagull alert!)
    if (this.distance >= this.nextMilestone) {
      const m = this.nextMilestone;
      this.nextMilestone += MILESTONE_STEP;
      this.addCoinDelta(15);
      this.sound.playCoin();
      if (this.seagullTimer <= 0) {
        this.showEventBanner(`${m} מ׳! +15 מטבעות`);
      }
    }

    if (this.bufferedAction) {
      this.bufferedActionTimer -= dt;
      if (this.tryExecuteAction(this.bufferedAction) || this.bufferedActionTimer <= 0) {
        this.bufferedAction = null;
      }
    }

    // Pause combo decay & Fever drain while any protection/boost is active
    if (!this.isAnyProtectionActive()) {
      if (this.comboTimer > 0) {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) {
          this.comboCount = 0;
        }
      } else if (this.feverProgress > 0) {
        this.feverProgress = Math.max(0, this.feverProgress - dt * 0.04);
      }
    }

    // Cosmetic Trail Emitter (lightweight)
    if (this.equippedGear.trail) {
      this.trailParticleAccum += dt;
      if (this.trailParticleAccum >= 0.09) {
        this.trailParticleAccum = 0;
        this.spawnCosmeticTrailParticle(this.equippedGear.trail);
      }
    }

    // Smooth lane switching & velocity lean
    const prevX = this.player.laneX;
    const diffX = this.player.targetLane - this.player.laneX;
    const moveStep = Math.sign(diffX) * Math.min(Math.abs(diffX), LANE_SWITCH_SPEED * dt);
    this.player.laneX += moveStep;
    this.player.laneVel = dt > 0 ? (this.player.laneX - prevX) / dt : 0;
    const targetTilt = Math.max(-0.26, Math.min(0.26, this.player.laneVel * 0.026));
    this.player.tilt += (targetTilt - this.player.tilt) * Math.min(1, dt * 15);
    // Damped horizontal chase-camera pan (~22% of Leroy's lane offset)
    const targetPanX = this.player.laneX * 0.22;
    this.cameraPanX += (targetPanX - this.cameraPanX) * (1 - Math.exp(-dt * 8.5));

    // Snappy asymmetric gravity jump physics + coyote time
    if (this.player.isJumping) {
      this.player.coyoteTimer = Math.max(0, this.player.coyoteTimer - dt);
      this.player.y += this.player.vy * dt;
      const g =
        Math.abs(this.player.vy) < GRAVITY_APEX_VY_THRESHOLD
          ? GRAVITY_APEX
          : this.player.vy > 0
            ? GRAVITY_UP
            : GRAVITY_DOWN;
      this.player.vy -= g * dt;

      const floorY = this.skyPierTimer > 0 ? 3.2 : 0;
      if (this.player.y <= floorY) {
        const slammed = this.player.queuedSlideOnLand;
        this.player.y = floorY;
        this.player.vy = 0;
        this.player.isJumping = false;
        this.player.coyoteTimer = COYOTE_TIME;
        this.player.landSquash = slammed ? 1.1 : 0.78;
        this.spawnDustBurst(slammed ? 0.75 : 0.5);
        if (slammed) {
          this.player.queuedSlideOnLand = false;
          this.player.isSliding = true;
          this.player.slideTimer = SLIDE_DURATION;
          this.player.slideGraceTimer = SLIDE_GRACE;
        }
      }
    } else {
      this.player.coyoteTimer = COYOTE_TIME;
    }

    // Slide & forgiveness grace timer
    if (this.player.isSliding) {
      this.player.slideTimer -= dt;
      this.player.slideGraceTimer = SLIDE_GRACE;
      if (Math.random() < dt * 7) {
        this.spawnDustBurst(0.25);
      }
      if (this.player.slideTimer <= 0) {
        this.player.isSliding = false;
      }
    } else if (this.player.slideGraceTimer > 0) {
      this.player.slideGraceTimer = Math.max(0, this.player.slideGraceTimer - dt);
    }

    // Update articulated rig animation state
    updateLeroyAnimation(this.player, dt, speed, false);

    // Progressive fair spawner (respects global anti-chaining cooldown!)
    if (this.tutorialStep === null) {
      if (this.skyPierTimer > 0) {
        this.skyPierSpawnTimer -= simDt;
        if (this.skyPierSpawnTimer <= 0 && this.skyPierItemsSpawned < 24) {
          this.skyPierSpawnTimer = 0.38;
          const lane = ([-1, 0, 1] as Lane[])[this.skyPierItemsSpawned % 3];
          const isFish = this.skyPierItemsSpawned % 6 === 3 && this.skyPierFishSpawned < 4;
          if (isFish) this.skyPierFishSpawned++;
          this.skyPierItemsSpawned++;
          this.collectibles.push({
            id: 86000 + this.skyPierItemsSpawned,
            kind: isFish ? 'fish' : 'coin',
            lane,
            laneX: lane,
            z: 62,
            yWorld: isFish ? 4.45 : 3.45,
            bobPhase: this.skyPierItemsSpawned * 0.6,
            isGolden: isFish && this.skyPierFishSpawned === 2,
            collected: false,
            magnetized: false,
          });
        }
      } else {
        const canSpawnBoost =
          !this.isAnyTimedBuffActive() &&
          !this.isAnyProtectionActive() &&
          !this.isGlobalBoostCooldownActive() &&
          this.turboCooldownTimer <= 0 &&
          this.seagullTimer <= 0 &&
          this.stormWavePhase === 'idle';
        const canSpawnHummus = this.shieldBreakCooldownTimer <= 0;
        const goldenFishBonusChance = Math.min(5, Math.max(0, this.upgrades.upg_lucky_rod ?? 0)) * 0.04;
        this.spawner.update(
          this.distance,
          this.runTime,
          deltaDist,
          baseSpeed,
          this.player.hasShield,
          this.player.turboTimer > 0,
          this.obstacles,
          this.collectibles,
          this.goldenRushTimer > 0,
          canSpawnBoost,
          canSpawnHummus,
          goldenFishBonusChance
        );

        // Sky Pier Golden Ramp (750-950m, never overlaps Seagull, Storm Wave, Headstart, or Fever)
        if (
          this.distance >= this.nextSkyRampDist &&
          this.seagullTimer <= 0 &&
          this.stormWavePhase === 'idle' &&
          !this.headstartActive &&
          this.feverTimer <= 0
        ) {
          this.nextSkyRampDist = this.distance + 840;
          this.obstacles = this.obstacles.filter((o) => !(o.lane === 0 && o.z >= 52));
          this.obstacles.push({
            id: 85000 + Math.floor(this.distance),
            kind: 'sky_ramp',
            variant: 0,
            lane: 0,
            z: 64,
            smashed: false,
            smashTime: 0,
            smashVx: 0,
            smashVy: 0,
            smashRot: 0,
            passed: false,
          });
        }

        // Daily Word Hunt letter tile (every 180-240m in a clear lane, max 1 on screen)
        if (this.distance >= this.nextWordLetterDist) {
          const nextIdx = this.wordHuntSlots.findIndex((v) => !v);
          const alreadyOnScreen = this.collectibles.some((c) => !c.collected && c.kind === 'word_letter');
          if (nextIdx >= 0 && !alreadyOnScreen) {
            const clearLane = ([-1, 0, 1] as Lane[]).find(
              (ln) => !this.obstacles.some((o) => o.lane === ln && o.z >= 52 && o.z <= 74)
            );
            if (clearLane !== undefined) {
              this.nextWordLetterDist = this.distance + 205;
              this.collectibles.push({
                id: 87000 + nextIdx * 100 + Math.floor(this.distance),
                kind: 'word_letter',
                lane: clearLane,
                laneX: clearLane,
                z: 64,
                yWorld: 0.28,
                bobPhase: nextIdx,
                collected: false,
                magnetized: false,
                wordLetter: this.wordHuntWord[nextIdx],
                wordSlotIdx: nextIdx,
              });
            }
          }
        }
      }
    }

    const proj = this.getProjection(0);

    // Collectibles & Coins (Strict 3D Magnet Homing + aerial fish jump clearance!)
    const magnetLvl = Math.min(5, Math.max(0, this.upgrades.upg_magnet ?? 0));
    const passiveLaneTable = [0, 0.65, 0.80, 0.95, 1.05, 1.18];
    const passiveZTable = [0, 9, 11, 13, 15, 17];
    const passiveMaxLane = passiveLaneTable[magnetLvl] ?? 0;
    const passiveMaxZ = passiveZTable[magnetLvl] ?? 0;

    const targetLane = this.player.laneX;
    const targetWorldY = this.player.y + (this.player.isSliding ? 0.30 : 0.72);
    const targetWorldZ = 0;

    for (const c of this.collectibles) {
      if (c.collected) continue;
      c.z -= deltaDist;

      if (!c.magnetized && c.z > 0) {
        const dLane = Math.abs(c.laneX - targetLane);
        const turboEligible =
          this.player.turboTimer > 0 &&
          (c.kind === 'coin' || c.kind === 'banana' || c.kind === 'hummus') &&
          c.z <= 26 &&
          dLane <= 2.2;
        const activeMagnetEligible =
          this.player.magnetTimer > 0 &&
          (c.kind === 'coin' || c.kind === 'banana' || c.kind === 'hummus' || c.kind === 'beans') &&
          c.z <= 26 &&
          dLane <= 2.2;
        const passiveMagnetEligible =
          magnetLvl > 0 &&
          (c.kind === 'coin' || c.kind === 'banana') &&
          c.z <= passiveMaxZ &&
          dLane <= passiveMaxLane;

        if (turboEligible || activeMagnetEligible || passiveMagnetEligible) {
          c.magnetized = true;
          c.magnetTime = 0;
          c.magnetTrail = [];
        }
      }

      if (c.magnetized) {
        c.magnetTime = (c.magnetTime ?? 0) + simDt;
        if (!c.magnetTrail) c.magnetTrail = [];
        c.magnetTrail.unshift({ laneX: c.laneX, z: c.z, yWorld: c.yWorld });
        if (c.magnetTrail.length > 3) c.magnetTrail.length = 3;

        // Snappy exponential ease-in 3D homing toward Leroy's live torso (lane, worldY, z)
        const rate = 11 + Math.min(18, (c.magnetTime ?? 0) * 42);
        const alpha = 1 - Math.exp(-rate * simDt);
        c.laneX += (targetLane - c.laneX) * alpha;
        c.yWorld += (targetWorldY - c.yWorld) * alpha;
        c.z += (targetWorldZ - c.z) * alpha;

        const dist3D = Math.hypot(
          c.laneX - targetLane,
          c.yWorld - targetWorldY,
          c.z - targetWorldZ
        );
        if (dist3D <= 0.45 || (c.magnetTime ?? 0) >= 0.42) {
          this.collectItem(c, proj);
          continue;
        }
      } else if (c.z <= 2.3 && c.z >= -1.55) {
        const laneHit = Math.abs(c.laneX - this.player.laneX) < 0.6;
        let verticalHit = false;
        const playerHeadY =
          this.player.y + (this.player.isSliding ? PLAYER_SLIDE_HEIGHT : PLAYER_STAND_HEIGHT);
        if (c.yWorld < 0.45) {
          // Ground collectibles: running or sliding grabs cleanly; high jump clears over them
          verticalHit = this.player.y <= 0.85;
        } else if (c.yWorld >= 1.1) {
          // Aerial fish (1.15-1.55) & sky ribbons: MUST jump! Running at y=0 never collects.
          verticalHit =
            this.player.y >= AERIAL_COLLECT_MIN_PLAYER_Y &&
            this.player.y <= c.yWorld + 0.65 &&
            playerHeadY >= c.yWorld - 0.15;
        } else {
          // Mid-air parabolic arc items (0.45..1.10)
          verticalHit = this.player.y <= c.yWorld + 0.55 && playerHeadY >= c.yWorld - 0.18;
        }

        if (laneHit && verticalHit) {
          this.collectItem(c, proj);
        }
      }
    }
    this.collectibles = this.collectibles.filter((c) => !c.collected && c.z > -7);

    // Unified 3D world-space obstacle hitboxes + Boost Ramps + throttled Near-Miss bonus
    for (const o of this.obstacles) {
      const prevZ = o.z;
      o.z -= deltaDist;
      if (o.smashed) {
        o.smashTime += simDt;
        continue;
      }

      if (o.kind === 'sky_ramp') {
        if (!o.passed && o.z <= 1.2 && o.z >= -0.8 && Math.abs(o.lane - this.player.laneX) < 0.55 && this.player.y < 0.65) {
          o.passed = true;
          this.launchSkyPierDetour();
        }
        continue;
      }

      if (o.kind === 'ramp') {
        if (!o.passed && o.z <= 1.2 && o.z >= -0.8 && Math.abs(o.lane - this.player.laneX) < 0.52 && this.player.y < 0.45) {
          o.passed = true;
          this.player.isSliding = false;
          this.player.slideTimer = 0;
          this.player.slideGraceTimer = 0;
          this.player.queuedSlideOnLand = false;
          this.player.isJumping = true;
          this.player.vy = RAMP_JUMP_IMPULSE;
          this.player.squashX = 0.78;
          this.player.squashY = 1.26;
          this.sound.playJump();
          this.triggerHaptic(14);
          const pPos = project(proj, this.player.laneX, 0, 0.8);
          this.addFloatingText('🚀 מקפצה!', pPos.x, pPos.y - 20, '#67e8f9', '#0c4a6e', 1.0);
          this.spawnDustBurst(0.6);
        }
        continue;
      }

      if (prevZ >= -0.9 && o.z < -0.9) {
        if (o.kind === 'low' && this.player.y > 0.35) {
          this.obstaclesJumped++;
        }
        const laneDist = Math.abs(o.lane - this.player.laneX);
        const reflexLvl = Math.min(5, Math.max(0, this.upgrades.upg_reflex ?? 0));
        const nearMissOuter = 1.12 * (1 + reflexLvl * 0.05);
        const nearMiss =
          !o.passed &&
          ((laneDist > 0.47 && laneDist < nearMissOuter) ||
            (o.kind === 'low' && this.player.y >= 0.72 && this.player.y < 1.08) ||
            (o.kind === 'high' && this.player.isSliding));
        if (nearMiss && this.tutorialStep === null) {
          o.passed = true;
          this.nearMisses++;
          const nearMissPts = Math.round(25 * (1 + reflexLvl * 0.2));
          this.addScoreDelta(nearMissPts);
          if (!this.isAnyProtectionActive() && !this.isGlobalBoostCooldownActive()) {
            const feverChargeMult = 1 + ([0, 0.1, 0.16, 0.22, 0.28, 0.35][reflexLvl] ?? 0);
            this.feverProgress = Math.min(0.95, this.feverProgress + 0.035 * feverChargeMult);
          }
          this.player.rimFlashTimer = 0.24;
          if (this.nearMissThrottleTimer <= 0) {
            this.nearMissThrottleTimer = 0.9;
            this.sound.playCoin();
            const pPos = project(proj, this.player.laneX, 0, this.player.y + 0.85);
            this.addFloatingText('⚡ קרוב!', pPos.x, pPos.y - 16, '#67e8f9', '#082f49', 0.95);
          }
        }
      }

      if (o.z <= 1.15 && o.z >= -0.95 && Math.abs(o.lane - this.player.laneX) < 0.47) {
        if (this.player.invulnTimer > 0) {
          continue;
        }
        const isSlidingOrGrace = this.player.isSliding || this.player.slideGraceTimer > 0;
        const cleared = doesPlayerClearObstacleVertically(
          o.kind,
          this.player.y,
          isSlidingOrGrace,
          this.player.hoverBoardTimer > 0
        );
        if (!cleared) {
          this.handleObstacleImpact(o, proj);
          if (this.phase !== 'playing') {
            break;
          }
        }
      }
    }
    this.obstacles = this.obstacles.filter((o) => o.z > -7.5 && (!o.smashed || o.smashTime <= 0.7));

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.06) {
      this.hudEmitAccum = 0;
      this.emitHud(false);
    }
  }

  private updateAmbientScenery(dt: number, scrollSpeed: number): void {
    for (const cl of this.clouds) {
      cl.x -= cl.speed * dt;
      if (cl.x < -0.18) cl.x = 1.18;
    }

    for (const g of this.seagulls) {
      g.x += g.speed * dt;
      g.y += Math.sin(this.time * 1.6 + g.wingPhase) * 0.004 * dt;
      if (g.x > 1.14) {
        g.x = -0.14;
        g.y = 0.06 + Math.random() * 0.14;
      }
    }

    for (const buoy of this.buoys) {
      buoy.z -= scrollSpeed * dt;
      if (buoy.z < -5) {
        buoy.z += 108;
      }
    }
  }

  private collectItem(c: CollectibleEntity, proj: ReturnType<typeof computeProjection>): void {
    c.collected = true;
    const protectedState = this.isAnyProtectionActive();
    const cooldownActive = this.isGlobalBoostCooldownActive();
    const anyBuffActive = this.isAnyTimedBuffActive();

    // Pause combo & Fever charge during any protection/boost so boosts NEVER auto-chain!
    if (!protectedState) {
      this.comboCount++;
      this.comboTimer = COMBO_WINDOW;
      if (this.comboCount > this.maxCombo) {
        this.maxCombo = this.comboCount;
      }
    }

    const feverMult = this.feverTimer > 0 ? 3 : 1;
    const mult = computeMultiplier(this.comboCount) * feverMult;
    const pos = project(proj, c.laneX, Math.max(0, c.z), c.yWorld + 0.3);

    if (!protectedState) {
      const feverGain =
        c.kind === 'fish'
          ? 0.055
          : c.kind === 'beans' || c.kind === 'hummus'
            ? 0.045
            : c.kind === 'eggplant'
              ? 0.04
              : 0.022;
      const maxCharge = cooldownActive ? 0.95 : 1.0;
      this.feverProgress = Math.min(maxCharge, this.feverProgress + feverGain);
      if (this.feverProgress >= 1 && !cooldownActive && !anyBuffActive) {
        this.activateFever(pos.x, pos.y);
      }
    }

    if (c.kind === 'coin') {
      const coinMult = this.player.giantBananaTimer > 0 ? 2 : 1;
      this.addCoinDelta(coinMult);
      this.addScoreDelta(15 * mult);
      this.sound.playCoin();
      this.spawnBurst(pos.x, pos.y, 4, ['#fef08a', '#facc15'], 'star');
      this.emitHud(true);
      return;
    }

    if (c.kind === 'hover_hummus') {
      if (anyBuffActive || protectedState || cooldownActive) {
        this.addScoreDelta(60 * mult);
        this.addCoinDelta(2);
        this.sound.playHummus();
        this.addFloatingText('חומוס זהב +2🪙', pos.x, pos.y - 16, '#fef08a', '#78350f', 0.98);
      } else {
        this.player.hoverBoardTimer = HOVER_DURATION;
        this.addScoreDelta(35 * mult);
        this.sound.playHummus();
        this.spawnBurst(pos.x, pos.y, 7, ['#22c55e', '#fef3c7'], 'circle');
        this.showEventBanner('🥣 צלחת חומוס מרחפת!');
      }
      this.emitHud(true);
      return;
    }

    if (c.kind === 'giant_banana') {
      if (anyBuffActive || protectedState || cooldownActive) {
        this.addScoreDelta(80 * mult);
        this.addCoinDelta(2);
        this.sound.playCoin();
      } else {
        this.player.giantBananaTimer = GIANT_BANANA_DURATION;
        this.addScoreDelta(60 * mult);
        this.sound.playFever();
        this.spawnBurst(pos.x, pos.y, 9, ['#facc15', '#fef08a'], 'star');
        this.showEventBanner('🍌 בננה בביס אחד! x2');
      }
      this.emitHud(true);
      return;
    }

    if (c.kind === 'super_magnet') {
      if (anyBuffActive || protectedState || cooldownActive) {
        this.addScoreDelta(50 * mult);
        this.addCoinDelta(2);
        this.sound.playCoin();
      } else {
        const turboLvl = Math.min(5, Math.max(0, this.upgrades.upg_turbo ?? 0));
        this.player.magnetTimer = MAGNET_DURATION + turboLvl * 0.8;
        this.addScoreDelta(35 * mult);
        this.sound.playCoin();
        this.spawnBurst(pos.x, pos.y, 7, ['#22d3ee', '#e0f2fe'], 'star');
        this.showEventBanner('🧲 מגנט דגים ומטבעות!');
      }
      this.emitHud(true);
      return;
    }

    if (c.kind === 'word_letter') {
      const slotIdx = typeof c.wordSlotIdx === 'number' ? c.wordSlotIdx : 0;
      if (slotIdx >= 0 && slotIdx < this.wordHuntSlots.length) {
        this.wordHuntSlots[slotIdx] = true;
      }
      this.wordHuntPopup = {
        word: this.wordHuntWord,
        collectedSlots: [...this.wordHuntSlots],
        justCollectedIndex: slotIdx,
      };
      this.wordHuntPopupTimer = 2.4;
      this.addScoreDelta(45 * mult);
      this.sound.playCoin();
      this.spawnBurst(pos.x, pos.y, 8, ['#00D4FF', '#FFB800', '#FFFFFF'], 'star');
      this.callbacks.onWordHuntLetterCollected?.(slotIdx);
      this.emitHud(true);
      return;
    }

    this.counts[c.kind]++;

    switch (c.kind) {
      case 'banana': {
        this.addScoreDelta(10 * mult);
        this.sound.playBanana(this.comboCount);
        this.spawnBurst(pos.x, pos.y, 3, ['#facc15', '#fef08a'], 'circle');
        break;
      }
      case 'eggplant': {
        this.addScoreDelta(25 * mult);
        this.sound.playEggplant();
        this.spawnBurst(pos.x, pos.y, 6, ['#a855f7', '#e9d5ff'], 'circle');
        break;
      }
      case 'fish': {
        const luckyLvl = Math.min(5, Math.max(0, this.upgrades.upg_lucky_rod ?? 0));
        const fishScoreMult = 1 + luckyLvl * 0.15;
        const pts = Math.round((c.isGolden ? 100 : 50) * mult * fishScoreMult);
        this.addScoreDelta(pts);
        const goldenBonusCoins = c.isGolden ? (luckyLvl >= 5 ? 2 : luckyLvl >= 3 ? 1 : 0) : 0;
        this.addCoinDelta((c.isGolden ? 2 : 1) + goldenBonusCoins);
        this.addFishDelta(c.isGolden ? 2 : 1);
        this.player.rodWhip = 1.0;
        this.sound.playFish();
        this.spawnBurst(
          pos.x,
          pos.y,
          c.isGolden ? 9 : 7,
          c.isGolden ? ['#facc15', '#fef08a', '#ffffff'] : ['#38bdf8', '#bae6fd', '#facc15'],
          'drop'
        );
        this.spawnCelebrationEffect(pos.x, pos.y);
        this.addFloatingText(
          c.isGolden ? '🐟 דג זהב!' : '🐟 תפסת דג!',
          pos.x,
          pos.y - 18,
          c.isGolden ? '#fef08a' : '#7dd3fc',
          c.isGolden ? '#78350f' : '#0c4a6e',
          1.0
        );
        break;
      }
      case 'hummus': {
        const pts = 40 * mult;
        this.addScoreDelta(pts);
        const alreadyHad = this.player.hasShield;
        if (!alreadyHad) {
          this.player.hasShield = true;
        }
        this.sound.playHummus();
        this.spawnBurst(pos.x, pos.y, 7, ['#fde68a', '#f59e0b'], 'circle');
        this.addFloatingText(
          alreadyHad ? '🥣 חומוס בונוס!' : '🛡️ מגן ניגוב!',
          pos.x,
          pos.y - 18,
          '#fef08a',
          '#78350f',
          1.02
        );
        break;
      }
      case 'beans': {
        this.addScoreDelta(30 * mult);
        this.sound.playBeans(Boolean(c.isGolden));
        this.spawnBurst(
          pos.x,
          pos.y,
          c.isGolden ? 8 : 5,
          c.isGolden ? ['#fef08a', '#facc15'] : ['#fb923c', '#fef08a'],
          'bubble'
        );
        if (anyBuffActive || protectedState || cooldownActive) {
          this.addScoreDelta(45 * mult);
          if (!protectedState && cooldownActive && this.player.turboCharge < 2) {
            this.player.turboCharge++;
          }
          this.addFloatingText('🥫 בונוס שעועית!', pos.x, pos.y - 18, '#fed7aa', '#7c2d12', 0.96);
        } else {
          this.player.turboCharge = c.isGolden ? 3 : Math.min(3, this.player.turboCharge + 1);
          if (this.player.turboCharge >= 3) {
            this.activateTurbo();
          } else {
            this.addFloatingText(
              `🥫 ${this.player.turboCharge}/3`,
              pos.x,
              pos.y - 16,
              '#fed7aa',
              '#7c2d12',
              0.98
            );
          }
        }
        break;
      }
    }

    this.emitHud(true);
  }

  private triggerHaptic(pattern: number | number[]): void {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {
      // ignore on unsupported devices
    }
  }

  private activateFever(fxX: number, fxY: number): void {
    // Mutual exclusion: clear other buff timers so boosts never stack!
    this.player.turboTimer = 0;
    this.player.hoverBoardTimer = 0;
    this.player.giantBananaTimer = 0;
    this.player.magnetTimer = 0;
    this.goldenRushTimer = 0;

    const turboLvl = Math.min(5, Math.max(0, this.upgrades.upg_turbo ?? 0));
    this.feverDuration = FEVER_BASE_DURATION + turboLvl * 0.35;
    this.feverTimer = this.feverDuration;
    this.feverCount++;
    this.feverProgress = 1;
    this.boostWarningBeepStage = 0;
    this.shakeMagnitude = Math.max(this.shakeMagnitude, 7);
    this.sound.playFever();
    this.triggerHaptic([14, 22, 18]);
    this.showEventBanner('🔥 טירוף חומוס! x3');
    this.spawnBurst(fxX, fxY, 10, ['#facc15', '#22d3ee', '#ffffff'], 'star');
    this.spawnCelebrationEffect(fxX, fxY);
  }

  private activateTurbo(): void {
    // Mutual exclusion: clear other buff timers so boosts never stack!
    this.feverTimer = 0;
    this.feverProgress = 0;
    this.player.hoverBoardTimer = 0;
    this.player.giantBananaTimer = 0;
    this.player.magnetTimer = 0;
    this.goldenRushTimer = 0;

    const turboLvl = Math.min(5, Math.max(0, this.upgrades.upg_turbo ?? 0));
    const turboDur = TURBO_BASE_DURATION + turboLvl * 0.5;
    this.player.turboCharge = 0;
    this.player.turboTimer = turboDur;
    this.player.turboDuration = turboDur;
    this.boostWarningBeepStage = 0;
    this.shakeMagnitude = Math.max(this.shakeMagnitude, 8);
    this.sound.playTurboStart();
    this.triggerHaptic([16, 20, 22]);
    this.showEventBanner('💨 טורבו שעועית!');
    const proj = this.getProjection(0);
    const pPos = project(proj, this.player.laneX, 0, this.player.y + 0.65);
    this.spawnBurst(pPos.x, pPos.y, 10, ['#22d3ee', '#fef08a', '#86efac'], 'bubble');
    this.spawnCelebrationEffect(pPos.x, pPos.y);
  }

  private handleObstacleImpact(o: ObstacleEntity, proj: ReturnType<typeof computeProjection>): void {
    const pos = project(proj, o.lane, Math.max(0, o.z), 0.35);

    if (this.player.turboTimer > 0 || this.feverTimer > 0) {
      o.smashed = true;
      o.smashTime = 0;
      o.smashVx = (Math.random() < 0.5 ? -1 : 1) * (200 + Math.random() * 120);
      o.smashVy = -260 - Math.random() * 90;
      o.smashRot = (Math.random() < 0.5 ? -1 : 1) * 6.5;
      this.obstaclesSmashed++;
      this.addScoreDelta(Math.round(20 * computeMultiplier(this.comboCount) * this.getUpgradeMultiplier()));
      this.shakeMagnitude = Math.max(this.shakeMagnitude, 5);
      this.sound.playTurboSmash();
      this.triggerHaptic(14);
      this.spawnBurst(pos.x, pos.y, 7, ['#d98a3f', '#fef08a', '#22d3ee'], 'rect');
      return;
    }

    if (this.tryConsumeHoverboardBlast()) {
      return;
    }

    if (this.player.hasShield) {
      const shieldLvl = Math.min(5, Math.max(0, this.upgrades.upg_shield ?? 0));
      o.smashed = true;
      o.smashTime = 0;
      o.smashVx = (o.lane <= this.player.laneX ? -1 : 1) * 230;
      o.smashVy = -280;
      o.smashRot = 5.5;
      this.obstaclesSmashed++;
      const shatterBonus = [0, 30, 60, 95, 135, 180][shieldLvl] ?? 0;
      this.addScoreDelta(shatterBonus);
      this.comboCount = 0;
      this.comboTimer = 0;
      this.feverProgress = Math.max(0, this.feverProgress - 0.35);
      this.player.hasShield = false;
      this.player.invulnTimer = 1.0 + shieldLvl * 0.2;
      this.shieldBreakCooldownTimer = 18.0;
      this.player.hitTimer = 0.25;
      this.hitStopTimer = 0.04;
      this.shakeMagnitude = Math.max(this.shakeMagnitude, 4.5);
      this.sound.playShieldBreak();
      this.triggerHaptic([30, 25, 20]);
      this.spawnBurst(pos.x, pos.y, 9, ['#fde68a', '#f59e0b', '#d98a3f'], 'rect');
      this.addFloatingText('ניגבת את המכשול!', pos.x, pos.y - 24, '#fef08a', '#78350f', 1.05);
      this.emitHud(true);
      return;
    }

    this.triggerHaptic([50, 30, 60]);
    this.hitStopTimer = 0.035;
    this.killedBy = o.kind === 'ramp' || o.kind === 'sky_ramp' ? 'low' : o.kind;
    if (!this.reviveUsed) {
      this.phase = 'revive';
      this.reviveTimer = 4.0;
      this.lastHitFxX = pos.x;
      this.lastHitFxY = pos.y;
      this.shakeMagnitude = 12;
      this.player.hitTimer = 0.35;
      this.sound.playCrash();
      this.emitHud(true);
      return;
    }

    this.triggerGameOver(pos.x, pos.y);
  }

  public revivePlayer(): void {
    if (this.phase !== 'revive' || this.reviveUsed) return;
    this.reviveUsed = true;
    this.revivedUsedInRun = true;
    this.killedBy = undefined;
    this.reviveTimer = 0;
    this.obstacles = this.obstacles.filter((o) => o.z > 28);
    this.player.invulnTimer = 1.8;
    this.player.hitTimer = 0;
    this.player.crashProgress = 0;
    this.phase = 'paused';
    this.sound.playHummus();
    this.emitHud(true);
  }

  public declineRevive(): void {
    if (this.phase !== 'revive') return;
    this.reviveUsed = true;
    this.reviveTimer = 0;
    this.triggerGameOver(this.lastHitFxX, this.lastHitFxY);
  }

  private triggerGameOver(fxX: number, fxY: number): void {
    this.hitStopTimer = 0;
    this.phase = 'gameover';
    this.sound.resetPickupPitch?.();
    this.sound.stopMusic();
    this.shakeMagnitude = 14;
    this.player.hitTimer = 0.4;
    this.player.crashProgress = 0.01;
    this.spawnBurst(fxX, fxY, 10, ['#ef4444', '#f97316', '#fde047'], 'rect');
    this.showEventBanner('אופס! נתקעת!');

    const finalScore = this.getCurrentScore();
    const finalDist = Math.floor(this.distance);
    if (finalDist >= this.bestDistance && this.currentGhostTrace.length >= 2) {
      this.saveBestGhostTrace(this.currentGhostTrace);
    }
    if (finalScore > this.highScore) {
      this.highScore = finalScore;
      this.isNewHighScore = true;
      this.sound.playCrash();
      setTimeout(() => {
        if (this.phase === 'gameover') {
          this.sound.playNewHighScore();
        }
      }, 420);
    } else {
      this.sound.playCrash();
    }
    if (finalDist > this.bestDistance) {
      this.bestDistance = finalDist;
    }

    const stats = this.buildStats();
    this.callbacks.onRunComplete?.(stats);
    this.exposeDebugHandle();
    this.emitHud(true);
  }

  private spawnDustBurst(intensity: number): void {
    const proj = this.getProjection(0);
    const p = project(proj, this.player.laneX, 0, 0);
    const count = Math.max(2, Math.round(4 * intensity));
    for (let i = 0; i < count; i++) {
      this.pushParticle({
        x: p.x + (Math.random() - 0.5) * 30,
        y: p.y + (Math.random() - 0.5) * 6,
        vx: (Math.random() - 0.5) * 110 * intensity,
        vy: -20 - Math.random() * 65 * intensity,
        size: 3.5 + Math.random() * 4 * intensity,
        color: i % 2 === 0 ? 'rgba(254, 243, 199, 0.78)' : 'rgba(214, 180, 124, 0.72)',
        life: 0.28 + Math.random() * 0.16,
        maxLife: 0.44,
        gravity: 140,
        shape: 'circle',
        rotation: 0,
        vRot: 0,
      });
    }
  }

  private spawnCosmeticTrailParticle(trailId: string): void {
    const proj = this.getProjection(0);
    const p = project(proj, this.player.laneX, 0, this.player.y + 0.08);
    let palette = ['#facc15', '#fef3c7'];
    let shape: Particle['shape'] = 'circle';

    if (trailId === 'trail_banana') {
      palette = ['#fef08a', '#facc15'];
      shape = 'star';
    } else if (trailId === 'trail_cyber') {
      palette = ['#22d3ee', '#38bdf8'];
      shape = 'rect';
    } else if (trailId === 'trail_eggplant') {
      palette = ['#a855f7', '#ec4899'];
      shape = 'drop';
    } else if (trailId === 'trail_golden_fish_bubbles') {
      palette = ['#bae6fd', '#38bdf8', '#fef08a', '#FFB800'];
      shape = Math.random() < 0.72 ? 'bubble' : 'star';
    }

    this.pushParticle({
      x: p.x + (Math.random() - 0.5) * 24,
      y: p.y + Math.random() * 6,
      vx: (Math.random() - 0.5) * 50,
      vy: 45 + Math.random() * 60,
      size: 3.5 + Math.random() * 3.5,
      color: palette[Math.floor(Math.random() * palette.length)],
      life: 0.34 + Math.random() * 0.16,
      maxLife: 0.5,
      gravity: trailId === 'trail_eggplant' || trailId === 'trail_golden_fish_bubbles' ? -70 : 35,
      shape,
      rotation: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 5,
    });
  }

  private spawnCelebrationEffect(x: number, y: number): void {
    const fx = this.equippedGear.effect;
    if (!fx) return;
    this.player.celebrateTimer = 0.35;
    if (fx === 'fx_confetti') {
      this.spawnBurst(x, y - 18, 9, ['#ec4899', '#facc15', '#38bdf8', '#22c55e'], 'rect');
    } else if (fx === 'fx_fireworks') {
      this.spawnBurst(x, y - 24, 10, ['#fef08a', '#818cf8', '#22d3ee'], 'star');
    } else if (fx === 'fx_hummus_party') {
      this.spawnBurst(x, y - 16, 9, ['#facc15', '#fde68a', '#d97706'], 'circle');
    } else if (fx === 'fx_golden_fish_shower') {
      this.spawnBurst(x, y - 22, 12, ['#FFB800', '#fef08a', '#38bdf8'], 'drop');
      this.spawnBurst(x, y - 26, 6, ['#fef08a', '#FFB800'], 'star');
    }
  }

  private spawnTurboJetParticle(): void {
    const proj = this.getProjection(0);
    const p = project(proj, this.player.laneX, 0, this.player.y + 0.14);
    const colors = ['#86efac', '#fef08a', '#38bdf8'];
    this.pushParticle({
      x: p.x + (Math.random() - 0.5) * 26,
      y: p.y + Math.random() * 10,
      vx: (Math.random() - 0.5) * 65,
      vy: 110 + Math.random() * 90,
      size: 4 + Math.random() * 4.5,
      color: colors[Math.floor(Math.random() * colors.length)],
      life: 0.32 + Math.random() * 0.18,
      maxLife: 0.5,
      gravity: -65,
      shape: 'bubble',
      rotation: 0,
      vRot: 0,
    });
  }

  private pushParticle(p: Particle): void {
    if (this.particles.length >= MAX_PARTICLES) {
      this.particles.shift();
    }
    this.particles.push(p);
  }

  private spawnBurst(
    x: number,
    y: number,
    count: number,
    palette: string[],
    shape: Particle['shape']
  ): void {
    const vScale = this.getProjection(0).viewportScale;
    const capped = Math.max(1, Math.min(12, count));
    for (let i = 0; i < capped; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = (65 + Math.random() * 155) * vScale;
      const life = 0.32 + Math.random() * 0.24;
      const baseSize =
        shape === 'rect'
          ? 4.5 + Math.random() * 4
          : shape === 'star'
            ? 3.5 + Math.random() * 3
            : 3 + Math.random() * 3.5;
      this.pushParticle({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 60 * vScale,
        size: baseSize * vScale,
        color: palette[i % palette.length],
        stroke: shape === 'rect' ? '#0f2942' : undefined,
        life,
        maxLife: life,
        gravity: (shape === 'bubble' ? 75 : 420) * vScale,
        shape,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 8,
      });
    }
  }

  private addFloatingText(
    text: string,
    x: number,
    y: number,
    color: string,
    stroke: string,
    scale: number
  ): void {
    const proj = this.getProjection(0);
    const minY = proj.isLandscape ? 48 : 108;
    const clampedX = Math.max(72, Math.min(this.width - 72, x));
    const clampedY = Math.max(minY, Math.min(this.height * 0.58, y));
    if (this.floatingTexts.length >= MAX_FLOATING_TEXTS) {
      this.floatingTexts.shift();
    }
    for (const existing of this.floatingTexts) {
      if (Math.abs(existing.x - clampedX) < 120 && Math.abs(existing.y - clampedY) < 30) {
        existing.y = Math.max(minY - 12, existing.y - 26);
      }
    }
    this.floatingTexts.push({
      text,
      x: clampedX,
      y: clampedY,
      vy: -52 * proj.viewportScale,
      color,
      stroke,
      scale: Math.min(1.06, scale * Math.max(0.84, Math.min(1.1, proj.viewportScale))),
      life: FLOATING_TEXT_LIFE,
      maxLife: FLOATING_TEXT_LIFE,
    });
  }

  private updateParticlesAndTexts(dt: number): void {
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      p.rotation += p.vRot * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    for (const ft of this.floatingTexts) {
      ft.life -= dt;
      ft.y += ft.vy * dt;
      ft.vy *= Math.pow(0.25, dt);
    }
    this.floatingTexts = this.floatingTexts.filter((ft) => ft.life > 0);
  }

  private loadBestGhostTrace(): GhostSample[] {
    try {
      const raw = localStorage.getItem(GHOST_TRACE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as GhostSample[]) : [];
    } catch {
      return [];
    }
  }

  private saveBestGhostTrace(trace: GhostSample[]): void {
    try {
      localStorage.setItem(GHOST_TRACE_KEY, JSON.stringify(trace.slice(0, 250)));
    } catch {
      // ignore
    }
  }

  private updateGhostTrace(): void {
    if (this.distance >= this.nextGhostSampleDist && this.currentGhostTrace.length < 250) {
      this.nextGhostSampleDist += 20;
      this.currentGhostTrace.push({
        d: Math.round(this.distance),
        l: Number(this.player.laneX.toFixed(2)),
        y: Number(this.player.y.toFixed(2)),
        s: this.player.isSliding,
      });
    }

    if (!this.showGhost || this.ghostOvertakeShown || this.distance < 60) return;
    const ghostDist = this.getGhostCurrentDistance();
    if (ghostDist > 40 && this.distance > ghostDist + 2) {
      this.ghostOvertakeShown = true;
      const proj = this.getProjection(0);
      const pPos = project(proj, this.player.laneX, 0, this.player.y + 1.0);
      this.addFloatingText('👻 עקפת את הרוח!', pPos.x, pPos.y - 18, '#67e8f9', '#0B0F17', 1.0);
    }
  }

  private getGhostCurrentDistance(): number {
    if (this.duelTarget) {
      return Math.min(this.duelTarget.targetDistance, this.runTime * 22.5);
    }
    if (this.bestGhostTrace.length >= 2) {
      const maxTraceD = this.bestGhostTrace[this.bestGhostTrace.length - 1].d;
      return Math.min(maxTraceD, this.runTime * 23.0);
    }
    return 0;
  }

  private getGhostRenderState(): {
    laneX: number;
    z: number;
    y: number;
    isSliding: boolean;
    label: string;
  } | null {
    if (!this.showGhost || this.phase !== 'playing') return null;
    const ghostDist = this.getGhostCurrentDistance();
    if (ghostDist <= 10) return null;
    const z = ghostDist - this.distance;
    if (z < -4 || z > 105) return null;

    let laneX = 0;
    let y = 0;
    let isSliding = false;
    if (this.bestGhostTrace.length >= 2 && !this.duelTarget) {
      let prev = this.bestGhostTrace[0];
      let next = this.bestGhostTrace[this.bestGhostTrace.length - 1];
      for (let i = 0; i < this.bestGhostTrace.length - 1; i++) {
        if (this.bestGhostTrace[i].d <= ghostDist && this.bestGhostTrace[i + 1].d >= ghostDist) {
          prev = this.bestGhostTrace[i];
          next = this.bestGhostTrace[i + 1];
          break;
        }
      }
      const span = Math.max(1, next.d - prev.d);
      const t = Math.max(0, Math.min(1, (ghostDist - prev.d) / span));
      laneX = prev.l + (next.l - prev.l) * t;
      y = prev.y + (next.y - prev.y) * t;
      isSliding = t < 0.5 ? prev.s : next.s;
    } else if (this.duelTarget) {
      laneX = Math.sin(this.time * 1.4) * 0.85;
    }

    return {
      laneX,
      z,
      y,
      isSliding,
      label: this.duelTarget ? this.duelTarget.displayName : 'רוח השיא',
    };
  }

  private updateSeagullEvent(dt: number): void {
    if (this.tutorialStep !== null) return;

    if (this.seagullTimer <= 0) {
      if (
        this.distance >= this.nextSeagullDist &&
        this.feverTimer <= 0 &&
        this.goldenRushTimer <= 0 &&
        this.skyPierTimer <= 0 &&
        this.stormWavePhase === 'idle' &&
        !this.headstartActive
      ) {
        this.nextSeagullDist += SEAGULL_EVENT_STEP * 2;
        this.seagullTimer = 9.0;
        this.seagullSwoopsLeft = 3;
        this.seagullRobbedInEvent = false;
        this.seagullPhase = 'warning';
        this.seagullSubTimer = 1.1;
        this.seagullLane = this.player.targetLane;
        this.seagullZ = 56;
        this.sound.playSeagullSquawk();
        this.showEventBanner('מתקפת השחף הגנב!');
      }
      return;
    }

    this.seagullTimer = Math.max(0, this.seagullTimer - dt);
    if (this.seagullPhase === 'warning') {
      this.seagullSubTimer -= dt;
      if (this.seagullSubTimer <= 0) {
        this.seagullPhase = 'swoop';
        this.seagullZ = 48;
        this.sound.playSeagullSquawk();
      }
    } else if (this.seagullPhase === 'swoop') {
      this.seagullZ -= 48 * dt;
      if (
        this.seagullZ <= 1.2 &&
        this.seagullZ >= -1.0 &&
        Math.abs(this.player.laneX - this.seagullLane) < 0.52 &&
        !this.player.isSliding &&
        this.player.invulnTimer <= 0 &&
        this.feverTimer <= 0 &&
        this.player.turboTimer <= 0
      ) {
        if (this.tryConsumeHoverboardBlast()) {
          this.seagullZ = -3;
          return;
        }
        this.seagullRobbedInEvent = true;
        if (this.player.hasShield) {
          this.player.hasShield = false;
          this.player.invulnTimer = 1.2;
          this.hitStopTimer = 0.04;
          this.shakeMagnitude = Math.max(this.shakeMagnitude, 4.5);
          const dropped = Math.min(this.coinsEarned, 8);
          this.coinsEarned = Math.max(0, this.coinsEarned - dropped);
          this.sound.playShieldBreak();
          this.showEventBanner('החומוס בלם את השחף!');
          this.seagullZ = -3;
        } else {
          this.seagullPhase = 'idle';
          this.seagullTimer = 0;
          this.killedBy = 'seagull';
          const proj = this.getProjection(0);
          const pPos = project(proj, this.player.laneX, 0, this.player.y + 0.7);
          this.triggerHaptic([50, 30, 60]);
          this.hitStopTimer = 0.035;
          if (!this.reviveUsed) {
            this.phase = 'revive';
            this.reviveTimer = 4.0;
            this.lastHitFxX = pPos.x;
            this.lastHitFxY = pPos.y;
            this.shakeMagnitude = 12;
            this.player.hitTimer = 0.35;
            this.sound.playCrash();
            this.emitHud(true);
          } else {
            this.triggerGameOver(pPos.x, pPos.y);
          }
          return;
        }
      }

      if (this.seagullZ < -2.5) {
        this.seagullSwoopsLeft -= 1;
        if (this.seagullSwoopsLeft > 0 && this.seagullTimer > 1.6) {
          this.seagullPhase = 'warning';
          this.seagullSubTimer = 1.1;
          this.seagullLane = this.player.targetLane;
          this.seagullZ = 56;
          this.sound.playSeagullSquawk();
        } else {
          this.seagullPhase = 'idle';
          this.seagullTimer = 0;
          if (!this.seagullRobbedInEvent) {
            this.seagullsSurvived++;
            this.addFishDelta(3);
            this.addCoinDelta(30);
            this.addScoreDelta(50);
            this.sound.playNewHighScore();
            this.showEventBanner('+30 מטבעות · +3 דגים!');
            // Drop a celebratory arc of golden fish & bonus coins
            const lanes: Lane[] = [-1, 0, 1];
            lanes.forEach((ln, idx) => {
              this.collectibles.push({
                id: 80000 + Math.floor(this.time * 100) + idx,
                kind: idx === 1 ? 'fish' : 'coin',
                lane: ln,
                laneX: ln,
                z: 42 + idx * 4,
                yWorld: idx === 1 ? 1.55 : 0.25,
                bobPhase: idx,
                isGolden: true,
                collected: false,
                magnetized: false,
              });
            });
          }
        }
      }
    }
  }

  public startStormWaveEvent(): void {
    this.nextStormWaveDist += 2000;
    this.stormWaveTimer = 8.5;
    this.stormWavePhase = 'warning';
    this.stormWaveSubTimer = 1.15;
    this.stormWaveLane = this.player.targetLane;
    this.stormWaveZ = 56;
    this.stormWaveSurgesLeft = 3;
    this.stormWaveHitInEvent = false;
    this.sound.playSeagullSquawk();
    this.showEventBanner('🌊 גל סוער! היזהר מהנתיבים המוצפים!');
  }

  private updateStormWaveEvent(dt: number): void {
    if (this.tutorialStep !== null) return;
    if (
      this.stormWavePhase === 'idle' &&
      this.distance >= this.nextStormWaveDist &&
      this.seagullTimer <= 0 &&
      this.skyPierTimer <= 0 &&
      !this.headstartActive &&
      this.feverTimer <= 0
    ) {
      this.startStormWaveEvent();
      return;
    }
    if (this.stormWavePhase === 'idle') return;

    this.stormWaveTimer = Math.max(0, this.stormWaveTimer - dt);
    if (this.stormWavePhase === 'warning') {
      this.stormWaveSubTimer -= dt;
      if (this.stormWaveSubTimer <= 0) {
        this.stormWavePhase = 'surge';
        this.stormWaveZ = 56;
        for (const o of this.obstacles) {
          if (o.kind === 'full' && o.lane !== this.stormWaveLane && o.z > 10) {
            o.kind = 'low';
          }
        }
        const adjLanes: Lane[] = ([-1, 0, 1] as Lane[]).filter((l) => l !== this.stormWaveLane);
        adjLanes.forEach((ln, idx) => {
          this.collectibles.push({
            id: 83000 + Math.floor(this.time * 100) + idx,
            kind: 'fish',
            lane: ln,
            laneX: ln,
            z: 34 + idx * 6,
            yWorld: 1.42,
            bobPhase: idx,
            isGolden: idx === 0,
            collected: false,
            magnetized: false,
          });
        });
      }
      return;
    }

    if (this.stormWavePhase === 'surge') {
      const surgeSpeed = this.getEffectiveSpeed() + 26;
      this.stormWaveZ -= surgeSpeed * dt;
      if (
        this.stormWaveZ <= 1.2 &&
        this.stormWaveZ >= -0.9 &&
        Math.abs(this.stormWaveLane - this.player.laneX) < 0.48 &&
        this.player.y < 1.25 &&
        this.player.invulnTimer <= 0
      ) {
        if (this.tryConsumeHoverboardBlast()) {
          this.stormWaveZ = -3;
          return;
        }
        if (this.player.hasShield) {
          this.player.hasShield = false;
          this.player.invulnTimer = 1.4;
          this.hitStopTimer = 0.04;
          this.shakeMagnitude = Math.max(this.shakeMagnitude, 4.5);
          this.sound.playShieldBreak();
          this.showEventBanner('🛡️ המגן חסם את הגל!');
          this.stormWaveHitInEvent = true;
          this.stormWaveZ = -3;
          return;
        }
        const pPos = project(this.getProjection(0), this.player.laneX, 0, 0.8);
        this.killedBy = 'full';
        this.stormWavePhase = 'idle';
        this.stormWaveTimer = 0;
        if (!this.reviveUsed) {
          this.phase = 'revive';
          this.reviveTimer = 4.0;
          this.lastHitFxX = pPos.x;
          this.lastHitFxY = pPos.y;
          this.shakeMagnitude = 12;
          this.player.hitTimer = 0.35;
          this.sound.playCrash();
          this.emitHud(true);
        } else {
          this.triggerGameOver(pPos.x, pPos.y);
        }
        return;
      }

      if (this.stormWaveZ < -2.5) {
        this.stormWaveSurgesLeft -= 1;
        if (this.stormWaveSurgesLeft > 0 && this.stormWaveTimer > 1.5) {
          this.stormWavePhase = 'warning';
          this.stormWaveSubTimer = 1.15;
          this.stormWaveLane = this.player.targetLane;
          this.stormWaveZ = 56;
        } else {
          this.stormWavePhase = 'idle';
          this.stormWaveTimer = 0;
          if (!this.stormWaveHitInEvent) {
            this.addFishDelta(3);
            this.addCoinDelta(35);
            this.addScoreDelta(60);
            this.sound.playNewHighScore();
            this.showEventBanner('🌊 +35 בונוס גל סוער! +3 דגים');
          }
        }
      }
    }
  }

  private render(): void {
    const baseSpeed = computeBaseSpeed(this.distance, this.runTime);
    const speedRatio = Math.max(
      0,
      Math.min(1, (baseSpeed - BASE_START_SPEED) / (MAX_RUN_SPEED - BASE_START_SPEED))
    );
    const beatPulse = this.sound.getBeatPulse(this.time);
    const recordGateZ =
      this.phase === 'playing' && this.recordGateDistance >= 40
        ? this.recordGateDistance - this.distance
        : null;
    const seagullAttack =
      this.phase === 'playing' && this.seagullPhase !== 'idle'
        ? {
            lane: this.seagullLane,
            z: this.seagullZ,
            phase: this.seagullPhase,
            warningRatio:
              this.seagullPhase === 'warning' ? Math.max(0, this.seagullSubTimer / 1.15) : 0,
          }
        : null;
    const ghostRival = this.getGhostRenderState();

    renderGame(this.ctx, this.assets, {
      time: this.time,
      distance: this.distance,
      width: this.width,
      height: this.height,
      cameraZoom: this.cameraZoom,
      cameraPanX: this.phase === 'start' ? 0 : this.cameraPanX,
      shakeX: this.shakeX,
      shakeY: this.shakeY,
      turboZoom: this.turboZoom,
      speedRatio,
      feverActive: this.feverTimer > 0,
      goldenRushActive: this.goldenRushTimer > 0,
      boostExpiring: this.boostExpiring,
      beatPulse,
      recordGateZ,
      recordGateLabel: this.recordGateLabel || '🏆 שער השיא!',
      seagullAttack,
      ghostRival,
      player: this.player,
      equippedGear: this.equippedGear,
      obstacles: this.obstacles,
      collectibles: this.collectibles,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      clouds: this.clouds,
      seagulls: this.seagulls,
      buoys: this.buoys,
      isTitleDemo: this.phase === 'start',
      worldId: this.equippedWorld,
      hoverboardActive: this.hoverboardTimer > 0,
      equippedHoverboard: this.equippedHoverboard,
      skyPierActive: this.skyPierTimer > 0,
      skyPierEndingSoon: this.skyPierTimer > 0 && this.skyPierTimer <= 1.2,
      stormWave:
        this.phase === 'playing' && this.stormWavePhase !== 'idle'
          ? {
              lane: this.stormWaveLane,
              z: this.stormWaveZ,
              phase: this.stormWavePhase,
              warningRatio:
                this.stormWavePhase === 'warning'
                  ? Math.max(0, this.stormWaveSubTimer / 1.15)
                  : 0,
            }
          : null,
      weatherParticles: this.weatherParticles,
    });
  }

  public setEquippedWorld(worldId: WorldId): void {
    this.equippedWorld = worldId;
  }

  private buildStats(): RunStats {
    const score = this.getCurrentScore();
    return {
      score,
      distance: Math.floor(this.distance),
      highScore: this.highScore,
      bestDistance: this.bestDistance,
      isNewHighScore: this.isNewHighScore,
      coinsEarned: this.coinsEarned,
      totalCoins:
        this.walletCoins + (this.phase === 'playing' || this.phase === 'revive' ? this.coinsEarned : 0),
      fishEarned: this.fishEarned,
      maxCombo: this.maxCombo,
      obstaclesSmashed: this.obstaclesSmashed,
      obstaclesJumped: this.obstaclesJumped,
      nearMisses: this.nearMisses,
      feverCount: this.feverCount,
      seagullsSurvived: this.seagullsSurvived,
      revivedUsed: this.revivedUsedInRun,
      killedBy: this.killedBy,
      mode: this.mode,
      duelWon: this.duelTarget ? score >= this.duelTarget.targetScore : undefined,
      duelTargetName: this.duelTarget?.displayName,
      counts: { ...this.counts },
    };
  }

  private emitHud(force: boolean): void {
    const score = this.getCurrentScore();
    const distance = Math.floor(this.distance);
    const speedMetersPerSec = Math.round(this.getEffectiveSpeed());
    const difficultyPhase = getDifficultyPhase(this.distance, this.runTime);
    const multiplier =
      computeMultiplier(this.comboCount) *
      (this.feverTimer > 0 ? 3 : 1) *
      (this.openingX2Timer > 0 ? 2 : 1);
    const turboActive = this.player.turboTimer > 0;
    const turboRatio = turboActive ? Math.max(0, this.player.turboTimer / this.player.turboDuration) : 0;
    const feverActive = this.feverTimer > 0;
    const feverRemainingRatio = feverActive ? Math.max(0, this.feverTimer / this.feverDuration) : 0;
    const goldenRushActive = this.goldenRushTimer > 0;
    const goldenRushRemainingRatio = goldenRushActive
      ? Math.max(0, this.goldenRushTimer / GOLDEN_RUSH_DURATION)
      : 0;
    const beatPulse = this.sound.getBeatPulse(this.time);
    const muted = this.sound.isMuted();
    const musicMuted = this.sound.isMusicMuted();
    const activeTrack = this.sound.getActiveTrackId();
    const currentLyric =
      this.phase === 'playing' && !musicMuted ? this.sound.getCurrentLyricLine(activeTrack) : null;
    const boostCooldownActive = this.isGlobalBoostCooldownActive();
    const magnetLevel = this.upgrades.upg_magnet ?? 0;
    const totalCoins =
      this.walletCoins + (this.phase === 'playing' || this.phase === 'revive' ? this.coinsEarned : 0);

    const hoverRemainingRatio =
      this.player.hoverBoardTimer > 0 ? Math.max(0, this.player.hoverBoardTimer / HOVER_DURATION) : 0;
    const giantBananaRemainingRatio =
      this.player.giantBananaTimer > 0
        ? Math.max(0, this.player.giantBananaTimer / GIANT_BANANA_DURATION)
        : 0;
    const magnetRemainingRatio =
      this.player.magnetTimer > 0 ? Math.max(0, this.player.magnetTimer / MAGNET_DURATION) : 0;
    const openingX2RemainingRatio =
      this.openingX2Timer > 0 ? Math.max(0, this.openingX2Timer / OPENING_X2_DURATION) : 0;
    const headstartActive = this.headstartActive;
    const headstartRemainingRatio = headstartActive
      ? Math.max(0, Math.min(1, (HEADSTART_TARGET_DIST - this.distance) / HEADSTART_TARGET_DIST))
      : 0;
    const hoverboardActive = this.hoverboardTimer > 0;
    const hoverboardRemainingRatio = hoverboardActive
      ? Math.max(0, this.hoverboardTimer / HOVERBOARD_DURATION)
      : 0;
    const hoverboardCooldownRatio =
      this.hoverboardCooldown > 0 ? Math.max(0, this.hoverboardCooldown / HOVERBOARD_COOLDOWN) : 0;
    const skyPierActive = this.skyPierTimer > 0;
    const skyPierRemainingRatio = skyPierActive
      ? Math.max(0, this.skyPierTimer / SKY_PIER_DURATION)
      : 0;
    const stormWaveActive = this.stormWavePhase !== 'idle';
    const stormWaveWarningLane = this.stormWavePhase === 'warning' ? this.stormWaveLane : null;
    const wordHuntPopup = this.wordHuntPopupTimer > 0 ? this.wordHuntPopup : null;

    const targetRivalDist =
      this.rivalDistance > 40 ? this.rivalDistance : this.bestDistance >= 40 ? this.bestDistance : 0;
    const targetRivalLabel =
      this.rivalDistance > 40 && this.rivalName ? this.rivalName : 'השיא שלך';
    const remainingToRival = targetRivalDist > 0 ? Math.ceil(targetRivalDist - this.distance) : null;
    const showRival =
      this.phase === 'playing' &&
      remainingToRival !== null &&
      remainingToRival > 0 &&
      remainingToRival <= 250;

    const scoreDeltaPopup = this.scoreDeltaTimer > 0 ? this.scoreDeltaAccum : 0;
    const coinDeltaPopup = this.coinDeltaTimer > 0 ? this.coinDeltaAccum : 0;
    const fishDeltaPopup = this.fishDeltaTimer > 0 ? this.fishDeltaAccum : 0;

    const sig = `${this.phase}|${this.mode}|${score}|${distance}|${this.highScore}|${this.coinsEarned}|${totalCoins}|${this.fishEarned}|${fishDeltaPopup}|${speedMetersPerSec}|${difficultyPhase}|${this.comboCount}|${multiplier}|${this.player.hasShield}|${this.player.invulnTimer.toFixed(1)}|${magnetLevel}|${this.player.turboCharge}|${turboActive}|${turboRatio.toFixed(2)}|${this.feverProgress.toFixed(2)}|${feverActive}|${feverRemainingRatio.toFixed(2)}|${goldenRushActive}|${goldenRushRemainingRatio.toFixed(2)}|${hoverRemainingRatio.toFixed(2)}|${giantBananaRemainingRatio.toFixed(2)}|${magnetRemainingRatio.toFixed(2)}|${openingX2RemainingRatio.toFixed(2)}|${headstartActive}|${headstartRemainingRatio.toFixed(2)}|${hoverboardActive}|${hoverboardRemainingRatio.toFixed(2)}|${this.hoverboardCount}|${hoverboardCooldownRatio.toFixed(2)}|${skyPierActive}|${skyPierRemainingRatio.toFixed(2)}|${stormWaveActive}|${stormWaveWarningLane ?? ''}|${wordHuntPopup ? wordHuntPopup.justCollectedIndex : ''}|${this.boostExpiring}|${boostCooldownActive}|${this.eventBanner ?? ''}|${scoreDeltaPopup}|${coinDeltaPopup}|${this.floatingTexts.length}|${this.tutorialPrompt ?? ''}|${showRival ? remainingToRival : ''}|${this.duelTarget ? this.duelTarget.targetScore : ''}|${this.reviveTimer.toFixed(1)}|${beatPulse > 0.55 ? 1 : 0}|${muted}|${musicMuted}|${activeTrack}|${currentLyric ?? ''}`;
    if (!force && sig === this.lastHudSignature) return;
    this.lastHudSignature = sig;

    this.callbacks.onHudUpdate({
      phase: this.phase,
      mode: this.mode,
      score,
      distance,
      highScore: this.highScore,
      coinsEarned: this.coinsEarned,
      totalCoins,
      fishEarned: this.fishEarned,
      fishDeltaPopup,
      speedMetersPerSec,
      difficultyPhase,
      comboCount: this.comboCount,
      multiplier,
      hasShield: this.player.hasShield,
      invulnRemaining: this.player.invulnTimer,
      magnetLevel,
      turboCharge: this.player.turboCharge,
      turboActive,
      turboRemainingRatio: turboRatio,
      feverProgress: this.feverProgress,
      feverActive,
      feverRemainingRatio,
      goldenRushActive,
      goldenRushRemainingRatio,
      hoverRemainingRatio,
      hoverboardActive,
      hoverboardRemainingRatio,
      hoverboardCount: this.hoverboardCount,
      hoverboardCooldownRatio,
      skyPierActive,
      skyPierRemainingRatio,
      wordHuntPopup,
      giantBananaRemainingRatio,
      magnetRemainingRatio,
      openingX2RemainingRatio,
      headstartActive,
      headstartRemainingRatio,
      seagullActive: this.seagullPhase !== 'idle',
      seagullWarningLane: this.seagullPhase === 'warning' ? this.seagullLane : null,
      stormWaveActive,
      stormWaveWarningLane,
      tutorialPrompt: this.tutorialPrompt,
      rivalName: showRival ? targetRivalLabel : null,
      rivalRemainingMeters: showRival ? remainingToRival : null,
      duelTargetScore: this.duelTarget ? this.duelTarget.targetScore : null,
      beatPulse,
      reviveTimeLeft: this.reviveTimer,
      muted,
      musicMuted,
      activeTrack,
      currentLyric,
      boostExpiring: this.boostExpiring,
      boostCooldownActive,
      eventBanner: this.eventBanner,
      scoreDeltaPopup,
      coinDeltaPopup,
      floatingTextCount: this.floatingTexts.length,
      stats: this.buildStats(),
    });
  }

  private exposeDebugHandle(): void {
    const engine = this;
    window.__LIROY_GAME__ = {
      get phase() {
        return engine.phase;
      },
      get assetsSummary() {
        return getAssetsSummary(engine.assets);
      },
      get stats() {
        return engine.buildStats();
      },
      get score() {
        return engine.getCurrentScore();
      },
      get distance() {
        return Math.floor(engine.distance);
      },
      get coinsEarned() {
        return engine.coinsEarned;
      },
      get totalCoins() {
        return engine.walletCoins;
      },
      get speedMetersPerSec() {
        return Math.round(engine.getEffectiveSpeed());
      },
      get difficultyPhase() {
        return getDifficultyPhase(engine.distance, engine.runTime);
      },
      get comboCount() {
        return engine.comboCount;
      },
      get multiplier() {
        return computeMultiplier(engine.comboCount);
      },
      get equipped() {
        return { ...engine.equippedGear };
      },
      get upgrades() {
        return { ...engine.upgrades };
      },
      get musicMuted() {
        return engine.sound.isMusicMuted();
      },
      get audio() {
        return engine.sound.getAudioDiagnostics();
      },
      get player() {
        return {
          targetLane: engine.player.targetLane,
          laneX: engine.player.laneX,
          y: engine.player.y,
          isJumping: engine.player.isJumping,
          isSliding: engine.player.isSliding,
          animState: engine.player.animState,
          hasShield: engine.player.hasShield,
          turboCharge: engine.player.turboCharge,
          turboTimer: engine.player.turboTimer,
        };
      },
      get viewport() {
        const proj = engine.getProjection(0);
        const ground = project(proj, engine.player.laneX, 0, 0);
        const isTitle = engine.phase === 'start';
        const leroyHeightPx = isTitle
          ? proj.isLandscape
            ? Math.min(proj.width * 0.23, proj.height * 0.38)
            : Math.min(proj.width * 0.44, proj.height * 0.26)
          : proj.isLandscape
            ? Math.min(proj.height * 0.34, Math.max(proj.height * 0.24, ground.laneWidth * 1.12))
            : Math.min(proj.height * 0.255, Math.max(proj.height * 0.215, ground.laneWidth * 1.48));
        const groundY = isTitle
          ? proj.isLandscape
            ? proj.height * 0.72
            : proj.height * 0.69
          : ground.y;
        const leroyW = leroyHeightPx * 0.72;
        return {
          width: Math.round(engine.width),
          height: Math.round(engine.height),
          isLandscape: proj.isLandscape,
          viewportScale: Number(proj.viewportScale.toFixed(3)),
          cameraZoom: engine.cameraZoom,
          leroyHeightPx: Math.round(leroyHeightPx),
          leroyBounds: {
            top: Math.round(groundY - leroyHeightPx),
            bottom: Math.round(groundY),
            left: Math.round(ground.x - leroyW / 2),
            right: Math.round(ground.x + leroyW / 2),
          },
          forwardVisibilityRatio: Number(((proj.yPlayer - proj.yHorizon) / Math.max(1, engine.height)).toFixed(3)),
        };
      },
      get obstacleCount() {
        return engine.obstacles.length;
      },
      get collectibleCount() {
        return engine.collectibles.length;
      },
      triggerAction: (action: InputAction) => engine.handleAction(action),
      forcePowerup: (kind: 'shield' | 'turbo' | 'crash') => {
        if (engine.phase !== 'playing') return;
        const proj = engine.getProjection(0);
        const pPos = project(proj, engine.player.laneX, 0, engine.player.y + 0.5);
        if (kind === 'shield') {
          engine.player.hasShield = true;
          engine.counts.hummus++;
          engine.addScoreDelta(40);
          engine.addFloatingText('🛡️ מגן ניגוב!', pPos.x, pPos.y - 20, '#fef08a', '#78350f', 1.0);
          engine.emitHud(true);
        } else if (kind === 'turbo') {
          engine.counts.beans += 3;
          engine.addScoreDelta(90);
          engine.activateTurbo();
          engine.emitHud(true);
        } else {
          engine.player.hasShield = false;
          engine.player.turboTimer = 0;
          engine.triggerGameOver(pPos.x, pPos.y);
        }
      },
      addTestCoins: (amount: number) => {
        engine.callbacks.onDebugAddCoins?.(amount);
      },
      setMuted: (muted: boolean) => {
        engine.sound.setMuted(muted);
        engine.emitHud(true);
      },
      setCameraZoom: (mode: CameraZoomMode) => {
        engine.setCameraZoom(mode);
      },
      setDistance: (meters: number) => {
        engine.distance = Math.max(0, meters);
        engine.emitHud(true);
      },
      setWorld: (worldId: WorldId) => {
        engine.equippedWorld = worldId;
      },
      clearObstacles: () => {
        engine.obstacles = [];
      },
      clearCollectibles: () => {
        engine.collectibles = [];
      },
      spawnTestObstacle: (
        kind: 'low' | 'high' | 'full' | 'ramp',
        lane: Lane = 0,
        z = 12,
        variant: ObstacleVariant = 0
      ) => {
        engine.obstacles.push({
          id: 90000 + Math.floor(Math.random() * 10000),
          kind,
          lane,
          z,
          variant,
          passed: false,
          smashed: false,
          smashTime: 0,
          smashVx: 0,
          smashVy: 0,
          smashRot: 0,
        });
      },
      spawnTestCollectible: (
        kind: 'coin' | 'fish' | 'hummus' | 'banana' | 'eggplant' | 'beans',
        lane: Lane = 0,
        z = 12,
        yWorld = 0.16
      ) => {
        engine.collectibles.push({
          id: 95000 + Math.floor(Math.random() * 10000),
          kind,
          lane,
          laneX: lane,
          z,
          yWorld,
          bobPhase: 0,
          isGolden: false,
          collected: false,
          magnetized: false,
        });
      },
      setUpgrades: (upgrades: Partial<UpgradeLevels>) => {
        engine.upgrades = {
          ...engine.upgrades,
          ...upgrades,
        };
      },
      spawnTestGoldenFish: (lane: Lane = 0, z = 12, yWorld = 1.42) => {
        engine.collectibles.push({
          id: 96000 + Math.floor(Math.random() * 10000),
          kind: 'fish',
          lane,
          laneX: lane,
          z,
          yWorld,
          bobPhase: 0,
          isGolden: true,
          collected: false,
          magnetized: false,
        });
      },
      triggerSeagullSurvival: () => {
        engine.seagullsSurvived++;
        engine.addFishDelta(3);
        engine.addCoinDelta(30);
        engine.addScoreDelta(50);
        engine.emitHud(true);
      },
      startRunWithConsumables: (armed: Partial<ArmedConsumables>, mode: RunMode = 'normal') => {
        engine.startGame(false, false, { mode, armedConsumables: armed });
      },
      activateHoverboard: () => engine.activateHoverboard(),
      triggerSkyPier: () => {
        engine.launchSkyPierDetour();
      },
      triggerStormWave: () => {
        engine.startStormWaveEvent();
      },
      spawnTestWordLetter: (lane: Lane = 0, z = 12) => {
        const idx = engine.wordHuntSlots.findIndex((v) => !v);
        const slotIdx = idx >= 0 ? idx : 0;
        engine.collectibles.push({
          id: 97000 + Math.floor(Math.random() * 10000),
          kind: 'word_letter',
          lane,
          laneX: lane,
          z,
          yWorld: 0.25,
          bobPhase: 0,
          collected: false,
          magnetized: false,
          wordLetter: engine.wordHuntWord[slotIdx] ?? 'ח',
          wordSlotIdx: slotIdx,
        });
      },
      triggerHitStop: () => {
        engine.hitStopTimer = 0.042;
        engine.shakeMagnitude = Math.max(engine.shakeMagnitude, 4.5);
      },
      getHoverboardState: () => ({
        active: engine.hoverboardTimer > 0,
        remaining: Number(engine.hoverboardTimer.toFixed(2)),
        cooldown: Number(engine.hoverboardCooldown.toFixed(2)),
        usesInRun: engine.hoverboardUsesInRun,
        count: engine.hoverboardCount,
      }),
      getWordHuntState: () => ({
        dateKey: getTodaySeedKey(),
        word: engine.wordHuntWord,
        collectedSlots: [...engine.wordHuntSlots],
        completedToday: engine.wordHuntSlots.every(Boolean),
        streakDays: 0,
      }),
      getAudioPitchStep: () => engine.sound.getPickupPitchStep?.() ?? 0,
      getWeatherCount: () => engine.weatherParticles.length,
      getCollectiblesSnapshot: () =>
        engine.collectibles.map((c) => ({
          kind: c.kind,
          lane: c.lane,
          laneX: Number(c.laneX.toFixed(3)),
          z: Number(c.z.toFixed(3)),
          yWorld: Number(c.yWorld.toFixed(3)),
          magnetized: Boolean(c.magnetized),
          collected: Boolean(c.collected),
          wordLetter: c.wordLetter,
          wordSlotIdx: c.wordSlotIdx,
        })),
      getPhysicsSnapshot: () => ({
        phase: engine.phase,
        y: Number(engine.player.y.toFixed(3)),
        vy: Number(engine.player.vy.toFixed(3)),
        laneX: Number(engine.player.laneX.toFixed(3)),
        isJumping: engine.player.isJumping,
        isSliding: engine.player.isSliding,
        hasShield: engine.player.hasShield,
        score: engine.getCurrentScore(),
        coinsEarned: engine.coinsEarned,
        fishEarned: engine.fishEarned,
        distance: Math.floor(engine.distance),
        worldId: engine.equippedWorld,
        shieldBreakCooldownTimer: Number(engine.shieldBreakCooldownTimer.toFixed(2)),
        turboCooldownTimer: Number(engine.turboCooldownTimer.toFixed(2)),
        invulnTimer: Number(engine.player.invulnTimer.toFixed(2)),
        turboTimer: Number(engine.player.turboTimer.toFixed(2)),
        openingX2Timer: Number(engine.openingX2Timer.toFixed(2)),
        headstartActive: engine.headstartActive,
        revivedUsed: engine.reviveUsed,
        hoverboardActive: engine.hoverboardTimer > 0,
        skyPierActive: engine.skyPierTimer > 0,
        stormWaveActive: engine.stormWavePhase !== 'idle',
      }),
    };
  }
}

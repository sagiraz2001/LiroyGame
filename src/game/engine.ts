import { updateLeroyAnimation } from './animation';
import { GameAssets, getAssetsSummary } from './assets';
import { SoundEngine } from './audio';
import { computeProjection, project, renderGame } from './renderer';
import { EquippedGear, MusicTrackId, UpgradeLevels } from './shopCatalog';
import { computeBaseSpeed, getDifficultyPhase, Spawner } from './spawner';
import {
  CloudEntity,
  CollectibleEntity,
  CollectibleKind,
  FloatingText,
  GamePhase,
  HudSnapshot,
  InputAction,
  Lane,
  ObstacleEntity,
  Particle,
  PlayerState,
  RunStats,
  SceneryBuoy,
  SeagullEntity,
} from './types';

const TURBO_DURATION = 4.5;
const COMBO_WINDOW = 2.8;

// Snappy asymmetric jump physics (high clearance, crisp landing!)
const JUMP_IMPULSE = 9.0;
const GRAVITY_UP = 30.0;
const GRAVITY_APEX = 38.0;
const GRAVITY_DOWN = 49.0;
const FAST_FALL_VY = -24.0;
const COYOTE_TIME = 0.085;
const INPUT_BUFFER_WINDOW = 0.13;
const SLIDE_DURATION = 0.62;
const SLIDE_GRACE = 0.085;
const LANE_SWITCH_SPEED = 18.0;

function computeMultiplier(comboCount: number): number {
  if (comboCount >= 19) return 5;
  if (comboCount >= 13) return 4;
  if (comboCount >= 8) return 3;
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
    turboDuration: TURBO_DURATION,
    crashProgress: 0,
  };
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onRunComplete?: (stats: RunStats) => void;
  onDebugAddCoins?: (amount: number) => void;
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

  private distance = 0;
  private nextMilestone = 100;
  private bonusScore = 0;
  private coinsEarned = 0;
  private walletCoins = 0;
  private highScore = 0;
  private bestDistance = 0;
  private isNewHighScore = false;
  private equippedGear: EquippedGear = {};
  private upgrades: UpgradeLevels = {};

  private comboCount = 0;
  private comboTimer = 0;
  private maxCombo = 0;
  private obstaclesSmashed = 0;
  private obstaclesJumped = 0;
  private feverProgress = 0;
  private feverTimer = 0;
  private feverDuration = 5.0;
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
  }): void {
    this.highScore = Math.max(0, data.highScore);
    this.bestDistance = Math.max(0, data.bestDistance);
    this.walletCoins = Math.max(0, data.coinsBalance);
    this.equippedGear = { ...data.equipped };
    if (data.upgrades) {
      this.upgrades = { ...data.upgrades };
    }
    const track = (this.equippedGear.music as MusicTrackId | undefined) ?? 'track_hummus_groove';
    this.sound.setActiveTrack(track);
    this.exposeDebugHandle();
    this.emitHud(true);
  }

  public handleResize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(1, rect.width || window.innerWidth);
    const h = Math.max(1, rect.height || window.innerHeight);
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

  public startGame(): void {
    this.sound.unlock();
    this.spawner.reset();
    this.player = createInitialPlayer();
    this.obstacles = [];
    this.collectibles = [];
    this.particles = [];
    this.floatingTexts = [];
    this.distance = 0;
    this.nextMilestone = 100;
    this.runTime = 0;
    this.bonusScore = 0;
    this.coinsEarned = 0;
    this.isNewHighScore = false;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.maxCombo = 0;
    this.obstaclesSmashed = 0;
    this.obstaclesJumped = 0;
    this.feverProgress = 0;
    this.feverTimer = 0;
    this.counts = createInitialCounts();
    this.turboZoom = 0;
    this.shakeMagnitude = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.bufferedAction = null;
    this.bufferedActionTimer = 0;
    this.spawner.seedOpening(this.collectibles);
    this.phase = 'playing';
    this.sound.setTempoScale(1.0);
    this.sound.startMusic();
    this.exposeDebugHandle();
    this.emitHud(true);
  }

  public goToStart(): void {
    this.phase = 'start';
    this.sound.stopMusic();
    this.obstacles = [];
    this.collectibles = [];
    this.particles = [];
    this.floatingTexts = [];
    this.player = createInitialPlayer();
    this.feverProgress = 0;
    this.feverTimer = 0;
    this.turboZoom = 0;
    this.shakeMagnitude = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.exposeDebugHandle();
    this.emitHud(true);
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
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
        this.triggerHaptic(12);
        this.spawnDustBurst(0.65);
        return true;
      }
      return false;
    }

    if (action === 'slide') {
      if (p.isJumping) {
        // Immediate Fast-Fall slam into slide!
        p.vy = Math.min(p.vy, FAST_FALL_VY);
        p.queuedSlideOnLand = true;
        this.sound.playSlide();
        return true;
      }
      p.isSliding = true;
      p.slideTimer = SLIDE_DURATION;
      p.slideGraceTimer = SLIDE_GRACE;
      p.squashX = 1.24;
      p.squashY = 0.68;
      this.sound.playSlide();
      this.spawnDustBurst(0.8);
      return true;
    }

    return false;
  }

  private getUpgradeMultiplier(): number {
    return 1 + (this.upgrades.upg_multiplier ?? 0) * 0.15;
  }

  private getCurrentScore(): number {
    return Math.floor(this.distance * this.getUpgradeMultiplier()) + this.bonusScore;
  }

  private getEffectiveSpeed(): number {
    const base = computeBaseSpeed(this.distance, this.runTime);
    if (this.player.turboTimer > 0) return base * 1.78;
    if (this.feverTimer > 0) return base * 1.52;
    return base;
  }

  private update(dt: number): void {
    this.time += dt;
    const isPlaying = this.phase === 'playing';
    const scrollSpeed = isPlaying ? this.getEffectiveSpeed() : this.phase === 'start' ? 8.5 : 0;

    this.updateAmbientScenery(dt, scrollSpeed);

    // Smooth reactive camera zoom during Bean Jet Turbo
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
        if (this.trailParticleAccum >= 0.08) {
          this.trailParticleAccum = 0;
          this.spawnCosmeticTrailParticle(this.equippedGear.trail);
        }
      }
      return;
    }

    if (this.phase === 'paused') {
      return;
    }

    if (this.phase === 'gameover') {
      if (this.player.crashProgress < 1) {
        this.player.crashProgress = Math.min(1, this.player.crashProgress + dt * 2.8);
      }
      return;
    }

    // === PLAYING UPDATE ===
    this.runTime += dt;
    const baseSpeed = computeBaseSpeed(this.distance, this.runTime);
    const turboActive = this.player.turboTimer > 0;
    const feverActive = this.feverTimer > 0;
    const speed = turboActive ? baseSpeed * 1.78 : feverActive ? baseSpeed * 1.52 : baseSpeed;
    const deltaDist = speed * dt;
    this.distance += deltaDist;

    // Dynamic music tempo subtly rises with speed & surges in Turbo/Fever
    const speedRatio = Math.max(0, Math.min(1, (baseSpeed - 17.5) / (52 - 17.5)));
    this.sound.setTempoScale(1 + speedRatio * 0.16 + (turboActive ? 0.08 : feverActive ? 0.06 : 0));

    // 100m Coin Milestones!
    if (this.distance >= this.nextMilestone) {
      const m = this.nextMilestone;
      this.nextMilestone += 100;
      this.coinsEarned += 5;
      this.sound.playCoin();
      const proj = computeProjection(this.width, this.height, this.turboZoom, 0);
      const pPos = project(proj, this.player.laneX, 0, this.player.y + 0.85);
      this.addFloatingText(
        `בונוס \u200E${m}מ׳! \u200E+5 🪙`,
        pPos.x,
        pPos.y - 26,
        '#fef08a',
        '#78350f',
        1.14
      );
      this.spawnCelebrationEffect(pPos.x, pPos.y);
    }

    if (this.bufferedAction) {
      this.bufferedActionTimer -= dt;
      if (this.tryExecuteAction(this.bufferedAction) || this.bufferedActionTimer <= 0) {
        this.bufferedAction = null;
      }
    }

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.comboCount = 0;
      }
    } else if (this.feverTimer <= 0 && this.feverProgress > 0) {
      this.feverProgress = Math.max(0, this.feverProgress - dt * 0.04);
    }

    if (this.feverTimer > 0) {
      this.feverTimer = Math.max(0, this.feverTimer - dt);
      if (this.feverTimer <= 0) {
        this.feverProgress = 0;
      }
    }

    if (this.player.invulnTimer > 0) {
      this.player.invulnTimer = Math.max(0, this.player.invulnTimer - dt);
    }

    if (this.player.turboTimer > 0) {
      this.player.turboTimer = Math.max(0, this.player.turboTimer - dt);
      this.jetParticleAccum += dt;
      if (this.jetParticleAccum >= 0.025) {
        this.jetParticleAccum = 0;
        this.spawnTurboJetParticle();
      }
    }

    // Cosmetic Trail Emitter
    if (this.equippedGear.trail) {
      this.trailParticleAccum += dt;
      if (this.trailParticleAccum >= 0.045) {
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

    // Snappy asymmetric gravity jump physics + coyote time
    if (this.player.isJumping) {
      this.player.coyoteTimer = Math.max(0, this.player.coyoteTimer - dt);
      this.player.y += this.player.vy * dt;
      const g =
        Math.abs(this.player.vy) < 1.8
          ? GRAVITY_APEX
          : this.player.vy > 0
            ? GRAVITY_UP
            : GRAVITY_DOWN;
      this.player.vy -= g * dt;

      if (this.player.y <= 0) {
        const slammed = this.player.queuedSlideOnLand;
        this.player.y = 0;
        this.player.vy = 0;
        this.player.isJumping = false;
        this.player.coyoteTimer = COYOTE_TIME;
        this.player.landSquash = slammed ? 1.15 : 0.85;
        this.spawnDustBurst(slammed ? 1.1 : 0.8);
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
      if (Math.random() < dt * 14) {
        this.spawnDustBurst(0.26);
      }
      if (this.player.slideTimer <= 0) {
        this.player.isSliding = false;
      }
    } else if (this.player.slideGraceTimer > 0) {
      this.player.slideGraceTimer = Math.max(0, this.player.slideGraceTimer - dt);
    }

    // Update articulated rig animation state
    updateLeroyAnimation(this.player, dt, speed, false);

    // Progressive fair spawner
    this.spawner.update(
      this.distance,
      this.runTime,
      deltaDist,
      baseSpeed,
      this.player.hasShield,
      this.player.turboTimer > 0,
      this.obstacles,
      this.collectibles
    );

    const proj = computeProjection(this.width, this.height, this.turboZoom, 0);

    // Collectibles & Coins (with Turbo Magnet + permanent Shop Magnet Upgrade!)
    const magnetLvl = this.upgrades.upg_magnet ?? 0;
    const passiveMagnetZ = magnetLvl > 0 ? 9 + magnetLvl * 3.8 : 0;

    for (const c of this.collectibles) {
      if (c.collected) continue;
      c.z -= deltaDist;

      const turboPull = this.player.turboTimer > 0 && c.kind !== 'beans' && c.z < 38 && c.z > -2;
      const upgradePull =
        magnetLvl > 0 &&
        (c.kind === 'coin' || c.kind === 'banana') &&
        c.z < passiveMagnetZ &&
        c.z > -1.5 &&
        Math.abs(c.laneX - this.player.laneX) <= 1.25;

      if (turboPull || upgradePull) {
        c.magnetized = true;
        c.laneX += (this.player.laneX - c.laneX) * Math.min(1, dt * (turboPull ? 15 : 10 + magnetLvl * 1.5));
        c.yWorld += (this.player.y + 0.28 - c.yWorld) * Math.min(1, dt * 12);
        if (turboPull) {
          c.z -= deltaDist * 0.58;
        }
      } else if (c.magnetized) {
        c.laneX += (this.player.laneX - c.laneX) * Math.min(1, dt * 15);
      }

      if (c.z <= 2.3 && c.z >= -1.55) {
        const laneHit = Math.abs(c.laneX - this.player.laneX) < (c.magnetized ? 0.96 : 0.62);
        const verticalHit =
          c.magnetized || c.yWorld < 0.44 || this.player.y >= c.yWorld - 0.62;
        if (laneHit && verticalHit) {
          this.collectItem(c, proj);
        }
      }
    }
    this.collectibles = this.collectibles.filter((c) => !c.collected && c.z > -7);

    // Player-friendly forgiving obstacle collision windows
    for (const o of this.obstacles) {
      const prevZ = o.z;
      o.z -= deltaDist;
      if (o.smashed) {
        o.smashTime += dt;
        continue;
      }
      if (prevZ >= -0.9 && o.z < -0.9 && o.kind === 'low' && this.player.y > 0.22) {
        this.obstaclesJumped++;
      }
      if (o.z <= 1.05 && o.z >= -0.85 && Math.abs(o.lane - this.player.laneX) < 0.41) {
        if (this.player.invulnTimer > 0) {
          continue;
        }
        const clearedLow = o.kind === 'low' && this.player.y >= 0.34;
        const clearedHigh = o.kind === 'high' && (this.player.isSliding || this.player.slideGraceTimer > 0);
        if (!clearedLow && !clearedHigh) {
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
    this.comboCount++;
    this.comboTimer = COMBO_WINDOW;
    if (this.comboCount > this.maxCombo) {
      this.maxCombo = this.comboCount;
    }
    const feverMult = this.feverTimer > 0 ? 3 : 1;
    const mult = computeMultiplier(this.comboCount) * feverMult;
    const pos = project(proj, c.laneX, Math.max(0, c.z), c.yWorld + 0.35);

    if (this.feverTimer <= 0) {
      const feverGain =
        c.kind === 'fish' || c.kind === 'beans' || c.kind === 'hummus'
          ? 0.14
          : c.kind === 'eggplant'
            ? 0.1
            : 0.06;
      this.feverProgress = Math.min(1, this.feverProgress + feverGain);
      if (this.feverProgress >= 1) {
        this.activateFever(pos.x, pos.y);
      }
    }

    if (c.kind === 'coin') {
      const gained = this.player.turboTimer > 0 ? 2 : 1;
      this.coinsEarned += gained;
      const pts = 15 * mult;
      this.bonusScore += pts;
      this.sound.playCoin();
      this.spawnBurst(pos.x, pos.y, 9, ['#fef08a', '#facc15', '#f59e0b'], 'star');
      this.addFloatingText(gained > 1 ? `+${gained} 🪙` : `+1 🪙`, pos.x, pos.y - 12, '#fef08a', '#78350f', 0.85);
      this.emitHud(true);
      return;
    }

    this.counts[c.kind]++;

    switch (c.kind) {
      case 'banana': {
        const pts = 10 * mult;
        this.bonusScore += pts;
        this.sound.playBanana(this.comboCount);
        this.spawnBurst(pos.x, pos.y, 7, ['#facc15', '#fef08a', '#f59e0b'], 'circle');
        this.addFloatingText(
          `+${pts}`,
          pos.x,
          pos.y - 11,
          mult >= 2 ? '#fef08a' : '#ffffff',
          mult >= 2 ? '#0f2942' : '#713f12',
          mult >= 2 ? 0.9 : 0.78
        );
        break;
      }
      case 'eggplant': {
        const pts = 25 * mult;
        this.bonusScore += pts;
        this.sound.playEggplant();
        this.spawnBurst(pos.x, pos.y, 16, ['#a855f7', '#7e22ce', '#e9d5ff', '#22c55e'], 'circle');
        this.addFloatingText(`חציל! \u200E+${pts}`, pos.x, pos.y - 18, '#e9d5ff', '#3b0764', 1.05);
        break;
      }
      case 'fish': {
        const pts = 50 * mult;
        this.bonusScore += pts;
        this.coinsEarned += 2;
        this.player.rodWhip = 1.0;
        this.sound.playFish();
        this.spawnBurst(pos.x, pos.y, 20, ['#38bdf8', '#bae6fd', '#0284c7', '#facc15'], 'drop');
        this.spawnCelebrationEffect(pos.x, pos.y);
        this.addFloatingText(`תפסת דג! \u200E+${pts}`, pos.x, pos.y - 24, '#7dd3fc', '#0c4a6e', 1.18);
        break;
      }
      case 'hummus': {
        const pts = 40 * mult;
        this.bonusScore += pts;
        const alreadyHad = this.player.hasShield;
        this.player.hasShield = true;
        this.sound.playHummus();
        this.spawnBurst(pos.x, pos.y, 18, ['#fde68a', '#f59e0b', '#fef3c7', '#d97706'], 'circle');
        this.addFloatingText(
          alreadyHad ? `חומוס כפול! \u200E+${pts}` : 'מגן ניגוב!',
          pos.x,
          pos.y - 22,
          '#fef08a',
          '#78350f',
          1.22
        );
        break;
      }
      case 'beans': {
        const pts = 30 * mult;
        this.bonusScore += pts;
        this.sound.playBeans(Boolean(c.isGolden));
        this.spawnBurst(
          pos.x,
          pos.y,
          c.isGolden ? 24 : 14,
          c.isGolden ? ['#fef08a', '#facc15', '#fb923c', '#ffffff'] : ['#fb923c', '#dc2626', '#fef08a'],
          'bubble'
        );
        if (this.player.turboTimer <= 0) {
          this.player.turboCharge = c.isGolden ? 3 : Math.min(3, this.player.turboCharge + 1);
          if (this.player.turboCharge >= 3) {
            this.activateTurbo();
          } else {
            this.addFloatingText(
              c.isGolden ? 'שעועית זהב!' : `שעועית! \u200E${this.player.turboCharge}/3`,
              pos.x,
              pos.y - 20,
              '#fed7aa',
              '#7c2d12',
              1.06
            );
          }
        } else {
          this.player.turboTimer = Math.min(TURBO_DURATION, this.player.turboTimer + 1.0);
          this.addFloatingText(`עוד טורבו! \u200E+${pts}`, pos.x, pos.y - 20, '#fef08a', '#0c4a6e', 1.1);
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
    this.feverDuration = 5.0 + (this.upgrades.upg_turbo ?? 0) * 0.5;
    this.feverTimer = this.feverDuration;
    this.feverProgress = 1;
    this.shakeMagnitude = Math.max(this.shakeMagnitude, 10);
    this.sound.playFever();
    this.triggerHaptic([18, 30, 24]);
    this.addFloatingText('🔥 טירוף חומוס! x3', fxX, fxY - 34, '#fef08a', '#78350f', 1.38);
    this.spawnBurst(fxX, fxY, 26, ['#facc15', '#22d3ee', '#fde047', '#ffffff'], 'star');
    this.spawnCelebrationEffect(fxX, fxY);
  }

  private activateTurbo(): void {
    const turboDur = TURBO_DURATION + (this.upgrades.upg_turbo ?? 0) * 0.7;
    this.player.turboCharge = 0;
    this.player.turboTimer = turboDur;
    this.player.turboDuration = turboDur;
    this.shakeMagnitude = Math.max(this.shakeMagnitude, 11);
    this.sound.playTurboStart();
    this.triggerHaptic([20, 25, 30]);
    const proj = computeProjection(this.width, this.height, this.turboZoom, 0);
    const pPos = project(proj, this.player.laneX, 0, this.player.y + 0.8);
    this.addFloatingText('טורבו שעועית!', pPos.x, pPos.y - 26, '#fef08a', '#0f2942', 1.38);
    this.spawnBurst(pPos.x, pPos.y + 30, 26, ['#22d3ee', '#fef08a', '#86efac', '#ffffff'], 'bubble');
    this.spawnCelebrationEffect(pPos.x, pPos.y);
  }

  private handleObstacleImpact(o: ObstacleEntity, proj: ReturnType<typeof computeProjection>): void {
    const pos = project(proj, o.lane, Math.max(0, o.z), 0.35);

    if (this.player.turboTimer > 0 || this.feverTimer > 0) {
      o.smashed = true;
      o.smashTime = 0;
      o.smashVx = (Math.random() < 0.5 ? -1 : 1) * (240 + Math.random() * 140);
      o.smashVy = -320 - Math.random() * 120;
      o.smashRot = (Math.random() < 0.5 ? -1 : 1) * 7.5;
      this.obstaclesSmashed++;
      const pts = Math.round(20 * computeMultiplier(this.comboCount) * this.getUpgradeMultiplier());
      this.bonusScore += pts;
      this.shakeMagnitude = Math.max(this.shakeMagnitude, 8);
      this.sound.playTurboSmash();
      this.triggerHaptic(18);
      this.spawnBurst(pos.x, pos.y, 18, ['#d98a3f', '#7c4a1d', '#fef08a', '#22d3ee'], 'rect');
      this.addFloatingText(`בום! \u200E+${pts}`, pos.x, pos.y - 24, '#fef08a', '#0f2942', 1.18);
      return;
    }

    if (this.player.hasShield) {
      const shieldLvl = this.upgrades.upg_shield ?? 0;
      o.smashed = true;
      o.smashTime = 0;
      o.smashVx = (o.lane <= this.player.laneX ? -1 : 1) * 260;
      o.smashVy = -340;
      o.smashRot = 6.5;
      this.obstaclesSmashed++;
      this.bonusScore += shieldLvl * 25;
      this.player.hasShield = false;
      this.player.invulnTimer = 1.0 + shieldLvl * 0.35;
      this.player.hitTimer = 0.25;
      this.shakeMagnitude = Math.max(this.shakeMagnitude, 14);
      this.sound.playShieldBreak();
      this.triggerHaptic([35, 30, 25]);
      this.spawnBurst(pos.x, pos.y, 24, ['#fde68a', '#f59e0b', '#d98a3f', '#fffbeb'], 'rect');
      this.spawnCelebrationEffect(pos.x, pos.y);
      this.addFloatingText('ניגבת את המכשול!', pos.x, pos.y - 34, '#fef08a', '#78350f', 1.28);
      this.emitHud(true);
      return;
    }

    this.triggerHaptic([55, 35, 70]);
    this.triggerGameOver(pos.x, pos.y);
  }

  private triggerGameOver(fxX: number, fxY: number): void {
    this.phase = 'gameover';
    this.sound.stopMusic();
    this.shakeMagnitude = 18;
    this.player.hitTimer = 0.4;
    this.player.crashProgress = 0.01;
    this.spawnBurst(fxX, fxY, 26, ['#ef4444', '#f97316', '#fde047', '#d98a3f'], 'rect');
    this.addFloatingText('אופס! נתקעת!', fxX, fxY - 38, '#fecaca', '#7f1d1d', 1.26);

    const finalScore = this.getCurrentScore();
    const finalDist = Math.floor(this.distance);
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
    const proj = computeProjection(this.width, this.height, this.turboZoom, 0);
    const p = project(proj, this.player.laneX, 0, 0);
    const count = Math.max(2, Math.round(7 * intensity));
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: p.x + (Math.random() - 0.5) * 38,
        y: p.y + (Math.random() - 0.5) * 8,
        vx: (Math.random() - 0.5) * 140 * intensity,
        vy: -25 - Math.random() * 85 * intensity,
        size: 5 + Math.random() * 7 * intensity,
        color: i % 2 === 0 ? 'rgba(254, 243, 199, 0.9)' : 'rgba(214, 180, 124, 0.85)',
        life: 0.36 + Math.random() * 0.2,
        maxLife: 0.56,
        gravity: 160,
        shape: 'circle',
        rotation: 0,
        vRot: 0,
      });
    }
  }

  private spawnCosmeticTrailParticle(trailId: string): void {
    const proj = computeProjection(this.width, this.height, this.turboZoom, 0);
    const p = project(proj, this.player.laneX, 0, this.player.y + 0.08);
    let palette = ['#facc15', '#fef3c7', '#d97706'];
    let shape: Particle['shape'] = 'circle';

    if (trailId === 'trail_banana') {
      palette = ['#fef08a', '#facc15', '#eab308'];
      shape = 'star';
    } else if (trailId === 'trail_cyber') {
      palette = ['#22d3ee', '#38bdf8', '#a5f3fc'];
      shape = 'rect';
    } else if (trailId === 'trail_eggplant') {
      palette = ['#a855f7', '#ec4899', '#f97316'];
      shape = 'drop';
    }

    this.particles.push({
      x: p.x + (Math.random() - 0.5) * 28,
      y: p.y + Math.random() * 8,
      vx: (Math.random() - 0.5) * 65,
      vy: 60 + Math.random() * 85,
      size: 6 + Math.random() * 6,
      color: palette[Math.floor(Math.random() * palette.length)],
      life: 0.42 + Math.random() * 0.22,
      maxLife: 0.64,
      gravity: trailId === 'trail_eggplant' ? -90 : 40,
      shape,
      rotation: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 6,
    });
  }

  private spawnCelebrationEffect(x: number, y: number): void {
    const fx = this.equippedGear.effect;
    if (!fx) return;
    this.player.celebrateTimer = 0.45;
    if (fx === 'fx_confetti') {
      this.spawnBurst(x, y - 24, 24, ['#ec4899', '#facc15', '#38bdf8', '#22c55e', '#f97316'], 'rect');
    } else if (fx === 'fx_fireworks') {
      this.spawnBurst(x, y - 34, 26, ['#fef08a', '#818cf8', '#22d3ee', '#f472b6', '#ffffff'], 'star');
    } else if (fx === 'fx_hummus_party') {
      this.spawnBurst(x, y - 20, 22, ['#facc15', '#fde68a', '#d97706', '#fef3c7'], 'circle');
      this.spawnBurst(x, y - 42, 12, ['#fef08a', '#f59e0b'], 'star');
    }
  }

  private spawnTurboJetParticle(): void {
    const proj = computeProjection(this.width, this.height, this.turboZoom, 0);
    const p = project(proj, this.player.laneX, 0, this.player.y + 0.14);
    const colors = ['#86efac', '#fef08a', '#38bdf8', '#fde047'];
    this.particles.push({
      x: p.x + (Math.random() - 0.5) * 34,
      y: p.y + Math.random() * 14,
      vx: (Math.random() - 0.5) * 90,
      vy: 140 + Math.random() * 130,
      size: 7 + Math.random() * 10,
      color: colors[Math.floor(Math.random() * colors.length)],
      life: 0.42 + Math.random() * 0.25,
      maxLife: 0.67,
      gravity: -80,
      shape: 'bubble',
      rotation: 0,
      vRot: 0,
    });
  }

  private spawnBurst(
    x: number,
    y: number,
    count: number,
    palette: string[],
    shape: Particle['shape']
  ): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 90 + Math.random() * 240;
      const life = 0.45 + Math.random() * 0.38;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 90,
        size: shape === 'rect' ? 8 + Math.random() * 8 : shape === 'star' ? 6 + Math.random() * 5 : 5 + Math.random() * 6,
        color: palette[i % palette.length],
        stroke: shape === 'rect' ? '#0f2942' : undefined,
        life,
        maxLife: life,
        gravity: shape === 'bubble' ? 90 : 480,
        shape,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 10,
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
    const clampedX = Math.max(78, Math.min(this.width - 78, x));
    const clampedY = Math.max(114, y);
    for (const existing of this.floatingTexts) {
      if (Math.abs(existing.x - clampedX) < 110 && Math.abs(existing.y - clampedY) < 36) {
        existing.y -= 32;
      }
    }
    this.floatingTexts.push({
      text,
      x: clampedX,
      y: clampedY,
      vy: -68,
      color,
      stroke,
      scale,
      life: 0.92,
      maxLife: 0.92,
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
      ft.vy *= Math.pow(0.2, dt);
    }
    this.floatingTexts = this.floatingTexts.filter((ft) => ft.life > 0);
  }

  private render(): void {
    const baseSpeed = computeBaseSpeed(this.distance, this.runTime);
    const speedRatio = Math.max(0, Math.min(1, (baseSpeed - 17.5) / (52 - 17.5)));
    renderGame(this.ctx, this.assets, {
      time: this.time,
      distance: this.distance,
      width: this.width,
      height: this.height,
      shakeX: this.shakeX,
      shakeY: this.shakeY,
      turboZoom: this.turboZoom,
      speedRatio,
      feverActive: this.feverTimer > 0,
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
    });
  }

  private buildStats(): RunStats {
    return {
      score: this.getCurrentScore(),
      distance: Math.floor(this.distance),
      highScore: this.highScore,
      bestDistance: this.bestDistance,
      isNewHighScore: this.isNewHighScore,
      coinsEarned: this.coinsEarned,
      totalCoins: this.walletCoins + (this.phase === 'playing' ? this.coinsEarned : 0),
      maxCombo: this.maxCombo,
      obstaclesSmashed: this.obstaclesSmashed,
      obstaclesJumped: this.obstaclesJumped,
      counts: { ...this.counts },
    };
  }

  private emitHud(force: boolean): void {
    const score = this.getCurrentScore();
    const distance = Math.floor(this.distance);
    const speedMetersPerSec = Math.round(this.getEffectiveSpeed());
    const difficultyPhase = getDifficultyPhase(this.distance, this.runTime);
    const multiplier = computeMultiplier(this.comboCount) * (this.feverTimer > 0 ? 3 : 1);
    const turboActive = this.player.turboTimer > 0;
    const turboRatio = turboActive ? Math.max(0, this.player.turboTimer / this.player.turboDuration) : 0;
    const feverActive = this.feverTimer > 0;
    const feverRemainingRatio = feverActive ? Math.max(0, this.feverTimer / this.feverDuration) : 0;
    const muted = this.sound.isMuted();
    const musicMuted = this.sound.isMusicMuted();
    const activeTrack = (this.equippedGear.music as MusicTrackId | undefined) ?? 'track_hummus_groove';
    const magnetLevel = this.upgrades.upg_magnet ?? 0;
    const totalCoins = this.walletCoins + (this.phase === 'playing' ? this.coinsEarned : 0);

    const sig = `${this.phase}|${score}|${distance}|${this.highScore}|${this.coinsEarned}|${totalCoins}|${speedMetersPerSec}|${difficultyPhase}|${this.comboCount}|${multiplier}|${this.player.hasShield}|${this.player.invulnTimer.toFixed(1)}|${magnetLevel}|${this.player.turboCharge}|${turboActive}|${turboRatio.toFixed(2)}|${this.feverProgress.toFixed(2)}|${feverActive}|${feverRemainingRatio.toFixed(2)}|${muted}|${musicMuted}|${activeTrack}`;
    if (!force && sig === this.lastHudSignature) return;
    this.lastHudSignature = sig;

    this.callbacks.onHudUpdate({
      phase: this.phase,
      score,
      distance,
      highScore: this.highScore,
      coinsEarned: this.coinsEarned,
      totalCoins,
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
      muted,
      musicMuted,
      activeTrack,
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
      get obstacleCount() {
        return engine.obstacles.length;
      },
      get collectibleCount() {
        return engine.collectibles.length;
      },
      triggerAction: (action: InputAction) => engine.handleAction(action),
      forcePowerup: (kind: 'shield' | 'turbo' | 'crash') => {
        if (engine.phase !== 'playing') return;
        const proj = computeProjection(engine.width, engine.height, engine.turboZoom, 0);
        const pPos = project(proj, engine.player.laneX, 0, engine.player.y + 0.5);
        if (kind === 'shield') {
          engine.player.hasShield = true;
          engine.counts.hummus++;
          engine.bonusScore += 40;
          engine.addFloatingText('מגן ניגוב!', pPos.x, pPos.y - 24, '#fef08a', '#78350f', 1.2);
          engine.emitHud(true);
        } else if (kind === 'turbo') {
          engine.counts.beans += 3;
          engine.bonusScore += 90;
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
    };
  }
}

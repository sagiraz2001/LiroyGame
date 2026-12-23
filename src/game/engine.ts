import { GameAssets, getAssetsSummary } from './assets';
import { SoundEngine } from './audio';
import { computeProjection, project, renderGame } from './renderer';
import { computeBaseSpeed, Spawner } from './spawner';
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

const HIGH_SCORE_KEY = 'liroy_run_highscore';
const TURBO_DURATION = 4.5;
const COMBO_WINDOW = 2.8;
const GRAVITY = 38;
const JUMP_VY = 14.8;
const FAST_FALL_VY = -30;
const SLIDE_DURATION = 0.62;
const LANE_SWITCH_SPEED = 16.5;

function readHighScore(): number {
  try {
    const raw = localStorage.getItem(HIGH_SCORE_KEY);
    const parsed = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function saveHighScore(score: number): void {
  try {
    localStorage.setItem(HIGH_SCORE_KEY, String(Math.max(0, Math.floor(score))));
  } catch {
    // ignore storage errors
  }
}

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
    queuedSlideOnLand: false,
    runPhase: 0,
    squashX: 1,
    squashY: 1,
    tilt: 0,
    hasShield: false,
    invulnTimer: 0,
    turboCharge: 0,
    turboTimer: 0,
    turboDuration: TURBO_DURATION,
    crashProgress: 0,
  };
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private assets: GameAssets;
  private sound: SoundEngine;
  private spawner = new Spawner();
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  private phase: GamePhase = 'start';
  private rafId: number | null = null;
  private lastTimestamp = 0;
  private time = 0;

  private width = 390;
  private height = 844;
  private dpr = 1;

  private distance = 0;
  private bonusScore = 0;
  private highScore = readHighScore();
  private isNewHighScore = false;
  private comboCount = 0;
  private comboTimer = 0;
  private maxCombo = 0;
  private obstaclesSmashed = 0;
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

  private shakeMagnitude = 0;
  private shakeX = 0;
  private shakeY = 0;
  private jetParticleAccum = 0;
  private hudEmitAccum = 0;
  private lastHudSignature = '';

  constructor(
    canvas: HTMLCanvasElement,
    assets: GameAssets,
    sound: SoundEngine,
    onHudUpdate: (snapshot: HudSnapshot) => void
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = ctx;
    this.assets = assets;
    this.sound = sound;
    this.onHudUpdate = onHudUpdate;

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
    this.bonusScore = 0;
    this.isNewHighScore = false;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.maxCombo = 0;
    this.obstaclesSmashed = 0;
    this.counts = createInitialCounts();
    this.shakeMagnitude = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.bufferedAction = null;
    this.bufferedActionTimer = 0;
    this.spawner.seedOpening(this.collectibles);
    this.phase = 'playing';
    this.exposeDebugHandle();
    this.emitHud(true);
  }

  public goToStart(): void {
    this.phase = 'start';
    this.obstacles = [];
    this.collectibles = [];
    this.particles = [];
    this.floatingTexts = [];
    this.player = createInitialPlayer();
    this.shakeMagnitude = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.exposeDebugHandle();
    this.emitHud(true);
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.emitHud(true);
    } else if (this.phase === 'paused') {
      this.sound.unlock();
      this.lastTimestamp = performance.now();
      this.phase = 'playing';
      this.emitHud(true);
    }
  }

  public pauseIfPlaying(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.emitHud(true);
    }
  }

  public toggleMute(): boolean {
    const muted = this.sound.toggleMute();
    this.emitHud(true);
    return muted;
  }

  public handleAction(action: InputAction): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();

    const executed = this.tryExecuteAction(action);
    if (!executed) {
      // Input buffering for crisp consecutive mobile swipes!
      this.bufferedAction = action;
      this.bufferedActionTimer = 0.16;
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
      if (!p.isJumping) {
        p.isSliding = false;
        p.slideTimer = 0;
        p.queuedSlideOnLand = false;
        p.isJumping = true;
        p.vy = JUMP_VY;
        p.squashX = 0.84;
        p.squashY = 1.22;
        this.sound.playJump();
        this.spawnDustBurst(0.6);
        return true;
      }
      return false;
    }

    if (action === 'slide') {
      if (p.isJumping) {
        // Fast-fall straight into slide!
        p.vy = Math.min(p.vy, FAST_FALL_VY);
        p.queuedSlideOnLand = true;
        this.sound.playSlide();
        return true;
      }
      p.isSliding = true;
      p.slideTimer = SLIDE_DURATION;
      p.squashX = 1.2;
      p.squashY = 0.72;
      this.sound.playSlide();
      this.spawnDustBurst(0.75);
      return true;
    }

    return false;
  }

  private getCurrentScore(): number {
    return Math.floor(this.distance) + this.bonusScore;
  }

  private update(dt: number): void {
    this.time += dt;
    this.updateAmbientScenery(dt, this.phase === 'playing' ? this.getEffectiveSpeed() : this.phase === 'start' ? 14 : 0);

    // Update screen shake smoothly even on crash
    if (this.shakeMagnitude > 0.2) {
      this.shakeMagnitude = Math.max(0, this.shakeMagnitude - dt * 38);
      this.shakeX = (Math.random() * 2 - 1) * this.shakeMagnitude;
      this.shakeY = (Math.random() * 2 - 1) * this.shakeMagnitude;
    } else {
      this.shakeMagnitude = 0;
      this.shakeX = 0;
      this.shakeY = 0;
    }

    // Always animate particles & callouts except while paused
    if (this.phase !== 'paused') {
      this.updateParticlesAndTexts(dt);
    }

    if (this.phase === 'start') {
      // Gentle living background run animation
      this.distance += 10 * dt;
      this.player.runPhase += dt * 9;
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
    const baseSpeed = computeBaseSpeed(this.distance);
    const turboActive = this.player.turboTimer > 0;
    const speed = turboActive ? baseSpeed * 1.82 : baseSpeed;
    const deltaDist = speed * dt;
    this.distance += deltaDist;

    // Input buffer drain
    if (this.bufferedAction) {
      this.bufferedActionTimer -= dt;
      if (this.tryExecuteAction(this.bufferedAction) || this.bufferedActionTimer <= 0) {
        this.bufferedAction = null;
      }
    }

    // Combo decay
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.comboCount = 0;
      }
    }

    // Timers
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

    // Player lane smoothing & tilt
    const prevX = this.player.laneX;
    const diffX = this.player.targetLane - this.player.laneX;
    const moveStep = Math.sign(diffX) * Math.min(Math.abs(diffX), LANE_SWITCH_SPEED * dt);
    this.player.laneX += moveStep;
    this.player.laneVel = dt > 0 ? (this.player.laneX - prevX) / dt : 0;
    const targetTilt = Math.max(-0.24, Math.min(0.24, this.player.laneVel * 0.025));
    this.player.tilt += (targetTilt - this.player.tilt) * Math.min(1, dt * 14);

    // Jump & gravity
    if (this.player.isJumping) {
      this.player.y += this.player.vy * dt * 0.14;
      this.player.vy -= GRAVITY * dt;
      if (this.player.y <= 0) {
        this.player.y = 0;
        this.player.vy = 0;
        this.player.isJumping = false;
        this.player.squashX = 1.24;
        this.player.squashY = 0.78;
        this.spawnDustBurst(0.8);
        if (this.player.queuedSlideOnLand) {
          this.player.queuedSlideOnLand = false;
          this.player.isSliding = true;
          this.player.slideTimer = SLIDE_DURATION;
        }
      }
    }

    // Slide timer
    if (this.player.isSliding) {
      this.player.slideTimer -= dt;
      if (Math.random() < dt * 14) {
        this.spawnDustBurst(0.28);
      }
      if (this.player.slideTimer <= 0) {
        this.player.isSliding = false;
      }
    }

    // Recover squash & stretch back to (1,1)
    this.player.squashX += (1 - this.player.squashX) * Math.min(1, dt * 14);
    this.player.squashY += (1 - this.player.squashY) * Math.min(1, dt * 14);
    this.player.runPhase += dt * (speed * 0.42);

    // Spawn fair upcoming pier rows
    this.spawner.update(
      this.distance,
      deltaDist,
      baseSpeed,
      this.player.hasShield,
      this.player.turboTimer > 0,
      this.obstacles,
      this.collectibles
    );

    // Advance & check collectibles
    const proj = computeProjection(this.width, this.height);
    for (const c of this.collectibles) {
      if (c.collected) continue;
      c.z -= deltaDist;

      // Turbo Auto-Magnet pulls bananas, eggplants, fish (and hummus) straight to Leroy!
      if (
        this.player.turboTimer > 0 &&
        c.kind !== 'beans' &&
        c.z < 36 &&
        c.z > -2
      ) {
        c.magnetized = true;
        c.laneX += (this.player.laneX - c.laneX) * Math.min(1, dt * 14);
        c.yWorld += (this.player.y + 0.25 - c.yWorld) * Math.min(1, dt * 12);
        c.z -= deltaDist * 0.55;
      } else if (c.magnetized) {
        c.laneX += (this.player.laneX - c.laneX) * Math.min(1, dt * 14);
      }

      if (c.z <= 2.3 && c.z >= -1.55) {
        const laneHit = Math.abs(c.laneX - this.player.laneX) < (c.magnetized ? 0.95 : 0.6);
        // Elevated mid-air fish requires jump unless pulled by Turbo magnet
        const verticalHit =
          c.magnetized || c.yWorld < 0.42 || this.player.y >= c.yWorld - 0.58;
        if (laneHit && verticalHit) {
          this.collectItem(c, proj);
        }
      }
    }
    this.collectibles = this.collectibles.filter((c) => !c.collected && c.z > -7);

    // Advance & check obstacles
    for (const o of this.obstacles) {
      o.z -= deltaDist;
      if (o.smashed) {
        o.smashTime += dt;
        continue;
      }
      if (o.z <= 1.35 && o.z >= -1.05 && Math.abs(o.lane - this.player.laneX) < 0.48) {
        if (this.player.invulnTimer > 0) {
          continue;
        }
        const clearedLow = o.kind === 'low' && this.player.y >= 0.31;
        const clearedHigh = o.kind === 'high' && this.player.isSliding;
        if (!clearedLow && !clearedHigh) {
          this.handleObstacleImpact(o, proj);
          if (this.phase !== 'playing') {
            break;
          }
        }
      }
    }
    this.obstacles = this.obstacles.filter((o) => o.z > -7.5 && (!o.smashed || o.smashTime <= 0.7));

    // Throttled HUD update
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.06) {
      this.hudEmitAccum = 0;
      this.emitHud(false);
    }
  }

  private getEffectiveSpeed(): number {
    const base = computeBaseSpeed(this.distance);
    return this.player.turboTimer > 0 ? base * 1.82 : base;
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
    this.counts[c.kind]++;

    this.comboCount++;
    this.comboTimer = COMBO_WINDOW;
    if (this.comboCount > this.maxCombo) {
      this.maxCombo = this.comboCount;
    }
    const mult = computeMultiplier(this.comboCount);
    const pos = project(proj, c.laneX, Math.max(0, c.z), c.yWorld + 0.35);

    switch (c.kind) {
      case 'banana': {
        const pts = 10 * mult;
        this.bonusScore += pts;
        this.sound.playBanana(this.comboCount);
        this.spawnBurst(pos.x, pos.y, 7, ['#facc15', '#fef08a', '#f59e0b'], 'circle');
        if (mult >= 2) {
          this.addFloatingText(`+${pts}`, pos.x, pos.y - 12, '#fef08a', '#0f2942', 0.9);
        } else {
          this.addFloatingText(`+${pts}`, pos.x, pos.y - 10, '#ffffff', '#713f12', 0.78);
        }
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
        this.sound.playFish();
        this.spawnBurst(pos.x, pos.y, 20, ['#38bdf8', '#bae6fd', '#0284c7', '#facc15'], 'drop');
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
          // Bonus turbo extension when already blazing!
          this.player.turboTimer = Math.min(TURBO_DURATION, this.player.turboTimer + 1.0);
          this.addFloatingText(`עוד טורבו! \u200E+${pts}`, pos.x, pos.y - 20, '#fef08a', '#0c4a6e', 1.1);
        }
        break;
      }
    }

    this.emitHud(true);
  }

  private activateTurbo(): void {
    this.player.turboCharge = 0;
    this.player.turboTimer = TURBO_DURATION;
    this.player.turboDuration = TURBO_DURATION;
    this.shakeMagnitude = Math.max(this.shakeMagnitude, 11);
    this.sound.playTurboStart();
    const proj = computeProjection(this.width, this.height);
    const pPos = project(proj, this.player.laneX, 0, this.player.y + 0.8);
    this.addFloatingText('טורבו שעועית!', pPos.x, pPos.y - 26, '#fef08a', '#0f2942', 1.38);
    this.spawnBurst(pPos.x, pPos.y + 30, 26, ['#22d3ee', '#fef08a', '#86efac', '#ffffff'], 'bubble');
  }

  private handleObstacleImpact(o: ObstacleEntity, proj: ReturnType<typeof computeProjection>): void {
    const pos = project(proj, o.lane, Math.max(0, o.z), 0.35);

    if (this.player.turboTimer > 0) {
      // Smash right through!
      o.smashed = true;
      o.smashTime = 0;
      o.smashVx = (Math.random() < 0.5 ? -1 : 1) * (240 + Math.random() * 140);
      o.smashVy = -320 - Math.random() * 120;
      o.smashRot = (Math.random() < 0.5 ? -1 : 1) * 7.5;
      this.obstaclesSmashed++;
      const pts = 20 * computeMultiplier(this.comboCount);
      this.bonusScore += pts;
      this.shakeMagnitude = Math.max(this.shakeMagnitude, 8);
      this.sound.playTurboSmash();
      this.spawnBurst(pos.x, pos.y, 18, ['#d98a3f', '#7c4a1d', '#fef08a', '#22d3ee'], 'rect');
      this.addFloatingText(`בום! \u200E+${pts}`, pos.x, pos.y - 24, '#fef08a', '#0f2942', 1.18);
      return;
    }

    if (this.player.hasShield) {
      // Hummus Wipe Shield absorbs hit & wipes the obstacle!
      o.smashed = true;
      o.smashTime = 0;
      o.smashVx = (o.lane <= this.player.laneX ? -1 : 1) * 260;
      o.smashVy = -340;
      o.smashRot = 6.5;
      this.obstaclesSmashed++;
      this.player.hasShield = false;
      this.player.invulnTimer = 1.0;
      this.shakeMagnitude = Math.max(this.shakeMagnitude, 14);
      this.sound.playShieldBreak();
      this.spawnBurst(pos.x, pos.y, 24, ['#fde68a', '#f59e0b', '#d98a3f', '#fffbeb'], 'rect');
      this.addFloatingText('ניגבת את המכשול!', pos.x, pos.y - 34, '#fef08a', '#78350f', 1.28);
      this.emitHud(true);
      return;
    }

    // Crash -> Game Over!
    this.triggerGameOver(pos.x, pos.y);
  }

  private triggerGameOver(fxX: number, fxY: number): void {
    this.phase = 'gameover';
    this.shakeMagnitude = 18;
    this.player.crashProgress = 0.01;
    this.spawnBurst(fxX, fxY, 26, ['#ef4444', '#f97316', '#fde047', '#d98a3f'], 'rect');
    this.addFloatingText('אופס! נתקעת!', fxX, fxY - 38, '#fecaca', '#7f1d1d', 1.26);

    const finalScore = this.getCurrentScore();
    if (finalScore > this.highScore) {
      this.highScore = finalScore;
      this.isNewHighScore = true;
      saveHighScore(this.highScore);
      this.sound.playCrash();
      setTimeout(() => {
        if (this.phase === 'gameover') {
          this.sound.playNewHighScore();
        }
      }, 420);
    } else {
      this.sound.playCrash();
    }

    this.exposeDebugHandle();
    this.emitHud(true);
  }

  private spawnDustBurst(intensity: number): void {
    const proj = computeProjection(this.width, this.height);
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

  private spawnTurboJetParticle(): void {
    const proj = computeProjection(this.width, this.height);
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
        size: shape === 'rect' ? 8 + Math.random() * 8 : 5 + Math.random() * 6,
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
    const clampedX = Math.max(76, Math.min(this.width - 76, x));
    const clampedY = Math.max(112, y);
    for (const existing of this.floatingTexts) {
      if (Math.abs(existing.x - clampedX) < 110 && Math.abs(existing.y - clampedY) < 34) {
        existing.y -= 30;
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
    renderGame(this.ctx, this.assets, {
      time: this.time,
      distance: this.distance,
      width: this.width,
      height: this.height,
      shakeX: this.shakeX,
      shakeY: this.shakeY,
      player: this.player,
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
      isNewHighScore: this.isNewHighScore,
      maxCombo: this.maxCombo,
      obstaclesSmashed: this.obstaclesSmashed,
      counts: { ...this.counts },
    };
  }

  private emitHud(force: boolean): void {
    const score = this.getCurrentScore();
    const distance = Math.floor(this.distance);
    const multiplier = computeMultiplier(this.comboCount);
    const turboActive = this.player.turboTimer > 0;
    const turboRatio = turboActive ? Math.max(0, this.player.turboTimer / this.player.turboDuration) : 0;
    const muted = this.sound.isMuted();

    const sig = `${this.phase}|${score}|${distance}|${this.highScore}|${this.comboCount}|${multiplier}|${this.player.hasShield}|${this.player.turboCharge}|${turboActive}|${turboRatio.toFixed(2)}|${muted}`;
    if (!force && sig === this.lastHudSignature) return;
    this.lastHudSignature = sig;

    this.onHudUpdate({
      phase: this.phase,
      score,
      distance,
      highScore: this.highScore,
      comboCount: this.comboCount,
      multiplier,
      hasShield: this.player.hasShield,
      turboCharge: this.player.turboCharge,
      turboActive,
      turboRemainingRatio: turboRatio,
      muted,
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
      get comboCount() {
        return engine.comboCount;
      },
      get multiplier() {
        return computeMultiplier(engine.comboCount);
      },
      get player() {
        return {
          targetLane: engine.player.targetLane,
          laneX: engine.player.laneX,
          y: engine.player.y,
          isJumping: engine.player.isJumping,
          isSliding: engine.player.isSliding,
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
        const proj = computeProjection(engine.width, engine.height);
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
      setMuted: (muted: boolean) => {
        engine.sound.setMuted(muted);
        engine.emitHud(true);
      },
    };
  }
}

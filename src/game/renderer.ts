import { drawAnimatedLeroy } from './animation';
import { GameAssets } from './assets';
import {
  OBSTACLE_FULL_HEIGHT,
  OBSTACLE_HIGH_BEAM_TOP,
  OBSTACLE_HIGH_CLEARANCE_BOTTOM,
  OBSTACLE_LOW_HEIGHT,
  OBSTACLE_RAMP_HEIGHT,
  PLAYER_STAND_HEIGHT,
} from './physicsConstants';
import { EquippedGear } from './shopCatalog';
import {
  CameraZoomMode,
  CloudEntity,
  CollectibleEntity,
  FloatingText,
  Lane,
  ObstacleEntity,
  Particle,
  PlayerState,
  RunCollectibleKind,
  SceneryBuoy,
  SeagullEntity,
} from './types';
import {
  DEFAULT_WORLD_ID,
  evaluateWorldLighting,
  InterpolatedWorldLighting,
  WorldId,
} from './worlds';

export interface Projection {
  width: number;
  height: number;
  isLandscape: boolean;
  viewportScale: number;
  cameraZoom: CameraZoomMode;
  cameraPanX: number;
  farScale: number;
  centerX: number;
  yHorizon: number;
  yPlayer: number;
  focal: number;
  zMax: number;
  trackWidthBottom: number; // track width at z=0 (player plane, scale=1.0)
  worldHeightUnit: number;
}

export interface ProjectedPoint {
  x: number;
  y: number;
  scale: number;
  t: number;
  laneWidth: number;
}

export function computeProjection(
  width: number,
  height: number,
  turboZoom = 0,
  cameraLift = 0,
  cameraZoom: CameraZoomMode = 'compact',
  cameraPanX = 0
): Projection {
  const isLandscape = width > height * 1.05;
  // Subtle 5% FOV zoom-out during Turbo/Fever keeps fast runs ultra-readable
  const zoomFactor = (cameraZoom === 'normal' ? 1.07 : 1.0) * (1 - turboZoom * 0.05);
  const farScale = 0.20;

  let yHorizon: number;
  let yPlayer: number;
  let targetBottomPierWidth: number;
  let focal: number;

  if (isLandscape) {
    const pitchShift = Math.min(14, Math.max(0, cameraLift) * 12);
    yHorizon = height * 0.28 + pitchShift;
    yPlayer = height * 0.80;
    targetBottomPierWidth = Math.min(width * 0.68, height * 1.52) * zoomFactor;
    focal = 21.5 + turboZoom * 1.2;
  } else {
    const pitchShift = Math.min(16, Math.max(0, cameraLift) * 14);
    yHorizon = height * 0.29 + pitchShift;
    yPlayer = height * 0.795;
    // Wide foreground pier taper (1.14 * W) so railings flare dramatically off bottom edges
    targetBottomPierWidth = width * 1.14 * zoomFactor;
    focal = 20.5 + turboZoom * 1.2;
  }

  const tBottom = (height - yHorizon) / Math.max(80, yPlayer - yHorizon);
  const scaleBottom = farScale + (1 - farScale) * tBottom;
  const trackWidthBottom = targetBottomPierWidth / Math.max(1, scaleBottom);

  const viewportScale = Math.max(0.58, Math.min(1.42, trackWidthBottom / 360));
  const pierSpanY = Math.max(120, yPlayer - yHorizon);
  const worldHeightUnit = Math.min(trackWidthBottom * 0.30, pierSpanY * 0.36);

  return {
    width,
    height,
    isLandscape,
    viewportScale,
    cameraZoom,
    cameraPanX,
    farScale,
    centerX: width * 0.5,
    yHorizon,
    yPlayer,
    focal,
    zMax: 112,
    trackWidthBottom,
    worldHeightUnit,
  };
}

export function project(
  proj: Projection,
  laneX: number,
  z: number,
  yWorld = 0
): ProjectedPoint {
  const clampedZ = Math.max(-7.5, z);
  const p = proj.focal / (clampedZ + proj.focal);
  const pMin = proj.focal / (proj.zMax + proj.focal);
  const t = (p - pMin) / (1 - pMin);
  const scale = proj.farScale + (1 - proj.farScale) * t;
  const trackW = proj.trackWidthBottom * scale;
  const laneWidth = trackW / 3;
  // Subtle damped horizontal camera pan shifts foreground pier naturally in 3D perspective
  const x = proj.centerX + (laneX - proj.cameraPanX) * laneWidth;
  const y =
    proj.yHorizon +
    (proj.yPlayer - proj.yHorizon) * t -
    yWorld * proj.worldHeightUnit * scale;
  return { x, y, scale, t, laneWidth };
}

export interface RenderState {
  time: number;
  distance: number;
  width: number;
  height: number;
  cameraZoom?: CameraZoomMode;
  cameraPanX?: number;
  shakeX: number;
  shakeY: number;
  turboZoom: number;
  speedRatio: number;
  feverActive: boolean;
  goldenRushActive?: boolean;
  boostExpiring?: boolean;
  beatPulse?: number;
  recordGateZ?: number | null;
  recordGateLabel?: string;
  seagullAttack?: {
    lane: number;
    z: number;
    phase: 'warning' | 'swoop';
    warningRatio: number;
  } | null;
  ghostRival?: {
    laneX: number;
    z: number;
    y: number;
    isSliding: boolean;
    label: string;
  } | null;
  player: PlayerState;
  equippedGear: EquippedGear;
  obstacles: ObstacleEntity[];
  collectibles: CollectibleEntity[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  clouds: CloudEntity[];
  seagulls: SeagullEntity[];
  buoys: SceneryBuoy[];
  isTitleDemo: boolean;
  worldId?: WorldId;
  hoverboardActive?: boolean;
  equippedHoverboard?: string;
  skyPierActive?: boolean;
  skyPierEndingSoon?: boolean;
  stormWave?: { lane: Lane; z: number; phase: 'warning' | 'surge'; warningRatio: number } | null;
  weatherParticles?: Array<{ x: number; y: number; vx: number; vy: number; size: number; kind: 'rain' | 'leaf' }>;
}

const COLLECTIBLE_GLOW: Record<RunCollectibleKind, string> = {
  hummus: 'rgba(250, 204, 21, 0.55)',
  banana: 'rgba(253, 224, 71, 0.42)',
  eggplant: 'rgba(192, 132, 252, 0.52)',
  beans: 'rgba(251, 146, 60, 0.52)',
  fish: 'rgba(56, 189, 248, 0.55)',
  coin: 'rgba(254, 240, 138, 0.65)',
  hover_hummus: 'rgba(34, 197, 94, 0.65)',
  giant_banana: 'rgba(250, 204, 21, 0.75)',
  super_magnet: 'rgba(34, 211, 238, 0.68)',
  word_letter: 'rgba(0, 212, 255, 0.72)',
};

export function renderGame(
  ctx: CanvasRenderingContext2D,
  assets: GameAssets,
  state: RenderState
): void {
  const { width, height, time, distance, player, turboZoom, speedRatio, feverActive } = state;
  const cameraLift = Math.min(1.6, player.y * 0.45);
  const proj = computeProjection(
    width,
    height,
    turboZoom,
    cameraLift,
    state.cameraZoom ?? 'compact',
    state.cameraPanX ?? 0
  );
  const lighting = evaluateWorldLighting(
    state.worldId ?? DEFAULT_WORLD_ID,
    distance,
    Boolean(state.isTitleDemo)
  );

  const pierSway = state.isTitleDemo
    ? Math.sin(time * 1.4) * 1.1
    : Math.sin(time * 2.3) * (0.9 + turboZoom * 1.2);

  ctx.save();
  ctx.translate(state.shakeX, state.shakeY);

  // 1. Sky, Sun/Moon, Stars/Aurora, Clouds, World Skyline, Seagulls
  drawSkyAndHorizon(ctx, proj, state, lighting);

  // 2. Sparkling Ocean & Water Ripples & Buoys
  drawOceanAndWaves(ctx, proj, time, distance, state.buoys, lighting);

  // 3. Wooden Fishing Pier Track & Posts (with dynamic Night LED railings & beat pulse!)
  const beatPulse = state.beatPulse ?? 0;
  ctx.save();
  ctx.translate(pierSway, 0);
  drawPierDeck(
    ctx,
    proj,
    distance,
    time,
    player.turboTimer > 0,
    feverActive || Boolean(state.goldenRushActive),
    lighting,
    beatPulse
  );

  if (state.skyPierActive) {
    drawSkyPierDeck(ctx, proj, distance, time, Boolean(state.skyPierEndingSoon));
  }

  // 4. Depth-sorted entities + Articulated Leroy at z=0
  type DrawItem = { z: number; draw: () => void };
  const drawList: DrawItem[] = [];

  if (
    typeof state.recordGateZ === 'number' &&
    state.recordGateZ > -3 &&
    state.recordGateZ < proj.zMax
  ) {
    const gateZ = state.recordGateZ;
    drawList.push({
      z: gateZ,
      draw: () =>
        drawRecordGate(ctx, proj, gateZ, state.recordGateLabel ?? '🏆 שער השיא!', time),
    });
  }

  for (const c of state.collectibles) {
    if (c.collected || c.z > proj.zMax || c.z < -6) continue;
    drawList.push({
      z: c.z,
      draw: () => drawCollectible(ctx, proj, assets, c, time, player, lighting.nightFactor),
    });
  }

  for (const o of state.obstacles) {
    if (o.z > proj.zMax || o.z < -6.5) continue;
    if (o.smashed && o.smashTime > 0.65) continue;
    drawList.push({
      z: o.z,
      draw: () => drawObstacle(ctx, proj, o, time, lighting.nightFactor),
    });
  }

  if (state.ghostRival && state.ghostRival.z > -4 && state.ghostRival.z < proj.zMax) {
    const ghost = state.ghostRival;
    drawList.push({
      z: ghost.z,
      draw: () => drawGhostRival(ctx, proj, assets, ghost, time),
    });
  }

  if (state.seagullAttack) {
    const attack = state.seagullAttack;
    drawList.push({
      z: Math.max(0.1, attack.z),
      draw: () => drawSeagullAttack(ctx, proj, attack, time),
    });
  }

  if (state.stormWave) {
    const wave = state.stormWave;
    drawList.push({
      z: Math.max(0.1, wave.z),
      draw: () => drawStormWaveAttack(ctx, proj, wave, time),
    });
  }

  drawList.push({
    z: 0,
    draw: () => {
      const ground = project(proj, player.laneX, 0, state.skyPierActive ? 3.2 : 0);
      const foot = project(proj, player.laneX, 0, player.y);
      let drawGroundY = ground.y;
      let drawFootY = foot.y;
      // Single Source of Truth: Leroy standing height = PLAYER_STAND_HEIGHT (1.35) * worldHeightUnit
      let baseHeight = PLAYER_STAND_HEIGHT * proj.worldHeightUnit * ground.scale;
      let drawScale = Math.max(0.65, baseHeight / 195);

      if (state.isTitleDemo) {
        // Showcase framing: keep Leroy 100% centered and unobstructed ABOVE the bottom CTA & dock
        const showcaseGroundY = proj.isLandscape ? proj.height * 0.72 : proj.height * 0.69;
        const lift = ground.y - foot.y;
        drawGroundY = showcaseGroundY;
        drawFootY = showcaseGroundY - lift;
        baseHeight = proj.isLandscape
          ? Math.min(proj.width * 0.23, proj.height * 0.38)
          : Math.min(proj.width * 0.44, proj.height * 0.26);
        drawScale = Math.max(0.65, baseHeight / 195);
      }

      if (state.hoverboardActive && !state.isTitleDemo) {
        drawHoverboardUnderLeroy(
          ctx,
          foot.x,
          drawFootY + 4 * drawScale,
          drawScale,
          state.equippedHoverboard ?? 'board_classic',
          time,
          player.tilt
        );
      }

      drawAnimatedLeroy(
        ctx,
        assets,
        player,
        state.equippedGear,
        foot.x,
        drawGroundY,
        drawFootY,
        baseHeight,
        drawScale,
        time,
        state.isTitleDemo
      );
    },
  });

  drawList.sort((a, b) => b.z - a.z);
  for (const entry of drawList) {
    entry.draw();
  }
  ctx.restore();

  // 5. Sleek subtle Fever Mode ("טירוף חומוס") outer edge aura
  if (feverActive) {
    const pulse = 0.1 + Math.sin(time * 8) * 0.04;
    const edgeGrad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.55,
      Math.min(width, height) * 0.44,
      width * 0.5,
      height * 0.55,
      Math.max(width, height) * 0.72
    );
    edgeGrad.addColorStop(0, 'rgba(250, 204, 21, 0)');
    edgeGrad.addColorStop(1, `rgba(250, 204, 21, ${pulse.toFixed(2)})`);
    ctx.fillStyle = edgeGrad;
    ctx.fillRect(0, 0, width, height);
  }

  // 5b. Final 0.8s boost-ending amber/red edge warning pulse
  if (state.boostExpiring) {
    const warnPulse = 0.18 + Math.abs(Math.sin(time * 16)) * 0.12;
    const warnGrad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      Math.min(width, height) * 0.38,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.72
    );
    warnGrad.addColorStop(0, 'rgba(249, 115, 22, 0)');
    warnGrad.addColorStop(1, `rgba(249, 115, 22, ${warnPulse.toFixed(2)})`);
    ctx.fillStyle = warnGrad;
    ctx.fillRect(0, 0, width, height);
  }

  // 6. Subtle outer-margin speed lines during boost / sky pier / peak speed
  if (player.turboTimer > 0 || feverActive || state.skyPierActive || (!state.isTitleDemo && speedRatio > 0.72)) {
    const intensity =
      player.turboTimer > 0 || feverActive || state.skyPierActive
        ? 0.85
        : Math.min(0.45, (speedRatio - 0.72) * 1.5);
    drawSpeedLines(ctx, width, height, time, intensity);
  }

  // 6b. Subtle dynamic cosmetic weather (capped <= 45 particles, zero shadowBlur)
  if (state.weatherParticles && state.weatherParticles.length > 0) {
    drawCosmeticWeather(ctx, state.weatherParticles);
  }

  // 7. Particles
  drawParticles(ctx, state.particles);

  // 8. Floating Hebrew callouts
  drawFloatingTexts(ctx, state.floatingTexts);

  ctx.restore();
}

function drawSkyAndHorizon(
  ctx: CanvasRenderingContext2D,
  proj: Projection,
  state: RenderState,
  lighting: InterpolatedWorldLighting
): void {
  const { width, yHorizon, isLandscape } = proj;
  const { time } = state;

  const skyGrad = ctx.createLinearGradient(0, 0, 0, yHorizon + 14);
  skyGrad.addColorStop(0, lighting.skyTop);
  skyGrad.addColorStop(0.55, lighting.skyMid);
  skyGrad.addColorStop(1, lighting.skyHorizon);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-30, -30, width + 60, yHorizon + 56);

  // Night stars & Aurora Borealis ribbons
  if (lighting.nightFactor > 0.14) {
    ctx.save();
    const isAuroraWorld = lighting.worldId === 'aurora';
    const ribbonAlpha = isAuroraWorld ? lighting.nightFactor * 0.42 : lighting.nightFactor * 0.16;

    const aurora = ctx.createLinearGradient(0, yHorizon * 0.14, width, yHorizon * 0.72);
    aurora.addColorStop(0, 'rgba(52, 211, 153, 0)');
    aurora.addColorStop(0.28, `rgba(52, 211, 153, ${ribbonAlpha.toFixed(2)})`);
    aurora.addColorStop(0.58, `rgba(0, 212, 255, ${(ribbonAlpha * 0.92).toFixed(2)})`);
    aurora.addColorStop(0.82, isAuroraWorld ? `rgba(16, 185, 129, ${(ribbonAlpha * 0.75).toFixed(2)})` : `rgba(255, 184, 0, ${(ribbonAlpha * 0.5).toFixed(2)})`);
    aurora.addColorStop(1, 'rgba(0, 212, 255, 0)');
    ctx.fillStyle = aurora;
    ctx.beginPath();
    ctx.moveTo(0, yHorizon * 0.58);
    ctx.quadraticCurveTo(
      width * 0.34,
      yHorizon * (0.16 + Math.sin(time * 0.55) * 0.08),
      width * 0.68,
      yHorizon * (0.4 + Math.cos(time * 0.45) * 0.07)
    );
    ctx.lineTo(width, yHorizon * 0.24);
    ctx.lineTo(width, yHorizon * 0.78);
    ctx.lineTo(0, yHorizon * 0.8);
    ctx.closePath();
    ctx.fill();

    if (isAuroraWorld) {
      const aurora2 = ctx.createLinearGradient(width * 0.1, yHorizon * 0.08, width * 0.9, yHorizon * 0.58);
      aurora2.addColorStop(0, 'rgba(0, 212, 255, 0)');
      aurora2.addColorStop(0.45, `rgba(110, 231, 183, ${(lighting.nightFactor * 0.26).toFixed(2)})`);
      aurora2.addColorStop(1, 'rgba(0, 212, 255, 0)');
      ctx.fillStyle = aurora2;
      ctx.beginPath();
      ctx.moveTo(0, yHorizon * 0.34);
      ctx.quadraticCurveTo(
        width * 0.5,
        yHorizon * (0.08 + Math.cos(time * 0.6) * 0.06),
        width,
        yHorizon * 0.38
      );
      ctx.lineTo(width, yHorizon * 0.56);
      ctx.lineTo(0, yHorizon * 0.54);
      ctx.closePath();
      ctx.fill();
    }

    for (let i = 0; i < 28; i++) {
      const sx = ((i * 97 + 31) % 100) * 0.01 * width;
      const sy = ((i * 53 + 11) % 82) * 0.01 * yHorizon;
      const twinkle = 0.28 + Math.abs(Math.sin(time * 2.2 + i * 1.7)) * 0.72;
      ctx.fillStyle = `rgba(224, 242, 254, ${(lighting.nightFactor * twinkle).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, i % 3 === 0 ? 1.9 : 1.15, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Sun & Moon smooth orbital arc
  const bodyR = Math.min(width, proj.height) * 0.078;
  if (lighting.sunElevation > 0.02) {
    const sunX = width * (0.14 + lighting.sunArcT * 0.72);
    const sunY = yHorizon * (0.94 - lighting.sunElevation * 0.68);

    if (lighting.nightFactor < 0.75) {
      ctx.save();
      ctx.globalAlpha = (1 - lighting.nightFactor) * 0.85 * lighting.sunElevation;
      ctx.translate(sunX, sunY);
      ctx.rotate(time * 0.05);
      ctx.fillStyle = lighting.duskFactor > 0.3 ? 'rgba(255, 184, 0, 0.13)' : 'rgba(254, 249, 195, 0.14)';
      for (let i = 0; i < 8; i++) {
        ctx.rotate((Math.PI * 2) / 8);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-bodyR * 0.28, -bodyR * 4.6);
        ctx.lineTo(bodyR * 0.28, -bodyR * 4.6);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    const sunGlow = ctx.createRadialGradient(sunX, sunY, bodyR * 0.2, sunX, sunY, bodyR * 2.6);
    sunGlow.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
    sunGlow.addColorStop(0.45, lighting.duskFactor > 0.3 ? 'rgba(255, 146, 48, 0.36)' : 'rgba(255, 184, 0, 0.28)');
    sunGlow.addColorStop(1, 'rgba(255, 184, 0, 0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, bodyR * 2.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = lighting.sunColor;
    ctx.beginPath();
    ctx.arc(sunX, sunY, bodyR * 0.68, 0, Math.PI * 2);
    ctx.fill();
  }

  if (lighting.moonElevation > 0.04) {
    const moonX = width * (isLandscape ? 0.2 : 0.24);
    const moonY = yHorizon * (0.86 - lighting.moonElevation * 0.56);
    const moonGlow = ctx.createRadialGradient(moonX, moonY, bodyR * 0.15, moonX, moonY, bodyR * 2.4);
    moonGlow.addColorStop(0, `rgba(224, 242, 254, ${(0.88 * lighting.moonElevation).toFixed(2)})`);
    moonGlow.addColorStop(0.45, `rgba(0, 212, 255, ${(0.28 * lighting.moonElevation).toFixed(2)})`);
    moonGlow.addColorStop(1, 'rgba(0, 212, 255, 0)');
    ctx.fillStyle = moonGlow;
    ctx.beginPath();
    ctx.arc(moonX, moonY, bodyR * 2.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#e2f1ff';
    ctx.beginPath();
    ctx.arc(moonX, moonY, bodyR * 0.56, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stylized atmospheric clouds
  const cloudAlpha = Math.max(0.18, 0.72 - lighting.nightFactor * 0.52);
  for (const cl of state.clouds) {
    const cx = cl.x * width - state.player.laneX * cl.scale * 8;
    const cy = cl.y * proj.height;
    const s = cl.scale * Math.min(width / 390, 1.3);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    ctx.fillStyle = lighting.duskFactor > 0.35
      ? `rgba(254, 215, 170, ${cloudAlpha.toFixed(2)})`
      : `rgba(241, 245, 249, ${cloudAlpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.moveTo(-42, 8);
    ctx.lineTo(42, 8);
    ctx.quadraticCurveTo(46, -2, 26, -4);
    ctx.quadraticCurveTo(14, -18, -4, -13);
    ctx.quadraticCurveTo(-24, -16, -32, -3);
    ctx.quadraticCurveTo(-45, -1, -42, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // World-specific horizon & skyline silhouettes
  const islandShift = -(state.cameraPanX ?? state.player.laneX * 0.22) * 16;
  drawCoastalRidge(ctx, width * 0.14 + islandShift, yHorizon + 2, width * 0.28, yHorizon * 0.22, lighting.skylineFar, lighting.nightFactor, lighting.worldId === 'aurora');
  drawCoastalRidge(ctx, width * 0.86 + islandShift, yHorizon + 2, width * 0.30, yHorizon * 0.26, lighting.skylineNear, lighting.nightFactor, lighting.worldId === 'aurora');

  // Palms on Mediterranean & Tropical worlds
  if (lighting.worldId === 'mediterranean' || lighting.worldId === 'tropical') {
    ctx.save();
    const palmColor = lighting.nightFactor > 0.35 ? 'rgba(15, 23, 42, 0.9)' : 'rgba(13, 52, 62, 0.65)';
    ctx.strokeStyle = palmColor;
    ctx.fillStyle = palmColor;
    const palms =
      lighting.worldId === 'tropical'
        ? [
            [width * 0.07 + islandShift, yHorizon - 4, 24, 1],
            [width * 0.14 + islandShift, yHorizon - 6, 20, -1],
            [width * 0.22 + islandShift, yHorizon - 4, 16, 1],
            [width * 0.82 + islandShift, yHorizon - 4, 21, -1],
            [width * 0.89 + islandShift, yHorizon - 5, 17, 1],
          ]
        : [
            [width * 0.08 + islandShift, yHorizon - 4, 22, 1],
            [width * 0.15 + islandShift, yHorizon - 6, 17, -1],
            [width * 0.22 + islandShift, yHorizon - 3, 14, 1],
          ];
    for (const [px, py, ph, lean] of palms) {
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.quadraticCurveTo(px + lean * 4, py - ph * 0.55, px + lean * 6, py - ph);
      ctx.stroke();
      const tx = px + lean * 6;
      const ty = py - ph;
      for (let f = -2; f <= 2; f++) {
        const ang = -Math.PI * 0.5 + f * 0.52;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.quadraticCurveTo(
          tx + Math.cos(ang) * 7,
          ty + Math.sin(ang) * 5 - 2,
          tx + Math.cos(ang) * 12,
          ty + Math.sin(ang) * 8 + 3
        );
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Skyline towers for Cyber, Luxury, and Mediterranean
  if (lighting.worldId !== 'aurora') {
    ctx.save();
    const marinaX = width * (lighting.worldId === 'cyber' ? 0.5 : 0.74) + islandShift * 1.1;
    ctx.fillStyle = lighting.skylineNear;
    const towers =
      lighting.worldId === 'cyber'
        ? [
            [-95, 22, 12],
            [-72, 34, 14],
            [-45, 18, 10],
            [42, 26, 12],
            [62, 38, 15],
            [84, 21, 11],
          ]
        : lighting.worldId === 'luxury'
          ? [
              [-36, 26, 11],
              [-20, 36, 12],
              [-4, 28, 10],
              [12, 32, 11],
              [28, 20, 9],
            ]
          : [
              [-18, 16, 8],
              [-8, 24, 9],
              [3, 19, 8],
              [13, 13, 7],
            ];
    for (const [dx, th, tw] of towers) {
      ctx.fillRect(marinaX + dx, yHorizon - th, tw, th);
      if (lighting.nightFactor > 0.25 || lighting.worldId === 'cyber') {
        ctx.fillStyle = lighting.windowGlow;
        const rows = Math.max(1, Math.floor(th / 7));
        for (let r = 0; r < rows; r++) {
          ctx.fillRect(marinaX + dx + 2, yHorizon - th + 3 + r * 6, Math.max(2, tw - 4), 2);
        }
        ctx.fillStyle = lighting.skylineNear;
      }
    }
    ctx.restore();
  }

  // Lighthouse (Mediterranean & Arctic Aurora)
  if (lighting.worldId === 'mediterranean' || lighting.worldId === 'aurora') {
    const lhX = width * 0.85 + islandShift;
    const lhY = yHorizon - yHorizon * 0.12;
    ctx.save();
    ctx.fillStyle = lighting.worldId === 'aurora' ? '#cbd5e1' : '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(lhX - 4, lhY);
    ctx.lineTo(lhX - 2.5, lhY - 20);
    ctx.lineTo(lhX + 2.5, lhY - 20);
    ctx.lineTo(lhX + 4, lhY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = lighting.worldId === 'aurora' ? '#0ea5e9' : '#ff3b5c';
    ctx.fillRect(lhX - 3, lhY - 14, 6, 4);
    ctx.fillStyle = '#0b0f17';
    ctx.fillRect(lhX - 3.5, lhY - 23, 7, 3);

    const beamAlpha = lighting.nightFactor > 0.2 ? 0.26 * lighting.nightFactor : 0.1;
    const beamAngle = Math.sin(time * 0.9) * 0.35;
    ctx.translate(lhX, lhY - 21);
    ctx.rotate(beamAngle);
    const beamGrad = ctx.createLinearGradient(0, 0, -width * 0.18, -14);
    beamGrad.addColorStop(0, `rgba(255, 184, 0, ${(beamAlpha * 1.6).toFixed(2)})`);
    beamGrad.addColorStop(1, 'rgba(255, 184, 0, 0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-width * 0.18, -22);
    ctx.lineTo(-width * 0.18, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Coastal sailboats / yachts gliding across horizon
  const boatPositions = isLandscape ? [0.24, 0.72] : [0.28];
  for (let i = 0; i < boatPositions.length; i++) {
    const bx = ((boatPositions[i] + time * (0.008 + i * 0.004)) % 1.0) * width + islandShift * 0.5;
    const by = yHorizon + 1;
    ctx.save();
    if (lighting.worldId === 'luxury') {
      // Sleek luxury yacht silhouette
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(bx - 13, by - 2);
      ctx.lineTo(bx + 15, by - 2);
      ctx.lineTo(bx + 11, by + 3);
      ctx.lineTo(bx - 10, by + 3);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = lighting.nightFactor > 0.35 ? '#ffb800' : '#0284c7';
      ctx.fillRect(bx - 6, by - 6, 12, 4);
    } else {
      ctx.fillStyle = lighting.nightFactor > 0.4 ? 'rgba(148, 163, 184, 0.55)' : '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(bx, by - 14);
      ctx.lineTo(bx + 9, by - 3);
      ctx.lineTo(bx, by - 3);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#0f2942';
      ctx.beginPath();
      ctx.moveTo(bx - 7, by - 2);
      ctx.lineTo(bx + 10, by - 2);
      ctx.lineTo(bx + 7, by + 2);
      ctx.lineTo(bx - 4, by + 2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Soft atmospheric horizon haze blend
  const haze = ctx.createLinearGradient(0, yHorizon - 18, 0, yHorizon + 10);
  haze.addColorStop(0, 'rgba(255, 255, 255, 0)');
  haze.addColorStop(0.55, lighting.nightFactor > 0.4 ? 'rgba(0, 212, 255, 0.14)' : 'rgba(255, 255, 255, 0.22)');
  haze.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, yHorizon - 18, width, 28);

  // Distant seabirds (fade out at deep night)
  if (lighting.nightFactor < 0.8) {
    ctx.strokeStyle = lighting.nightFactor > 0.4 ? 'rgba(224,242,254,0.55)' : '#0f2942';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    for (const g of state.seagulls) {
      const gx = g.x * width - state.player.laneX * 11 * g.scale;
      const gy = g.y * proj.height;
      const flap = Math.sin(time * 6.5 + g.wingPhase) * 4.5;
      const gs = g.scale * 9.5;
      ctx.beginPath();
      ctx.moveTo(gx - gs, gy + flap);
      ctx.quadraticCurveTo(gx - gs * 0.4, gy - 3.5 + flap * 0.4, gx, gy);
      ctx.quadraticCurveTo(gx + gs * 0.4, gy - 3.5 + flap * 0.4, gx + gs, gy + flap);
      ctx.stroke();
    }
  }
}

function drawCoastalRidge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  w: number,
  h: number,
  color: string,
  nightFactor: number,
  isGlacier = false
): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.55, baseY);
  ctx.lineTo(cx - w * 0.24, baseY - h * (isGlacier ? 1.15 : 0.88));
  ctx.lineTo(cx - w * 0.02, baseY - h * 0.56);
  ctx.lineTo(cx + w * 0.24, baseY - h * (isGlacier ? 1.32 : 1.05));
  ctx.lineTo(cx + w * 0.55, baseY);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = nightFactor > 0.4 ? 'rgba(0, 212, 255, 0.35)' : 'rgba(253, 230, 138, 0.72)';
  ctx.fillRect(cx - w * 0.48, baseY - 2, w * 0.96, 2);
}

function drawOceanAndWaves(
  ctx: CanvasRenderingContext2D,
  proj: Projection,
  time: number,
  distance: number,
  buoys: SceneryBuoy[],
  lighting: InterpolatedWorldLighting
): void {
  const { width, height, yHorizon } = proj;

  const oceanGrad = ctx.createLinearGradient(0, yHorizon, 0, height);
  oceanGrad.addColorStop(0, lighting.seaTop);
  oceanGrad.addColorStop(0.28, lighting.seaMid);
  oceanGrad.addColorStop(1, lighting.seaDeep);
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(-30, yHorizon, width + 60, height - yHorizon + 40);

  ctx.fillStyle = lighting.nightFactor > 0.4 ? 'rgba(34, 211, 238, 0.75)' : 'rgba(255, 255, 255, 0.55)';
  ctx.fillRect(-20, yHorizon, width + 40, 2);

  // Perspective wave crests (including wide outer flanks in Landscape!)
  const waveSpacing = 9;
  const offset = distance % waveSpacing;
  const waveOffsets = proj.isLandscape ? [-2.25, 2.25, -3.7, 3.7] : [-2.25, 2.25];
  const isBioTropical = lighting.worldId === 'tropical' && lighting.nightFactor > 0.35;
  for (let i = 0; i < 12; i++) {
    const z = i * waveSpacing - offset + 2;
    if (z <= 0 || z > proj.zMax) continue;
    const p = project(proj, 0, z, 0);
    const s = p.scale * proj.viewportScale;
    const alpha = Math.min(0.55, p.t * (isBioTropical ? 0.65 : 0.48));
    ctx.strokeStyle = isBioTropical
      ? `rgba(45, 212, 191, ${alpha})`
      : lighting.nightFactor > 0.45
        ? `rgba(0, 212, 255, ${alpha})`
        : `rgba(224, 242, 254, ${alpha})`;
    ctx.lineWidth = Math.max(1, s * 2.8);
    const crestW = (26 + p.scale * 52) * proj.viewportScale;
    const shimmer = Math.sin(time * 3.1 + i * 1.4) * 14 * s;

    for (let wIdx = 0; wIdx < waveOffsets.length; wIdx++) {
      const laneMult = waveOffsets[wIdx];
      const wx = p.x + p.laneWidth * laneMult + (laneMult < 0 ? shimmer : -shimmer);
      ctx.beginPath();
      ctx.moveTo(wx - crestW * 0.5, p.y);
      ctx.quadraticCurveTo(wx, p.y - 4 * s, wx + crestW * 0.5, p.y);
      ctx.stroke();
    }
  }

  // Soft rounded sun/moon/bioluminescent shimmer ovals
  for (let i = 0; i < 14; i++) {
    const t = i / 13;
    const sy = yHorizon + 8 + t * (height - yHorizon) * 0.44;
    const sx = width * (proj.isLandscape ? 0.18 : 0.22) + Math.sin(time * 2.6 + i * 2.1) * (10 + t * 28);
    const sw = 10 + t * 28 + Math.sin(time * 5 + i) * 5;
    const sh = 2 + t * 2.2;
    ctx.fillStyle = isBioTropical
      ? `rgba(45, 212, 191, ${(0.4 + (1 - t) * 0.35).toFixed(2)})`
      : lighting.nightFactor > 0.45
        ? `rgba(0, 212, 255, ${(0.35 + (1 - t) * 0.3).toFixed(2)})`
        : lighting.duskFactor > 0.4
          ? `rgba(255, 184, 0, ${(0.42 + (1 - t) * 0.28).toFixed(2)})`
          : `rgba(254, 249, 195, ${(0.42 + (1 - t) * 0.28).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(sx, sy, sw * 0.5, sh * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Animated water ripple rings flanking the pier
  for (let i = 0; i < 6; i++) {
    const z = ((i * 19 - distance) % 108 + 108) % 108;
    if (z < 2 || z > 95) continue;
    const ripplePhase = (time * 1.1 + i * 0.37) % 1;
    for (const side of [-1, 1] as const) {
      const rp = project(proj, side * 1.88, z, 0);
      const rs = rp.scale * proj.viewportScale;
      ctx.strokeStyle = isBioTropical
        ? `rgba(45, 212, 191, ${(1 - ripplePhase) * 0.52})`
        : `rgba(186, 230, 253, ${(1 - ripplePhase) * 0.42})`;
      ctx.lineWidth = Math.max(1, 2 * rs);
      ctx.beginPath();
      ctx.ellipse(
        rp.x,
        rp.y + 8 * rs,
        (15 + ripplePhase * 30) * rs,
        (4.5 + ripplePhase * 9) * rs,
        0,
        0,
        Math.PI * 2
      );
      ctx.stroke();
    }
  }

  // Bobbing ocean buoys
  for (const buoy of buoys) {
    if (buoy.z <= -3 || buoy.z > proj.zMax - 4) continue;
    const laneOffset = proj.isLandscape ? buoy.side * 2.85 : buoy.side * 2.38;
    const p = project(proj, laneOffset, buoy.z, 0);
    const s = p.scale * proj.viewportScale;
    const bob = Math.sin(time * 4.2 + buoy.bobPhase) * 4.5 * s;
    ctx.save();
    ctx.translate(p.x, p.y + bob);

    ctx.strokeStyle = 'rgba(224, 242, 254, 0.65)';
    ctx.lineWidth = Math.max(1, 1.8 * s);
    ctx.beginPath();
    ctx.ellipse(0, 4 * s, 19 * s, 5.5 * s, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = buoy.color;
    ctx.strokeStyle = '#0f2942';
    ctx.lineWidth = Math.max(1, 1.8 * s);
    ctx.beginPath();
    ctx.moveTo(-11 * s, 4 * s);
    ctx.lineTo(-7.5 * s, -20 * s);
    ctx.lineTo(7.5 * s, -20 * s);
    ctx.lineTo(11 * s, 4 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-9.5 * s, -11 * s, 19 * s, 5.5 * s);

    ctx.fillStyle = '#ffb800';
    ctx.beginPath();
    ctx.arc(0, -23 * s, 4.2 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawPierDeck(
  ctx: CanvasRenderingContext2D,
  proj: Projection,
  distance: number,
  time: number,
  turboActive: boolean,
  feverActive: boolean,
  lighting: InterpolatedWorldLighting,
  beatPulse = 0
): void {
  const farLeft = project(proj, -1.5, proj.zMax, 0);
  const farRight = project(proj, 1.5, proj.zMax, 0);
  const nearLeft = project(proj, -1.5, -9, 0);
  const nearRight = project(proj, 1.5, -9, 0);

  // Pier drop shadow over ocean
  ctx.fillStyle = lighting.nightFactor > 0.35 ? 'rgba(2, 6, 23, 0.64)' : 'rgba(7, 35, 62, 0.45)';
  ctx.beginPath();
  ctx.moveTo(farLeft.x - 10, farLeft.y);
  ctx.lineTo(farRight.x + 10, farRight.y);
  ctx.lineTo(nearRight.x + 30 * proj.viewportScale, Math.max(nearRight.y + 16, proj.height + 40));
  ctx.lineTo(nearLeft.x - 30 * proj.viewportScale, Math.max(nearLeft.y + 16, proj.height + 40));
  ctx.closePath();
  ctx.fill();

  const deckGrad = ctx.createLinearGradient(0, proj.yHorizon, 0, proj.height);
  deckGrad.addColorStop(0, lighting.pierPlankB);
  deckGrad.addColorStop(0.5, lighting.pierPlankA);
  deckGrad.addColorStop(1, lighting.pierPlankB);
  ctx.fillStyle = deckGrad;
  ctx.beginPath();
  ctx.moveTo(farLeft.x, farLeft.y);
  ctx.lineTo(farRight.x, farRight.y);
  ctx.lineTo(nearRight.x, Math.max(nearRight.y, proj.height + 40));
  ctx.lineTo(nearLeft.x, Math.max(nearLeft.y, proj.height + 40));
  ctx.closePath();
  ctx.fill();

  // Perspective planks extending past the full bottom edge
  const plankLen = 2.6;
  const startIndex = Math.floor((distance - 9.5) / plankLen);
  const endIndex = startIndex + Math.ceil((proj.zMax + 10) / plankLen) + 2;

  for (let i = startIndex; i < endIndex; i++) {
    const z0 = i * plankLen - distance;
    const z1 = (i + 1) * plankLen - distance;
    if (z1 <= -9 || z0 >= proj.zMax) continue;

    const lz0 = project(proj, -1.5, Math.max(-9, z0), 0);
    const rz0 = project(proj, 1.5, Math.max(-9, z0), 0);
    const lz1 = project(proj, -1.5, Math.min(proj.zMax, z1), 0);
    const rz1 = project(proj, 1.5, Math.min(proj.zMax, z1), 0);

    const tone =
      lighting.nightFactor > 0.35
        ? i % 2 === 0
          ? 'rgba(0, 212, 255, 0.06)'
          : 'rgba(11, 15, 23, 0.22)'
        : i % 2 === 0
          ? 'rgba(255, 255, 255, 0.08)'
          : 'rgba(15, 23, 42, 0.09)';
    ctx.fillStyle = tone;
    ctx.beginPath();
    ctx.moveTo(lz1.x, lz1.y);
    ctx.lineTo(rz1.x, rz1.y);
    ctx.lineTo(rz0.x, rz0.y);
    ctx.lineTo(lz0.x, lz0.y);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = lighting.nightFactor > 0.35 ? 'rgba(11, 15, 23, 0.62)' : 'rgba(62, 33, 12, 0.38)';
    ctx.lineWidth = Math.max(1, lz0.scale * 2.0 * proj.viewportScale);
    ctx.beginPath();
    ctx.moveTo(lz0.x, lz0.y);
    ctx.lineTo(rz0.x, rz0.y);
    ctx.stroke();
  }

  // Painted luminous 100m / 500m distance floor markers directly on the pier planks
  const firstMarker = Math.max(100, Math.floor(distance / 100) * 100);
  for (let m = firstMarker; m <= distance + proj.zMax; m += 100) {
    const mz = m - distance;
    if (mz < 1 || mz > proj.zMax - 4) continue;
    const isMajor = m % 500 === 0;
    const ml = project(proj, -1.42, mz, 0);
    const mr = project(proj, 1.42, mz, 0);
    const mc = project(proj, 0, mz, 0);
    const ms = mc.scale * proj.viewportScale;
    ctx.save();
    ctx.strokeStyle = isMajor ? 'rgba(255, 184, 0, 0.68)' : 'rgba(0, 212, 255, 0.42)';
    ctx.lineWidth = Math.max(1.5, (isMajor ? 4.5 : 2.5) * ms);
    ctx.beginPath();
    ctx.moveTo(ml.x, ml.y);
    ctx.lineTo(mr.x, mr.y);
    ctx.stroke();
    if (ms > 0.34) {
      ctx.fillStyle = isMajor ? 'rgba(255, 214, 102, 0.92)' : 'rgba(165, 243, 252, 0.82)';
      ctx.font = `900 ${Math.max(9, Math.round((isMajor ? 15 : 12) * ms))}px Rubik, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${m}m`, mc.x, mc.y - 9 * ms);
    }
    ctx.restore();
  }

  if (turboActive || feverActive) {
    const sheen = ctx.createLinearGradient(0, proj.yHorizon, 0, proj.height);
    sheen.addColorStop(0, feverActive ? 'rgba(255, 184, 0, 0.08)' : 'rgba(0, 212, 255, 0.08)');
    sheen.addColorStop(1, feverActive ? 'rgba(0, 212, 255, 0.1)' : 'rgba(255, 184, 0, 0.09)');
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.moveTo(farLeft.x, farLeft.y);
    ctx.lineTo(farRight.x, farRight.y);
    ctx.lineTo(nearRight.x, nearRight.y);
    ctx.lineTo(nearLeft.x, nearLeft.y);
    ctx.closePath();
    ctx.fill();
  }

  // High-contrast luminous lane-guide strips (automatically brighten at Dusk/Night!)
  const [lr, lg, lb] = lighting.laneLineRgb;
  const nearLaneAlpha = Math.min(0.88, 0.44 + lighting.nightFactor * 0.4);
  for (const laneEdge of [-0.5, 0.5]) {
    const f = project(proj, laneEdge, proj.zMax, 0);
    const n = project(proj, laneEdge, -7.2, 0);
    const guideGrad = ctx.createLinearGradient(f.x, f.y, n.x, n.y);
    if (feverActive) {
      guideGrad.addColorStop(0, 'rgba(255, 184, 0, 0.16)');
      guideGrad.addColorStop(1, 'rgba(255, 184, 0, 0.78)');
    } else if (turboActive) {
      guideGrad.addColorStop(0, 'rgba(0, 212, 255, 0.16)');
      guideGrad.addColorStop(1, 'rgba(0, 212, 255, 0.78)');
    } else {
      guideGrad.addColorStop(0, `rgba(${lr}, ${lg}, ${lb}, ${(nearLaneAlpha * 0.25).toFixed(2)})`);
      guideGrad.addColorStop(1, `rgba(${lr}, ${lg}, ${lb}, ${nearLaneAlpha.toFixed(2)})`);
    }
    ctx.strokeStyle = guideGrad;
    ctx.lineWidth = Math.max(1.8, proj.trackWidthBottom * (0.0085 + lighting.nightFactor * 0.003));
    ctx.beginPath();
    ctx.moveTo(f.x, f.y);
    ctx.lineTo(n.x, n.y);
    ctx.stroke();
  }

  // Pier side railings + crisp luminous LED strips at Dusk/Night
  const [rr, rg, rb] = lighting.railLedRgb;
  for (const side of [-1, 1] as const) {
    const f = project(proj, side * 1.5, proj.zMax, 0);
    const n = project(proj, side * 1.5, -7.2, 0);
    ctx.strokeStyle = lighting.nightFactor > 0.35 ? '#131a26' : lighting.pierEdge;
    ctx.lineWidth = Math.max(4, proj.trackWidthBottom * 0.024);
    ctx.beginPath();
    ctx.moveTo(f.x, f.y);
    ctx.lineTo(n.x, n.y);
    ctx.stroke();

    const ledAlpha = Math.min(0.98, 0.35 + lighting.nightFactor * 0.6 + (feverActive ? 0.35 : 0) + beatPulse * 0.25);
    ctx.strokeStyle = feverActive
      ? `rgba(255, 184, 0, ${ledAlpha.toFixed(2)})`
      : `rgba(${rr}, ${rg}, ${rb}, ${ledAlpha.toFixed(2)})`;
    ctx.lineWidth = Math.max(1.8, proj.trackWidthBottom * (0.0075 + lighting.nightFactor * 0.0035));
    ctx.beginPath();
    ctx.moveTo(f.x, f.y - 1);
    ctx.lineTo(n.x, n.y - 2);
    ctx.stroke();
  }

  // Scrolling pier posts & cables
  const postSpacing = 12;
  const firstPost = Math.floor((distance - 7) / postSpacing);
  const lastPost = firstPost + Math.ceil((proj.zMax + 8) / postSpacing) + 1;
  const ropeBounce = Math.sin(time * 3.6) * 3.0;

  for (let i = lastPost; i >= firstPost; i--) {
    const z = i * postSpacing - distance;
    if (z <= -7.2 || z >= proj.zMax) continue;

    const nextZ = (i + 1) * postSpacing - distance;

    for (const side of [-1, 1] as const) {
      const p = project(proj, side * 1.56, z, 0);
      const s = p.scale * proj.viewportScale;
      const postW = 16 * s;
      const postH = 56 * s;

      if (nextZ < proj.zMax) {
        const pNext = project(proj, side * 1.56, nextZ, 0);
        const sNext = pNext.scale * proj.viewportScale;
        const midX = (p.x + pNext.x) * 0.5;
        const midY =
          (p.y - postH * 0.72 + pNext.y - 56 * sNext * 0.72) * 0.5 + (14 + ropeBounce) * s;
        ctx.strokeStyle =
          lighting.nightFactor > 0.35
            ? `rgba(${rr}, ${rg}, ${rb}, 0.52)`
            : '#e2e8f0';
        ctx.lineWidth = Math.max(1, 4.2 * s);
        ctx.beginPath();
        ctx.moveTo(pNext.x, pNext.y - 56 * sNext * 0.72);
        ctx.quadraticCurveTo(midX, midY, p.x, p.y - postH * 0.72);
        ctx.stroke();
      }

      ctx.fillStyle = lighting.nightFactor > 0.35 ? '#1e293b' : '#6c3c16';
      ctx.strokeStyle = '#0b0f17';
      ctx.lineWidth = Math.max(1, 2.0 * s);
      ctx.beginPath();
      ctx.roundRect(p.x - postW / 2, p.y - postH, postW, postH + 7 * s, 3.5 * s);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = lighting.nightFactor > 0.35 ? `rgb(${rr}, ${rg}, ${rb})` : '#ffb800';
      ctx.fillRect(p.x - postW * 0.55, p.y - postH * 0.76, postW * 1.1, 5.5 * s);

      if (lighting.nightFactor > 0.2 || beatPulse > 0.15) {
        const lampGlow = (0.45 + 0.32 * Math.sin(time * 5 + i)) * lighting.nightFactor + beatPulse * 0.45;
        const lampColor =
          i % 2 === 0
            ? `rgba(${rr}, ${rg}, ${rb}, ${Math.min(0.95, lampGlow)})`
            : `rgba(255, 184, 0, ${Math.min(0.95, lampGlow)})`;
        ctx.save();
        ctx.fillStyle = lampColor;
        ctx.beginPath();
        ctx.arc(p.x, p.y - postH - 3 * s, (9 + beatPulse * 4.5) * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = i % 2 === 0 ? `rgb(${rr}, ${rg}, ${rb})` : '#fef08a';
        ctx.beginPath();
        ctx.arc(p.x, p.y - postH - 3 * s, 3.6 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }
}

function drawRecordGate(
  ctx: CanvasRenderingContext2D,
  proj: Projection,
  z: number,
  label: string,
  time: number
): void {
  const left = project(proj, -1.48, z, 0);
  const right = project(proj, 1.48, z, 0);
  const topLeft = project(proj, -1.48, z, 2.05);
  const topRight = project(proj, 1.48, z, 2.05);
  const s = left.scale;
  const pulse = 0.75 + 0.25 * Math.sin(time * 7);

  ctx.save();
  // Glowing neon archway pillars
  ctx.strokeStyle = `rgba(34, 211, 238, ${pulse})`;
  ctx.lineWidth = Math.max(3, 12 * s);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(left.x, left.y);
  ctx.lineTo(topLeft.x, topLeft.y);
  ctx.lineTo(topRight.x, topRight.y);
  ctx.lineTo(right.x, right.y);
  ctx.stroke();

  // Inner gold highlight
  ctx.strokeStyle = `rgba(250, 204, 21, ${0.88 * pulse})`;
  ctx.lineWidth = Math.max(1.5, 4.5 * s);
  ctx.stroke();

  // Banner pill at top of archway
  const midX = (topLeft.x + topRight.x) * 0.5;
  const midY = (topLeft.y + topRight.y) * 0.5;
  const bannerW = Math.max(96, Math.abs(topRight.x - topLeft.x) * 0.74);
  const bannerH = Math.max(22, 34 * s);

  ctx.fillStyle = 'rgba(8, 17, 34, 0.9)';
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = Math.max(1.5, 2.5 * s);
  ctx.beginPath();
  ctx.roundRect(midX - bannerW / 2, midY - bannerH / 2, bannerW, bannerH, 10 * s);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fef08a';
  ctx.font = `900 ${Math.max(10, Math.round(16 * s))}px Rubik, Heebo, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, midX, midY);
  ctx.restore();
}

function drawCollectible(
  ctx: CanvasRenderingContext2D,
  proj: Projection,
  assets: GameAssets,
  c: CollectibleEntity,
  time: number,
  player: PlayerState,
  nightFactor = 0
): void {
  const isAerial = c.yWorld >= 0.72;
  const isAerialFish = c.kind === 'fish' && isAerial;
  const bob = isAerialFish
    ? Math.sin(time * 6.4 + c.bobPhase) * 0.11
    : Math.sin(time * 5.0 + c.bobPhase) * (isAerial ? 0.08 : 0.045);

  const ground = project(proj, c.laneX, c.z, 0);
  const pos = project(proj, c.laneX, c.z, c.yWorld + bob);
  const s = pos.scale * proj.viewportScale;
  const gScale = ground.scale * proj.viewportScale;
  const isCoin = c.kind === 'coin';
  const iconSize = (isCoin ? 46 : c.kind === 'banana' ? 56 : 64) * s * (c.isGolden ? 1.12 : 1) * (1 + nightFactor * 0.06);

  // 1. Detached ground shadow firmly anchored on the pier planks directly beneath the item
  if (isAerial) {
    const altFactor = Math.max(0.36, 1 - c.yWorld * 0.26);
    const rx = 22 * gScale * altFactor;
    const ry = 7.5 * gScale * altFactor;
    // Soft outer penumbra + crisp core anchor
    ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
    ctx.beginPath();
    ctx.ellipse(ground.x, ground.y, rx * 1.25, ry * 1.25, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(15, 23, 42, 0.44)';
    ctx.beginPath();
    ctx.ellipse(ground.x, ground.y, rx * 0.78, ry * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();

    // Expanding target ripple on pier planks beneath aerial fish
    if (isAerialFish) {
      const pulse = (time * 1.7 + c.bobPhase) % 1;
      ctx.strokeStyle = c.isGolden
        ? `rgba(250, 204, 21, ${((1 - pulse) * 0.78).toFixed(2)})`
        : `rgba(56, 189, 248, ${((1 - pulse) * 0.82).toFixed(2)})`;
      ctx.lineWidth = Math.max(1.2, 2.2 * gScale);
      ctx.beginPath();
      ctx.ellipse(
        ground.x,
        ground.y,
        (13 + pulse * 22) * gScale,
        (4.2 + pulse * 8.0) * gScale,
        0,
        0,
        Math.PI * 2
      );
      ctx.stroke();
    }

    // 2. Vertical elevation tether + light column + rising ▲ air chevrons (shadow -> hovering item)
    const topY = pos.y - iconSize * 0.04;
    const botY = ground.y - 2 * gScale;
    const span = botY - topY;
    if (span > 8 * s) {
      const colGrad = ctx.createLinearGradient(ground.x, botY, pos.x, topY);
      if (c.isGolden) {
        colGrad.addColorStop(0, 'rgba(250, 204, 21, 0.05)');
        colGrad.addColorStop(1, 'rgba(250, 204, 21, 0.22)');
      } else {
        colGrad.addColorStop(0, 'rgba(56, 189, 248, 0.05)');
        colGrad.addColorStop(1, 'rgba(56, 189, 248, 0.2)');
      }
      ctx.save();
      ctx.strokeStyle = colGrad;
      ctx.lineWidth = Math.max(3, 8.5 * s);
      ctx.beginPath();
      ctx.moveTo(ground.x, botY);
      ctx.lineTo(pos.x, topY);
      ctx.stroke();

      // Animated rising dotted glow line
      ctx.strokeStyle = c.isGolden
        ? 'rgba(254, 240, 138, 0.68)'
        : 'rgba(125, 211, 252, 0.68)';
      ctx.lineWidth = Math.max(1.4, 2.4 * s);
      ctx.setLineDash([5 * s, 5 * s]);
      ctx.lineDashOffset = time * 28 * s;
      ctx.beginPath();
      ctx.moveTo(ground.x, botY);
      ctx.lineTo(pos.x, topY);
      ctx.stroke();
      ctx.setLineDash([]);

      // 3 rising ▲ air chevrons connecting ground shadow upward to the hovering fish
      if (isAerialFish && s > 0.25) {
        const chevW = 6 * s;
        ctx.lineWidth = Math.max(1.2, 2.0 * s);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 0; i < 3; i++) {
          const p = (time * 1.15 + i * 0.33 + c.bobPhase) % 1;
          const cy = botY - p * span;
          const alpha = Math.sin(p * Math.PI) * 0.85;
          ctx.strokeStyle = c.isGolden
            ? `rgba(254, 240, 138, ${alpha.toFixed(2)})`
            : `rgba(186, 230, 253, ${alpha.toFixed(2)})`;
          ctx.beginPath();
          ctx.moveTo(pos.x - chevW, cy + chevW * 0.65);
          ctx.lineTo(pos.x, cy - chevW * 0.45);
          ctx.lineTo(pos.x + chevW, cy + chevW * 0.65);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  } else {
    // Tight grounded contact shadow directly beneath ground-level items (shrinks & fades when magnetized upward!)
    const liftShrink = c.magnetized ? Math.max(0.22, 1 - c.yWorld * 0.48) : 1;
    const shadowAlpha = c.magnetized ? Math.max(0.12, 0.42 - c.yWorld * 0.18) : 0.42;
    ctx.fillStyle = `rgba(15, 23, 42, ${shadowAlpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(ground.x, ground.y, 19 * gScale * liftShrink, 6.2 * gScale * liftShrink, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sleek 2-3 fading golden/aqua magnetic streak trail points + curved energy beam
  if (c.magnetized) {
    if (c.magnetTrail && c.magnetTrail.length > 0) {
      ctx.save();
      const trailColor =
        player.magnetTimer > 0 ? '34, 211, 238' : '255, 184, 0';
      c.magnetTrail.forEach((pt, idx) => {
        const tp = project(proj, pt.laneX, pt.z, pt.yWorld);
        const alpha = Math.max(0.12, 0.55 - idx * 0.18);
        const rad = Math.max(2.2, (8 - idx * 2) * tp.scale * proj.viewportScale);
        ctx.fillStyle = `rgba(${trailColor}, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(tp.x, tp.y - iconSize * 0.18, rad, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }
    if (player.turboTimer > 0 || player.magnetTimer > 0) {
      const pPos = project(proj, player.laneX, 0, player.y + (player.isSliding ? 0.30 : 0.72));
      const midX = (pos.x + pPos.x) * 0.5;
      const midY = Math.min(pos.y, pPos.y) - 24 * s;
      ctx.save();
      ctx.strokeStyle =
        player.turboTimer > 0 ? 'rgba(250, 204, 21, 0.52)' : 'rgba(34, 211, 238, 0.58)';
      ctx.lineWidth = Math.max(1.4, 2.8 * s);
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(pos.x, pos.y - iconSize * 0.36);
      ctx.quadraticCurveTo(midX, midY, pPos.x, pPos.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  // Subtle radial glow halo (blue-gold dual halo for aerial fish!)
  const itemCy = pos.y - iconSize * 0.36;
  const glowR = iconSize * (isAerialFish ? 0.88 : 0.68);
  const glow = ctx.createRadialGradient(pos.x, itemCy, 2, pos.x, itemCy, glowR);
  if (c.isGolden) {
    glow.addColorStop(0, 'rgba(254, 240, 138, 0.88)');
    glow.addColorStop(0.55, 'rgba(250, 204, 21, 0.32)');
    glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  } else if (isAerialFish) {
    glow.addColorStop(0, 'rgba(186, 230, 253, 0.68)');
    glow.addColorStop(0.45, 'rgba(56, 189, 248, 0.34)');
    glow.addColorStop(0.78, 'rgba(250, 204, 21, 0.24)');
    glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  } else {
    glow.addColorStop(0, COLLECTIBLE_GLOW[c.kind]);
    glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  }
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(pos.x, itemCy, glowR, 0, Math.PI * 2);
  ctx.fill();

  if (c.isGolden) {
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
    ctx.lineWidth = Math.max(1.6, 2.8 * s);
    ctx.beginPath();
    ctx.arc(pos.x, itemCy, iconSize * 0.54, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Orbiting micro-sparkles around aerial fish
  if (isAerialFish && s > 0.28) {
    for (let i = 0; i < 3; i++) {
      const ang = time * 3.4 + c.bobPhase + (i * Math.PI * 2) / 3;
      const sx = pos.x + Math.cos(ang) * iconSize * 0.52;
      const sy = itemCy + Math.sin(ang) * iconSize * 0.36;
      ctx.fillStyle = i % 2 === 0 ? '#fef08a' : '#e0f2fe';
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(1.4, 2.6 * s), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.save();
  ctx.translate(pos.x, itemCy);

  if (isCoin) {
    const spinX = Math.max(0.22, Math.abs(Math.cos(time * 4.8 + c.bobPhase)));
    ctx.scale(spinX, 1);
  } else if (isAerialFish) {
    // Lively mid-air flapping wiggle
    const wobble = Math.sin(time * 9.2 + c.bobPhase) * 0.16;
    const flapX = 1 + Math.sin(time * 14 + c.bobPhase) * 0.06;
    ctx.rotate(wobble);
    ctx.scale(flapX, 1);
  } else {
    const wobble = Math.sin(time * 4.2 + c.bobPhase) * 0.06;
    ctx.rotate(wobble);
  }

  if (c.kind === 'hover_hummus') {
    const r = iconSize * 0.48;
    ctx.fillStyle = '#fef3c7';
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = Math.max(2, 3.2 * s);
    ctx.beginPath();
    ctx.ellipse(0, r * 0.15, r, r * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.08, r * 0.65, r * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.arc(0, r * 0.06, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
  } else if (c.kind === 'giant_banana') {
    const r = iconSize * 0.54;
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = Math.max(2, 3 * s);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0.35, Math.PI * 1.15);
    ctx.quadraticCurveTo(-r * 0.15, r * 0.22, r * 0.85, r * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (c.kind === 'super_magnet') {
    const r = iconSize * 0.4;
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = Math.max(4, 9 * s);
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.arc(0, 0, r, Math.PI, 0, false);
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-r - 4.5 * s, 0, 9 * s, r * 0.65);
    ctx.fillRect(r - 4.5 * s, 0, 9 * s, r * 0.65);
  } else if (c.kind === 'word_letter') {
    const r = iconSize * 0.48;
    ctx.fillStyle = '#0B0F17';
    ctx.strokeStyle = '#00D4FF';
    ctx.lineWidth = Math.max(2.2, 3.2 * s);
    ctx.beginPath();
    ctx.roundRect(-r, -r, r * 2, r * 2, r * 0.35);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFB800';
    ctx.font = `900 ${Math.round(r * 1.28)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(c.wordLetter ?? 'ל', 0, 2 * s);
  } else {
    const sprite = c.kind === 'coin' ? assets.coinSprite : assets.items[c.kind];
    if (c.isGolden) {
      ctx.filter = 'brightness(1.2) saturate(1.45) drop-shadow(0 0 6px #facc15)';
    }
    ctx.drawImage(sprite, -iconSize / 2, -iconSize / 2, iconSize, iconSize);
  }
  ctx.restore();
}

function drawObstacle(
  ctx: CanvasRenderingContext2D,
  proj: Projection,
  o: ObstacleEntity,
  time: number,
  nightFactor = 0
): void {
  const base = project(proj, o.lane, o.z, 0);
  const s = base.scale * proj.viewportScale;
  const w = base.laneWidth * 0.80;
  const unitPx = proj.worldHeightUnit * base.scale;

  ctx.save();
  if (o.smashed) {
    const t = o.smashTime;
    ctx.translate(base.x + o.smashVx * t * s, base.y + (o.smashVy * t + 380 * t * t) * s);
    ctx.rotate(o.smashRot * t);
    ctx.globalAlpha = Math.max(0, 1 - t / 0.65);
  } else {
    ctx.translate(base.x, base.y);
  }

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = nightFactor > 0.3 ? '#38bdf8' : '#0f2942';
  ctx.lineWidth = Math.max(1.5, (nightFactor > 0.3 ? 3.2 : 3.4) * s);

  if (nightFactor > 0.25 && !o.smashed) {
    ctx.shadowColor =
      o.kind === 'low'
        ? `rgba(255, 184, 0, ${(0.55 * nightFactor).toFixed(2)})`
        : o.kind === 'high'
          ? `rgba(0, 212, 255, ${(0.55 * nightFactor).toFixed(2)})`
          : o.kind === 'ramp'
            ? `rgba(52, 211, 153, ${(0.65 * nightFactor).toFixed(2)})`
            : `rgba(255, 59, 92, ${(0.62 * nightFactor).toFixed(2)})`;
    ctx.shadowBlur = 10 * s;
  }

  if (!o.smashed) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.38)';
    ctx.beginPath();
    ctx.ellipse(0, 3 * s, w * 0.52, 11 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (o.kind === 'ramp' || o.kind === 'sky_ramp') {
    drawRampObstacle(ctx, w, OBSTACLE_RAMP_HEIGHT * unitPx, s, time);
    if (o.kind === 'sky_ramp') {
      ctx.fillStyle = '#00D4FF';
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = Math.max(2, 3 * s);
      ctx.beginPath();
      ctx.moveTo(0, -OBSTACLE_RAMP_HEIGHT * unitPx - 14 * s);
      ctx.lineTo(-14 * s, -OBSTACLE_RAMP_HEIGHT * unitPx - 2 * s);
      ctx.lineTo(14 * s, -OBSTACLE_RAMP_HEIGHT * unitPx - 2 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (o.kind === 'low') {
    drawLowObstacle(ctx, w, OBSTACLE_LOW_HEIGHT * unitPx, s, o.variant, time);
  } else if (o.kind === 'high') {
    drawHighObstacle(
      ctx,
      w,
      OBSTACLE_HIGH_CLEARANCE_BOTTOM * unitPx,
      OBSTACLE_HIGH_BEAM_TOP * unitPx,
      s,
      o.variant,
      time
    );
  } else {
    drawFullObstacle(ctx, w, OBSTACLE_FULL_HEIGHT * unitPx, s, o.variant, time);
  }

  ctx.restore();
}

function drawLowObstacle(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: number,
  variant: number,
  time: number
): void {
  if (variant === 0) {
    ctx.fillStyle = '#d98a3f';
    ctx.beginPath();
    ctx.roundRect(-w * 0.46, -h, w * 0.92, h, 6 * s);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#b46926';
    ctx.fillRect(-w * 0.36, -h * 0.82, w * 0.72, h * 0.64);

    ctx.strokeStyle = '#f3b775';
    ctx.lineWidth = Math.max(1.5, 5 * s);
    ctx.beginPath();
    ctx.moveTo(-w * 0.34, -h * 0.78);
    ctx.lineTo(w * 0.34, -h * 0.22);
    ctx.moveTo(w * 0.34, -h * 0.78);
    ctx.lineTo(-w * 0.34, -h * 0.22);
    ctx.stroke();

    ctx.strokeStyle = '#0f2942';
    ctx.lineWidth = Math.max(1.5, 3 * s);
    ctx.strokeRect(-w * 0.36, -h * 0.82, w * 0.72, h * 0.64);

    ctx.fillStyle = '#facc15';
    ctx.fillRect(-w * 0.45, -h - 4 * s, w * 0.9, 7 * s);
    ctx.strokeRect(-w * 0.45, -h - 4 * s, w * 0.9, 7 * s);
  } else if (variant === 1) {
    for (const dx of [-w * 0.22, w * 0.22]) {
      const bw = w * 0.4;
      ctx.fillStyle = '#9a4f23';
      ctx.beginPath();
      ctx.roundRect(dx - bw / 2, -h, bw, h, 10 * s);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#475569';
      ctx.fillRect(dx - bw * 0.5, -h * 0.8, bw, 5 * s);
      ctx.fillRect(dx - bw * 0.5, -h * 0.26, bw, 5 * s);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.fillRect(dx - bw * 0.26, -h * 0.88, bw * 0.16, h * 0.74);
    }
  } else {
    ctx.fillStyle = '#d6b47c';
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.45, w * 0.46, h * 0.46, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0f766e';
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.64, w * 0.36, h * 0.32, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f97316';
    for (const fx of [-w * 0.24, 0, w * 0.24]) {
      ctx.beginPath();
      ctx.arc(fx, -h * 0.84, 6 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Clear pulsing jump chevron telegraph
  if (s > 0.33) {
    const bounce = Math.sin(time * 7) * 4 * s;
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.96)';
    ctx.lineWidth = Math.max(2, 3.8 * s);
    ctx.beginPath();
    ctx.moveTo(-11 * s, -h - 14 * s + bounce);
    ctx.lineTo(0, -h - 25 * s + bounce);
    ctx.lineTo(11 * s, -h - 14 * s + bounce);
    ctx.stroke();
  }
}

function drawHighObstacle(
  ctx: CanvasRenderingContext2D,
  w: number,
  gapY: number,
  totalH: number,
  s: number,
  variant: number,
  time: number
): void {
  const postW = w * 0.14;

  ctx.fillStyle = '#7c4a1d';
  for (const sx of [-w * 0.44, w * 0.44]) {
    ctx.beginPath();
    ctx.roundRect(sx - postW / 2, -totalH, postW, totalH, 3 * s);
    ctx.fill();
    ctx.stroke();
  }

  if (variant === 0) {
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.roundRect(-w * 0.52, -totalH - 4 * s, w * 1.04, 16 * s, 4 * s);
    ctx.fill();
    ctx.stroke();

    const sway = Math.sin(time * 3.8) * 0.035;
    ctx.save();
    ctx.translate(0, -totalH + 10 * s);
    ctx.rotate(sway);
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.roundRect(-w * 0.42, 2 * s, w * 0.84, totalH - gapY - 12 * s, 6 * s);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-w * 0.38, 8 * s, w * 0.76, 9 * s);
    if (s > 0.32) {
      ctx.fillStyle = '#0f2942';
      ctx.font = `900 ${Math.max(9, Math.round(18 * s))}px Rubik, sans-serif`;
      ctx.direction = 'rtl';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('זהירות!', 0, (totalH - gapY) * 0.52);
    }
    ctx.restore();
  } else if (variant === 1) {
    ctx.strokeStyle = '#e7d0a6';
    ctx.lineWidth = Math.max(2, 6 * s);
    ctx.beginPath();
    ctx.moveTo(-w * 0.45, -gapY - 10 * s);
    ctx.lineTo(w * 0.45, -gapY - 10 * s);
    ctx.moveTo(-w * 0.45, -totalH + 8 * s);
    ctx.lineTo(w * 0.45, -totalH + 8 * s);
    ctx.stroke();

    ctx.strokeStyle = '#0f2942';
    ctx.lineWidth = Math.max(1.2, 2.6 * s);
    const flagColors = ['#ef4444', '#facc15', '#38bdf8', '#22c55e', '#f97316'];
    for (let i = 0; i < 5; i++) {
      const fx = -w * 0.34 + i * (w * 0.17);
      ctx.fillStyle = flagColors[i];
      ctx.beginPath();
      ctx.moveTo(fx - w * 0.08, -totalH + 8 * s);
      ctx.lineTo(fx + w * 0.08, -totalH + 8 * s);
      ctx.lineTo(fx, -gapY - 2 * s + Math.sin(time * 8 + i) * 3 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.roundRect(-w * 0.52, -totalH, w * 1.04, totalH - gapY, 8 * s);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, -(totalH + gapY) * 0.5, 19 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-18 * s, -(totalH + gapY) * 0.5 - 4 * s, 10 * s, 8 * s);
    ctx.fillRect(8 * s, -(totalH + gapY) * 0.5 - 4 * s, 10 * s, 8 * s);
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.arc(0, -(totalH + gapY) * 0.5, 8 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Clear glowing slide-under chevron
  if (s > 0.33) {
    const arrowY = -gapY * 0.48 + Math.sin(time * 7) * 4 * s;
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.98)';
    ctx.lineWidth = Math.max(2, 4 * s);
    ctx.beginPath();
    ctx.moveTo(-12 * s, arrowY - 8 * s);
    ctx.lineTo(0, arrowY + 5 * s);
    ctx.lineTo(12 * s, arrowY - 8 * s);
    ctx.stroke();
  }
}

function drawFullObstacle(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: number,
  variant: number,
  time: number
): void {
  // Full Blockers stand at full world height (2.15) — unmistakably taller than normal jump peak (1.50)!
  if (variant === 0) {
    // Tall Docked Boat + Cabin + Tall Mast
    const rock = Math.sin(time * 3) * 0.02;
    ctx.save();
    ctx.rotate(rock);
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(-w * 0.48, -h * 0.24);
    ctx.lineTo(w * 0.48, -h * 0.24);
    ctx.lineTo(w * 0.36, 0);
    ctx.lineTo(-w * 0.36, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.roundRect(-w * 0.46, -h * 0.46, w * 0.92, h * 0.24, 6 * s);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.roundRect(-w * 0.34, -h * 0.82, w * 0.68, h * 0.38, 8 * s);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#bae6fd';
    ctx.beginPath();
    ctx.roundRect(-w * 0.24, -h * 0.74, w * 0.48, h * 0.18, 4 * s);
    ctx.fill();
    ctx.stroke();

    // Tall mast & pennant reaching full 2.15 height
    ctx.strokeStyle = '#7c4a1d';
    ctx.lineWidth = Math.max(2, 5.5 * s);
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.82);
    ctx.lineTo(0, -h);
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(0, -h);
    ctx.lineTo(w * 0.28, -h * 0.93);
    ctx.lineTo(0, -h * 0.86);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#0f2942';
    ctx.lineWidth = Math.max(1.2, 2.2 * s);
    ctx.stroke();
    ctx.restore();
  } else if (variant === 1) {
    // Tall Industrial Pier Container / Dumpster (full 2.15 height)
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(-w * 0.47, -h * 0.94, w * 0.94, h * 0.94, 7 * s);
    ctx.fill();
    ctx.stroke();

    // Top roof cap reaching exact 2.15 height
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(-w * 0.50, -h, w, h * 0.12, 4 * s);
    ctx.fill();
    ctx.stroke();

    // Corrugated vertical ribs
    ctx.fillStyle = '#475569';
    for (const rx of [-w * 0.34, -w * 0.14, w * 0.06, w * 0.26]) {
      ctx.fillRect(rx, -h * 0.84, w * 0.08, h * 0.76);
    }

    // Top hazard beacon
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(0, -h + 4 * s, 6 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // Tall Fish Market Stall with Elevated Roof Awning (full 2.15 height)
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.roundRect(-w * 0.45, -h * 0.46, w * 0.90, h * 0.46, 5 * s);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#7c4a1d';
    ctx.fillRect(-w * 0.42, -h * 0.92, w * 0.10, h * 0.48);
    ctx.strokeRect(-w * 0.42, -h * 0.92, w * 0.10, h * 0.48);
    ctx.fillRect(w * 0.32, -h * 0.92, w * 0.10, h * 0.48);
    ctx.strokeRect(w * 0.32, -h * 0.92, w * 0.10, h * 0.48);

    const stripes = 5;
    const sw = (w * 1.0) / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#0ea5e9' : '#ffffff';
      ctx.beginPath();
      ctx.rect(-w * 0.50 + i * sw, -h, sw, h * 0.18);
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = '#bae6fd';
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.48, w * 0.3, h * 0.06, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (s > 0.34) {
      ctx.fillStyle = '#fef08a';
      ctx.font = `900 ${Math.max(9, Math.round(16 * s))}px Rubik, sans-serif`;
      ctx.direction = 'rtl';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('דגים', 0, -h * 0.24);
    }
  }

  // Unmistakable red/white diagonal hazard barricade strip across Full Blockers
  const barY = -h * 0.58;
  const barH = 14 * s;
  ctx.save();
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.roundRect(-w * 0.48, barY, w * 0.96, barH, 4 * s);
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = '#ffffff';
  for (let i = -3; i < 6; i++) {
    const sx = -w * 0.5 + i * (18 * s);
    ctx.beginPath();
    ctx.moveTo(sx, barY);
    ctx.lineTo(sx + 9 * s, barY);
    ctx.lineTo(sx + 2 * s, barY + barH);
    ctx.lineTo(sx - 7 * s, barY + barH);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = '#7f1d1d';
  ctx.lineWidth = Math.max(1.5, 2.4 * s);
  ctx.strokeRect(-w * 0.48, barY, w * 0.96, barH);
}

function drawRampObstacle(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: number,
  time: number
): void {
  const pulse = 0.65 + 0.35 * Math.sin(time * 9);
  ctx.fillStyle = '#0f766e';
  ctx.strokeStyle = `rgba(34, 211, 238, ${pulse})`;
  ctx.lineWidth = Math.max(2, 3.6 * s);
  ctx.beginPath();
  ctx.moveTo(-w * 0.46, 0);
  ctx.lineTo(w * 0.46, 0);
  ctx.lineTo(w * 0.4, -h);
  ctx.lineTo(-w * 0.4, -h);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing green/cyan launch arrows
  ctx.strokeStyle = `rgba(134, 239, 172, ${pulse})`;
  ctx.lineWidth = Math.max(2, 4 * s);
  for (const dy of [-h * 0.25, -h * 0.62]) {
    ctx.beginPath();
    ctx.moveTo(-12 * s, dy + 6 * s);
    ctx.lineTo(0, dy - 6 * s);
    ctx.lineTo(12 * s, dy + 6 * s);
    ctx.stroke();
  }
}

function drawSpeedLines(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  intensity = 1
): void {
  ctx.save();
  ctx.strokeStyle = `rgba(224, 242, 254, ${(0.18 * intensity).toFixed(2)})`;
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 8; i++) {
    const side = i % 2 === 0 ? 0 : 1;
    const progress = (time * (3.2 + intensity * 1.1) + i * 0.37) % 1;
    const x = side === 0 ? width * (0.015 + progress * 0.045) : width * (0.985 - progress * 0.045);
    const y = height * ((i * 0.21 + progress * 0.55) % 1);
    const len = 30 + (i % 3) * 18;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (side === 0 ? -4 : 4), y + len);
    ctx.stroke();
  }
  ctx.restore();
}

function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]): void {
  for (const p of particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    ctx.fillStyle = p.color;
    if (p.stroke) {
      ctx.strokeStyle = p.stroke;
      ctx.lineWidth = 1.2;
    }

    switch (p.shape) {
      case 'bubble':
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        break;
      case 'rect':
        ctx.fillRect(-p.size / 2, -p.size * 0.35, p.size, p.size * 0.7);
        if (p.stroke) ctx.strokeRect(-p.size / 2, -p.size * 0.35, p.size, p.size * 0.7);
        break;
      case 'drop':
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.quadraticCurveTo(p.size * 0.9, 0, 0, p.size);
        ctx.quadraticCurveTo(-p.size * 0.9, 0, 0, -p.size);
        ctx.closePath();
        ctx.fill();
        break;
      case 'star':
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 === 0 ? p.size : p.size * 0.45;
          const a = (i * Math.PI) / 5;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        break;
      default:
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
        break;
    }

    ctx.restore();
  }
}

function drawFloatingTexts(ctx: CanvasRenderingContext2D, texts: FloatingText[]): void {
  for (const ft of texts) {
    const t = 1 - ft.life / ft.maxLife;
    const alpha = t < 0.62 ? 1 : Math.max(0, 1 - (t - 0.62) / 0.38);
    const pop = t < 0.16 ? 0.8 + (t / 0.16) * 0.28 : 1.0;
    const hasHebrew = /[\u0590-\u05FF]/.test(ft.text);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(ft.x, ft.y);
    ctx.scale(ft.scale * pop, ft.scale * pop);
    ctx.font = '800 16px Rubik, Heebo, system-ui, sans-serif';
    ctx.direction = hasHebrew ? 'rtl' : 'ltr';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3.5;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = ft.stroke;
    ctx.strokeText(ft.text, 0, 0);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, 0, 0);
    ctx.restore();
  }
}

function drawGhostRival(
  ctx: CanvasRenderingContext2D,
  proj: Projection,
  assets: GameAssets,
  ghost: { laneX: number; z: number; y: number; isSliding: boolean; label: string },
  time: number
): void {
  const ground = project(proj, ghost.laneX, ghost.z, 0);
  const foot = project(proj, ghost.laneX, ghost.z, ghost.y);
  const baseH =
    Math.min(proj.trackWidthBottom * 0.41, (proj.yPlayer - proj.yHorizon) * 0.32) * ground.scale;
  const h = ghost.isSliding ? baseH * 0.62 : baseH;
  const skin = assets.skins.skin_default;
  const aspect = skin.height > 0 ? skin.width / skin.height : 0.72;
  const w = h * aspect;

  ctx.save();
  // Holographic floor ring
  ctx.fillStyle = 'rgba(0, 212, 255, 0.22)';
  ctx.strokeStyle = 'rgba(0, 212, 255, 0.65)';
  ctx.lineWidth = Math.max(1.2, 2 * ground.scale);
  ctx.beginPath();
  ctx.ellipse(ground.x, ground.y, Math.max(8, w * 0.36), Math.max(3, w * 0.12), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Translucent hologram Leroy
  ctx.globalAlpha = 0.42 + 0.08 * Math.sin(time * 8);
  ctx.shadowColor = '#00D4FF';
  ctx.shadowBlur = 12 * ground.scale;
  if (skin.canvas && skin.width > 0) {
    ctx.drawImage(skin.canvas, foot.x - w / 2, foot.y - h, w, h);
  } else {
    ctx.fillStyle = 'rgba(0, 212, 255, 0.65)';
    ctx.beginPath();
    ctx.roundRect(foot.x - w * 0.3, foot.y - h, w * 0.6, h, 8);
    ctx.fill();
  }
  ctx.shadowBlur = 0;

  // Compact label pill above ghost
  if (ground.scale > 0.28) {
    ctx.globalAlpha = 0.85;
    ctx.font = `800 ${Math.max(10, Math.round(12 * ground.scale))}px Rubik, Heebo, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = '#00D4FF';
    ctx.strokeStyle = '#0B0F17';
    ctx.lineWidth = 3;
    ctx.strokeText(ghost.label, foot.x, foot.y - h - 6 * ground.scale);
    ctx.fillText(ghost.label, foot.x, foot.y - h - 6 * ground.scale);
  }
  ctx.restore();
}

function drawSeagullAttack(
  ctx: CanvasRenderingContext2D,
  proj: Projection,
  attack: { lane: number; z: number; phase: 'warning' | 'swoop'; warningRatio: number },
  time: number
): void {
  const pulse = 0.55 + 0.45 * Math.sin(time * 18);

  // Signal Coral danger lane telegraph strip + target reticle on the pier
  const nearPt = project(proj, attack.lane, 0, 0);
  const farPt = project(proj, attack.lane, 52, 0);
  ctx.save();
  ctx.fillStyle = `rgba(255, 59, 92, ${attack.phase === 'warning' ? 0.18 + 0.14 * pulse : 0.24})`;
  ctx.beginPath();
  ctx.moveTo(nearPt.x - nearPt.laneWidth * 0.42, nearPt.y);
  ctx.lineTo(nearPt.x + nearPt.laneWidth * 0.42, nearPt.y);
  ctx.lineTo(farPt.x + farPt.laneWidth * 0.42, farPt.y);
  ctx.lineTo(farPt.x - farPt.laneWidth * 0.42, farPt.y);
  ctx.closePath();
  ctx.fill();

  // Target reticle at z = 2
  const targetPt = project(proj, attack.lane, 2, 0);
  const r = Math.max(12, targetPt.laneWidth * 0.34);
  ctx.strokeStyle = `rgba(255, 59, 92, ${0.75 + 0.25 * pulse})`;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(targetPt.x, targetPt.y, r, r * 0.38, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Swooping giant coastal seagull
  const gullZ = attack.phase === 'warning' ? 75 - (1 - attack.warningRatio) * 28 : attack.z;
  const gullHeight = attack.phase === 'warning' ? 2.4 : 0.95 + Math.max(0, gullZ / 40);
  const pt = project(proj, attack.lane, gullZ, gullHeight);
  const s = pt.scale * proj.viewportScale;
  const flap = Math.sin(time * 22) * 16 * s;

  ctx.translate(pt.x, pt.y);
  // Shadow on deck
  const shadowPt = project(proj, attack.lane, gullZ, 0);
  ctx.save();
  ctx.translate(0, shadowPt.y - pt.y);
  ctx.fillStyle = 'rgba(11, 15, 23, 0.36)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 34 * s, 11 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Wings
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = Math.max(1.5, 2.5 * s);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-28 * s, -22 * s + flap, -54 * s, -6 * s + flap * 1.2);
  ctx.quadraticCurveTo(-24 * s, 8 * s, 0, 6 * s);
  ctx.quadraticCurveTo(24 * s, 8 * s, 54 * s, -6 * s + flap * 1.2);
  ctx.quadraticCurveTo(28 * s, -22 * s + flap, 0, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Body & mischievous coral-orange beak
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(0, 4 * s, 16 * s, 12 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFB800';
  ctx.beginPath();
  ctx.moveTo(-4 * s, 8 * s);
  ctx.lineTo(4 * s, 8 * s);
  ctx.lineTo(0, 22 * s);
  ctx.closePath();
  ctx.fill();

  // Mischievous eyes
  ctx.fillStyle = '#0B0F17';
  ctx.beginPath();
  ctx.arc(-5 * s, 2 * s, 2.4 * s, 0, Math.PI * 2);
  ctx.arc(5 * s, 2 * s, 2.4 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSkyPierDeck(
  ctx: CanvasRenderingContext2D,
  proj: Projection,
  distance: number,
  time: number,
  endingSoon: boolean
): void {
  const skyY = 3.2;
  const near = project(proj, 0, 0, skyY);
  const far = project(proj, 0, proj.zMax * 0.9, skyY);
  const halfNear = near.laneWidth * 1.65;
  const halfFar = far.laneWidth * 1.65;

  ctx.save();
  if (endingSoon && Math.sin(time * 18) > 0) {
    ctx.globalAlpha = 0.55;
  } else {
    ctx.globalAlpha = 0.86;
  }
  const grad = ctx.createLinearGradient(0, far.y, 0, near.y);
  grad.addColorStop(0, 'rgba(255, 184, 0, 0.32)');
  grad.addColorStop(1, 'rgba(253, 224, 71, 0.72)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(far.x - halfFar, far.y);
  ctx.lineTo(far.x + halfFar, far.y);
  ctx.lineTo(near.x + halfNear, near.y);
  ctx.lineTo(near.x - halfNear, near.y);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#00D4FF';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Subtle plank lines & lane dividers
  const step = 4;
  const offset = distance % step;
  ctx.strokeStyle = 'rgba(11, 15, 23, 0.25)';
  ctx.lineWidth = 1.5;
  for (let z = step - offset; z < proj.zMax * 0.85; z += step) {
    const p = project(proj, 0, z, skyY);
    const hw = p.laneWidth * 1.65;
    ctx.beginPath();
    ctx.moveTo(p.x - hw, p.y);
    ctx.lineTo(p.x + hw, p.y);
    ctx.stroke();
  }
  for (const div of [-0.5, 0.5]) {
    const pN = project(proj, div, 0, skyY);
    const pF = project(proj, div, proj.zMax * 0.9, skyY);
    ctx.beginPath();
    ctx.moveTo(pN.x, pN.y);
    ctx.lineTo(pF.x, pF.y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawStormWaveAttack(
  ctx: CanvasRenderingContext2D,
  proj: Projection,
  wave: { lane: Lane; z: number; phase: 'warning' | 'surge'; warningRatio: number },
  time: number
): void {
  const near = project(proj, wave.lane, 0, 0);
  const far = project(proj, wave.lane, 64, 0);

  ctx.save();
  // Pulsing Aqua/Coral foam warning strip on targeted lane
  const pulse = 0.22 + Math.abs(Math.sin(time * 12)) * 0.25;
  ctx.fillStyle =
    wave.phase === 'warning'
      ? `rgba(0, 212, 255, ${pulse.toFixed(2)})`
      : 'rgba(255, 59, 92, 0.24)';
  ctx.beginPath();
  ctx.moveTo(far.x - far.laneWidth * 0.44, far.y);
  ctx.lineTo(far.x + far.laneWidth * 0.44, far.y);
  ctx.lineTo(near.x + near.laneWidth * 0.44, near.y);
  ctx.lineTo(near.x - near.laneWidth * 0.44, near.y);
  ctx.closePath();
  ctx.fill();

  const targetZ = wave.phase === 'warning' ? 56 : wave.z;
  const pt = project(proj, wave.lane, targetZ, 0);
  const s = pt.scale * proj.viewportScale;
  const w = pt.laneWidth * 0.88;
  const crestH = (wave.phase === 'warning' ? 28 : 64) * s;

  ctx.translate(pt.x, pt.y);
  const grad = ctx.createLinearGradient(0, -crestH, 0, 0);
  grad.addColorStop(0, '#E0F2FE');
  grad.addColorStop(0.35, '#00D4FF');
  grad.addColorStop(1, '#0369A1');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-w * 0.52, 4 * s);
  ctx.quadraticCurveTo(-w * 0.42, -crestH * 0.95, 0, -crestH);
  ctx.quadraticCurveTo(w * 0.42, -crestH * 0.95, w * 0.52, 4 * s);
  ctx.closePath();
  ctx.fill();

  // White foam crest curls
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(2, 3.5 * s);
  ctx.beginPath();
  ctx.arc(0, -crestH * 0.72, w * 0.24, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawHoverboardUnderLeroy(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  boardId: string,
  time: number,
  tilt = 0
): void {
  let rail = '#F59E0B';
  let side = '#92400E';
  let deck = '#27272A';
  let stripe = '#FEF3C7';
  let glow = '#FBBF24';

  if (boardId === 'board_cyber') {
    rail = '#00D4FF';
    side = '#0E7490';
    deck = '#0F172A';
    stripe = '#67E8F9';
    glow = '#22D3EE';
  } else if (boardId === 'board_eggplant') {
    rail = '#C084FC';
    side = '#581C87';
    deck = '#2E1065';
    stripe = '#F472B6';
    glow = '#E879F9';
  } else if (boardId === 'board_royal') {
    rail = '#FFB800';
    side = '#9A4800';
    deck = '#1E1B4B';
    stripe = '#FEF08A';
    glow = '#FACC15';
  }

  const bob = Math.sin(time * 9.5) * 2.8 * scale;
  const pulse = 0.72 + Math.sin(time * 16) * 0.28;
  const len = 94 * scale;
  const wid = 32 * scale;
  const thick = 7 * scale;

  ctx.save();
  ctx.translate(x, y + bob);
  // Dynamic banking + slight surfboard stance yaw
  ctx.rotate(tilt * 0.28 - 0.16);

  // 1. Ground levitation glow & twin thruster cones (positioned below the 3D extruded rim)
  ctx.save();
  for (const tx of [-len * 0.24, len * 0.24]) {
    const podY = wid * 0.52 + thick * 0.55;
    const grad = ctx.createRadialGradient(tx, podY + 8 * scale, 1 * scale, tx, podY + 8 * scale, 22 * scale);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.28, glow);
    grad.addColorStop(0.65, `${glow}66`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.globalAlpha = 0.85 * pulse;
    ctx.beginPath();
    ctx.ellipse(tx, podY + 9 * scale, 18 * scale, 9 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Glowing thruster pod housing + bright plasma core
    ctx.globalAlpha = 0.98;
    ctx.fillStyle = '#0B0F17';
    ctx.beginPath();
    ctx.ellipse(tx, podY, 10 * scale, 4.6 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = stripe;
    ctx.beginPath();
    ctx.ellipse(tx, podY + 0.5 * scale, 6.8 * scale * pulse, 3 * scale * pulse, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Helper to trace a sleek pointed-nose / rounded-tail surfboard-hoverboard silhouette
  const traceBoard = (offsetY: number) => {
    const halfL = len * 0.5;
    const halfW = wid * 0.5;
    ctx.beginPath();
    ctx.moveTo(halfL, offsetY); // Sleek pointed nose
    ctx.bezierCurveTo(
      halfL * 0.55,
      offsetY - halfW * 1.05,
      -halfL * 0.45,
      offsetY - halfW * 0.95,
      -halfL * 0.92,
      offsetY - halfW * 0.45
    );
    ctx.quadraticCurveTo(-halfL * 1.04, offsetY, -halfL * 0.92, offsetY + halfW * 0.45);
    ctx.bezierCurveTo(
      -halfL * 0.45,
      offsetY + halfW * 0.95,
      halfL * 0.55,
      offsetY + halfW * 1.05,
      halfL,
      offsetY
    );
    ctx.closePath();
  };

  // 2. 3D Extruded Bottom Rim / Thickness Bevel
  ctx.fillStyle = side;
  ctx.strokeStyle = '#070A10';
  ctx.lineWidth = Math.max(1.8, 2.4 * scale);
  traceBoard(thick);
  ctx.fill();
  ctx.stroke();

  // 3. Outer Colored Rail Body
  ctx.fillStyle = rail;
  traceBoard(0);
  ctx.fill();
  ctx.stroke();

  // 4. Inner Matte Grip-Tape Deck
  ctx.save();
  ctx.scale(0.84, 0.72);
  ctx.fillStyle = deck;
  traceBoard(0);
  ctx.fill();
  ctx.restore();

  // 5. Center Racing Stripe & Nose Accent
  ctx.fillStyle = stripe;
  ctx.beginPath();
  ctx.roundRect(-len * 0.28, -2.6 * scale, len * 0.56, 5.2 * scale, 2.6 * scale);
  ctx.fill();

  // Twin side chevrons on the nose
  ctx.strokeStyle = stripe;
  ctx.lineWidth = Math.max(1.4, 2 * scale);
  ctx.beginPath();
  ctx.moveTo(len * 0.22, -wid * 0.24);
  ctx.lineTo(len * 0.34, 0);
  ctx.lineTo(len * 0.22, wid * 0.24);
  ctx.stroke();

  // Subtle top specular highlight
  ctx.strokeStyle = 'rgba(255,255,255,0.42)';
  ctx.lineWidth = Math.max(1, 1.4 * scale);
  ctx.beginPath();
  ctx.moveTo(-len * 0.35, -wid * 0.34);
  ctx.quadraticCurveTo(len * 0.05, -wid * 0.44, len * 0.36, -wid * 0.14);
  ctx.stroke();

  ctx.restore();
}

function drawCosmeticWeather(
  ctx: CanvasRenderingContext2D,
  particles: Array<{ x: number; y: number; vx: number; vy: number; size: number; kind: 'rain' | 'leaf' }>
): void {
  if (particles.length === 0) return;
  ctx.save();
  ctx.globalAlpha = 0.24;
  for (let i = 0; i < particles.length && i < 45; i++) {
    const p = particles[i];
    if (p.kind === 'rain') {
      ctx.strokeStyle = '#BAE6FD';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + p.vx * 0.025, p.y + p.size * 3.2);
      ctx.stroke();
    } else {
      ctx.fillStyle = i % 2 === 0 ? '#FEF08A' : '#34D399';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.size * 1.4, p.size * 0.7, p.x * 0.02, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}



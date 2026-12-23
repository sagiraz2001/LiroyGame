import { drawAnimatedLeroy } from './animation';
import { GameAssets } from './assets';
import { EquippedGear } from './shopCatalog';
import {
  CloudEntity,
  CollectibleEntity,
  FloatingText,
  ObstacleEntity,
  Particle,
  PlayerState,
  RunCollectibleKind,
  SceneryBuoy,
  SeagullEntity,
} from './types';

export interface Projection {
  width: number;
  height: number;
  centerX: number;
  yHorizon: number;
  yPlayer: number;
  focal: number;
  zMax: number;
  trackWidthBottom: number;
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
  cameraLift = 0
): Projection {
  const isPortrait = width < 540 || height > width * 1.1;
  const trackWidthBottom = (isPortrait ? width * 0.92 : Math.min(width * 0.62, height * 0.72)) * (1 + turboZoom * 0.08);
  return {
    width,
    height,
    centerX: width * 0.5,
    yHorizon: height * (0.30 - turboZoom * 0.025 + cameraLift * 0.015),
    yPlayer: height * (0.835 + cameraLift * 0.012),
    focal: 18 - turboZoom * 3.8,
    zMax: 112,
    trackWidthBottom,
  };
}

export function project(
  proj: Projection,
  laneX: number,
  z: number,
  yWorld = 0
): ProjectedPoint {
  const clampedZ = Math.max(-7, z);
  const p = proj.focal / (clampedZ + proj.focal);
  const pMin = proj.focal / (proj.zMax + proj.focal);
  const t = (p - pMin) / (1 - pMin);
  const scale = 0.12 + 0.88 * t;
  const trackW = proj.trackWidthBottom * scale;
  const laneWidth = trackW / 3;
  const x = proj.centerX + laneX * laneWidth;
  const y =
    proj.yHorizon +
    (proj.yPlayer - proj.yHorizon) * t -
    yWorld * (proj.trackWidthBottom * 0.34) * scale;
  return { x, y, scale, t, laneWidth };
}

export interface RenderState {
  time: number;
  distance: number;
  width: number;
  height: number;
  shakeX: number;
  shakeY: number;
  turboZoom: number;
  speedRatio: number;
  feverActive: boolean;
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
}

interface EnvTheme {
  skyTop: string;
  skyMid: string;
  skyLow: string;
  skyHorizon: string;
  oceanTop: string;
  oceanMid: string;
  oceanBottom: string;
  sunColor: string;
  sunYFactor: number;
  nightFactor: number; // 0 in day/sunset, 0..1 in neon night
  sunsetFactor: number;
  islandColorA: string;
  islandColorB: string;
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpHex(hexA: string, hexB: string, t: number): string {
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = Math.round(lerpNum((a >> 16) & 255, (b >> 16) & 255, t));
  const g = Math.round(lerpNum((a >> 8) & 255, (b >> 8) & 255, t));
  const bl = Math.round(lerpNum(a & 255, b & 255, t));
  return `rgb(${r}, ${g}, ${bl})`;
}

function computeEnvTheme(distance: number, isTitleDemo: boolean): EnvTheme {
  if (isTitleDemo || distance < 240) {
    return {
      skyTop: '#0284c7',
      skyMid: '#38bdf8',
      skyLow: '#bae6fd',
      skyHorizon: '#fef9c3',
      oceanTop: '#0ea5e9',
      oceanMid: '#0284c7',
      oceanBottom: '#0c4a6e',
      sunColor: '#fef08a',
      sunYFactor: 0.38,
      nightFactor: 0,
      sunsetFactor: 0,
      islandColorA: '#22a06b',
      islandColorB: '#15803d',
    };
  }
  if (distance < 520) {
    // Transition Day -> Golden Sunset (240..360), stay Sunset (360..520)
    const t = Math.min(1, (distance - 240) / 120);
    return {
      skyTop: lerpHex('#0284c7', '#3b0764', t),
      skyMid: lerpHex('#38bdf8', '#db2777', t),
      skyLow: lerpHex('#bae6fd', '#fb923c', t),
      skyHorizon: lerpHex('#fef9c3', '#fde047', t),
      oceanTop: lerpHex('#0ea5e9', '#ea580c', t),
      oceanMid: lerpHex('#0284c7', '#0e7490', t),
      oceanBottom: lerpHex('#0c4a6e', '#1e1b4b', t),
      sunColor: lerpHex('#fef08a', '#fb923c', t),
      sunYFactor: lerpNum(0.38, 0.82, t),
      nightFactor: 0,
      sunsetFactor: t,
      islandColorA: lerpHex('#22a06b', '#4c1d95', t),
      islandColorB: lerpHex('#15803d', '#312e81', t),
    };
  }
  // Transition Sunset -> Neon Night (520..660), stay Neon Night (660+)
  const t = Math.min(1, (distance - 520) / 140);
  return {
    skyTop: lerpHex('#3b0764', '#020617', t),
    skyMid: lerpHex('#db2777', '#0f172a', t),
    skyLow: lerpHex('#fb923c', '#1e1b4b', t),
    skyHorizon: lerpHex('#fde047', '#0891b2', t),
    oceanTop: lerpHex('#ea580c', '#082f49', t),
    oceanMid: lerpHex('#0e7490', '#0c4a6e', t),
    oceanBottom: lerpHex('#1e1b4b', '#020617', t),
    sunColor: lerpHex('#fb923c', '#e0f2fe', t),
    sunYFactor: lerpNum(0.82, 0.34, t),
    nightFactor: t,
    sunsetFactor: 1 - t,
    islandColorA: lerpHex('#4c1d95', '#0f172a', t),
    islandColorB: lerpHex('#312e81', '#020617', t),
  };
}

const COLLECTIBLE_GLOW: Record<RunCollectibleKind, string> = {
  hummus: 'rgba(250, 204, 21, 0.55)',
  banana: 'rgba(253, 224, 71, 0.36)',
  eggplant: 'rgba(192, 132, 252, 0.48)',
  beans: 'rgba(251, 146, 60, 0.52)',
  fish: 'rgba(56, 189, 248, 0.55)',
  coin: 'rgba(254, 240, 138, 0.65)',
};

export function renderGame(
  ctx: CanvasRenderingContext2D,
  assets: GameAssets,
  state: RenderState
): void {
  const { width, height, time, distance, player, turboZoom, speedRatio, feverActive } = state;
  const cameraLift = Math.min(1, player.y * 0.45);
  const proj = computeProjection(width, height, turboZoom, cameraLift);
  const env = computeEnvTheme(distance, state.isTitleDemo);

  const pierSway = state.isTitleDemo ? Math.sin(time * 1.4) * 1.5 : Math.sin(time * 2.3) * (1.2 + turboZoom * 1.6);

  ctx.save();
  ctx.translate(state.shakeX, state.shakeY);

  if (turboZoom > 0.005) {
    const zScale = 1 + turboZoom * 0.045;
    ctx.translate(width * 0.5, height * 0.5);
    ctx.scale(zScale, zScale);
    ctx.translate(-width * 0.5, -height * 0.5);
  }

  // 1. Sky, Sun/Moon, Stars, Clouds, Islands, Seagulls
  drawSkyAndHorizon(ctx, proj, state, env);

  // 2. Sparkling Ocean & Water Ripples & Buoys
  drawOceanAndWaves(ctx, proj, time, distance, state.buoys, env);

  // 3. Wooden Fishing Pier Track & Posts (with Neon Night lights!)
  ctx.save();
  ctx.translate(pierSway, 0);
  drawPierDeck(ctx, proj, distance, time, player.turboTimer > 0, feverActive, env);

  // 4. Depth-sorted entities + Articulated Leroy at z=0
  type DrawItem = { z: number; draw: () => void };
  const drawList: DrawItem[] = [];

  for (const c of state.collectibles) {
    if (c.collected || c.z > proj.zMax || c.z < -6) continue;
    drawList.push({
      z: c.z,
      draw: () => drawCollectible(ctx, proj, assets, c, time, player),
    });
  }

  for (const o of state.obstacles) {
    if (o.z > proj.zMax || o.z < -6.5) continue;
    if (o.smashed && o.smashTime > 0.65) continue;
    drawList.push({
      z: o.z,
      draw: () => drawObstacle(ctx, proj, o, time),
    });
  }

  drawList.push({
    z: 0,
    draw: () => {
      const ground = project(proj, player.laneX, 0, 0);
      const foot = project(proj, player.laneX, 0, player.y);
      const baseHeight = proj.trackWidthBottom * 0.45 * ground.scale;
      drawAnimatedLeroy(
        ctx,
        assets,
        player,
        state.equippedGear,
        foot.x,
        ground.y,
        foot.y,
        baseHeight,
        ground.scale,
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

  // 5. Fever Mode ("טירוף חומוס") golden/neon edge aura
  if (feverActive) {
    const pulse = 0.28 + Math.sin(time * 10) * 0.1;
    const edgeGrad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.55,
      Math.min(width, height) * 0.34,
      width * 0.5,
      height * 0.55,
      Math.max(width, height) * 0.72
    );
    edgeGrad.addColorStop(0, 'rgba(250, 204, 21, 0)');
    edgeGrad.addColorStop(1, `rgba(250, 204, 21, ${pulse.toFixed(2)})`);
    ctx.fillStyle = edgeGrad;
    ctx.fillRect(0, 0, width, height);
  }

  // 6. High-speed & Turbo speed lines around edges
  if (player.turboTimer > 0 || feverActive || (!state.isTitleDemo && speedRatio > 0.55)) {
    const intensity =
      player.turboTimer > 0 || feverActive ? 1 : Math.min(0.6, (speedRatio - 0.55) * 1.35);
    drawSpeedLines(ctx, width, height, time, intensity);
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
  env: EnvTheme
): void {
  const { width, yHorizon } = proj;
  const { time } = state;

  const skyGrad = ctx.createLinearGradient(0, 0, 0, yHorizon + 14);
  skyGrad.addColorStop(0, env.skyTop);
  skyGrad.addColorStop(0.55, env.skyMid);
  skyGrad.addColorStop(0.88, env.skyLow);
  skyGrad.addColorStop(1, env.skyHorizon);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-30, -30, width + 60, yHorizon + 56);

  // Twinkling stars in Neon Night phase
  if (env.nightFactor > 0.08) {
    ctx.save();
    for (let i = 0; i < 24; i++) {
      const sx = ((i * 97 + 31) % 100) * 0.01 * width;
      const sy = ((i * 53 + 11) % 85) * 0.01 * yHorizon;
      const twinkle = 0.35 + Math.abs(Math.sin(time * 2.4 + i * 1.7)) * 0.65;
      ctx.fillStyle = `rgba(224, 242, 254, ${(env.nightFactor * twinkle).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, i % 3 === 0 ? 2.1 : 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  const sunX = width * 0.22;
  const sunY = yHorizon * env.sunYFactor;
  const sunR = Math.min(width, proj.height) * 0.085;

  if (env.nightFactor < 0.75) {
    ctx.save();
    ctx.globalAlpha = 1 - env.nightFactor;
    ctx.translate(sunX, sunY);
    ctx.rotate(time * 0.08);
    ctx.fillStyle = 'rgba(254, 249, 195, 0.16)';
    for (let i = 0; i < 10; i++) {
      ctx.rotate((Math.PI * 2) / 10);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-sunR * 0.25, -sunR * 4.4);
      ctx.lineTo(sunR * 0.25, -sunR * 4.4);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  const sunGlow = ctx.createRadialGradient(sunX, sunY, sunR * 0.2, sunX, sunY, sunR * 2.5);
  sunGlow.addColorStop(0, env.nightFactor > 0.5 ? 'rgba(186, 230, 253, 0.85)' : 'rgba(254, 240, 138, 0.95)');
  sunGlow.addColorStop(0.4, env.nightFactor > 0.5 ? 'rgba(34, 211, 238, 0.35)' : 'rgba(253, 224, 71, 0.4)');
  sunGlow.addColorStop(1, 'rgba(253, 224, 71, 0)');
  ctx.fillStyle = sunGlow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR * 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = env.sunColor;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR * 0.72, 0, Math.PI * 2);
  ctx.fill();

  // Parallax clouds
  const cloudAlpha = Math.max(0.28, 0.94 - env.nightFactor * 0.62);
  for (const cl of state.clouds) {
    const cx = cl.x * width - state.player.laneX * cl.scale * 9;
    const cy = cl.y * proj.height;
    const s = cl.scale * Math.min(width / 390, 1.35);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    ctx.fillStyle = env.sunsetFactor > 0.4
      ? `rgba(254, 215, 170, ${cloudAlpha.toFixed(2)})`
      : `rgba(255, 255, 255, ${cloudAlpha.toFixed(2)})`;
    const puffs: Array<[number, number, number, number]> = [
      [0, 0, 34, 15],
      [-20, 4, 22, 12],
      [22, 5, 20, 11],
      [-4, -9, 20, 13],
    ];
    for (const [px, py, rx, ry] of puffs) {
      ctx.beginPath();
      ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Distant islands
  const islandShift = -state.player.laneX * 6;
  drawIsland(ctx, width * 0.14 + islandShift, yHorizon + 2, width * 0.22, yHorizon * 0.22, env.islandColorA);
  drawIsland(ctx, width * 0.87 + islandShift, yHorizon + 2, width * 0.26, yHorizon * 0.26, env.islandColorB);

  // Distant lighthouse (with glowing beam at night!)
  const lhX = width * 0.82 + islandShift;
  const lhY = yHorizon - yHorizon * 0.12;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(lhX - 3, lhY - 16, 6, 16);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(lhX - 3, lhY - 12, 6, 4);
  ctx.fillRect(lhX - 4, lhY - 20, 8, 4);
  if (env.nightFactor > 0.2) {
    ctx.fillStyle = `rgba(254, 240, 138, ${(env.nightFactor * 0.85).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(lhX, lhY - 21, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Seagulls (fade out at deep night)
  if (env.nightFactor < 0.8) {
    ctx.strokeStyle = env.nightFactor > 0.4 ? 'rgba(224,242,254,0.6)' : '#0f2942';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (const g of state.seagulls) {
      const gx = g.x * width - state.player.laneX * 11 * g.scale;
      const gy = g.y * proj.height;
      const flap = Math.sin(time * 6.5 + g.wingPhase) * 5;
      const gs = g.scale * 10;
      ctx.beginPath();
      ctx.moveTo(gx - gs, gy + flap);
      ctx.quadraticCurveTo(gx - gs * 0.4, gy - 4 + flap * 0.4, gx, gy);
      ctx.quadraticCurveTo(gx + gs * 0.4, gy - 4 + flap * 0.4, gx + gs, gy + flap);
      ctx.stroke();
    }
  }
}

function drawIsland(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  w: number,
  h: number,
  color: string
): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.5, baseY);
  ctx.quadraticCurveTo(cx - w * 0.2, baseY - h, cx, baseY - h * 0.72);
  ctx.quadraticCurveTo(cx + w * 0.25, baseY - h * 1.15, cx + w * 0.5, baseY);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#fde68a';
  ctx.fillRect(cx - w * 0.44, baseY - 3, w * 0.88, 3);
}

function drawOceanAndWaves(
  ctx: CanvasRenderingContext2D,
  proj: Projection,
  time: number,
  distance: number,
  buoys: SceneryBuoy[],
  env: EnvTheme
): void {
  const { width, height, yHorizon } = proj;

  const oceanGrad = ctx.createLinearGradient(0, yHorizon, 0, height);
  oceanGrad.addColorStop(0, env.oceanTop);
  oceanGrad.addColorStop(0.25, env.oceanMid);
  oceanGrad.addColorStop(1, env.oceanBottom);
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(-30, yHorizon, width + 60, height - yHorizon + 40);

  ctx.fillStyle = env.nightFactor > 0.4 ? 'rgba(34, 211, 238, 0.75)' : 'rgba(255, 255, 255, 0.55)';
  ctx.fillRect(-20, yHorizon, width + 40, 2);

  // Perspective wave crests
  const waveSpacing = 9;
  const offset = distance % waveSpacing;
  for (let i = 0; i < 12; i++) {
    const z = i * waveSpacing - offset + 2;
    if (z <= 0 || z > proj.zMax) continue;
    const p = project(proj, 0, z, 0);
    const alpha = Math.min(0.48, p.t * 0.52);
    ctx.strokeStyle = env.nightFactor > 0.45
      ? `rgba(34, 211, 238, ${alpha})`
      : `rgba(224, 242, 254, ${alpha})`;
    ctx.lineWidth = Math.max(1, p.scale * 3.1);
    const crestW = 30 + p.scale * 56;
    const shimmer = Math.sin(time * 3.1 + i * 1.4) * 16 * p.scale;

    const lx = p.x - p.laneWidth * 2.25 + shimmer;
    ctx.beginPath();
    ctx.moveTo(lx - crestW * 0.5, p.y);
    ctx.quadraticCurveTo(lx, p.y - 4.5 * p.scale, lx + crestW * 0.5, p.y);
    ctx.stroke();

    const rx = p.x + p.laneWidth * 2.25 - shimmer;
    ctx.beginPath();
    ctx.moveTo(rx - crestW * 0.5, p.y);
    ctx.quadraticCurveTo(rx, p.y - 4.5 * p.scale, rx + crestW * 0.5, p.y);
    ctx.stroke();
  }

  // Soft rounded sun/moon shimmer ovals
  for (let i = 0; i < 14; i++) {
    const t = i / 13;
    const sy = yHorizon + 8 + t * (height - yHorizon) * 0.44;
    const sx = width * 0.22 + Math.sin(time * 2.6 + i * 2.1) * (10 + t * 28);
    const sw = 10 + t * 28 + Math.sin(time * 5 + i) * 5;
    const sh = 2 + t * 2.2;
    ctx.fillStyle = env.nightFactor > 0.45
      ? `rgba(34, 211, 238, ${(0.35 + (1 - t) * 0.3).toFixed(2)})`
      : env.sunsetFactor > 0.4
        ? `rgba(253, 186, 116, ${(0.45 + (1 - t) * 0.3).toFixed(2)})`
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
      ctx.strokeStyle = `rgba(186, 230, 253, ${(1 - ripplePhase) * 0.45})`;
      ctx.lineWidth = Math.max(1, 2.2 * rp.scale);
      ctx.beginPath();
      ctx.ellipse(
        rp.x,
        rp.y + 8 * rp.scale,
        (16 + ripplePhase * 34) * rp.scale,
        (5 + ripplePhase * 10) * rp.scale,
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
    const p = project(proj, buoy.side * 2.38, buoy.z, 0);
    const bob = Math.sin(time * 4.2 + buoy.bobPhase) * 4.5 * p.scale;
    const s = p.scale;
    ctx.save();
    ctx.translate(p.x, p.y + bob);

    ctx.strokeStyle = 'rgba(224, 242, 254, 0.65)';
    ctx.lineWidth = Math.max(1, 2 * s);
    ctx.beginPath();
    ctx.ellipse(0, 4 * s, 20 * s, 6 * s, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = buoy.color;
    ctx.strokeStyle = '#0f2942';
    ctx.lineWidth = Math.max(1, 2 * s);
    ctx.beginPath();
    ctx.moveTo(-12 * s, 4 * s);
    ctx.lineTo(-8 * s, -22 * s);
    ctx.lineTo(8 * s, -22 * s);
    ctx.lineTo(12 * s, 4 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-10 * s, -12 * s, 20 * s, 6 * s);

    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(0, -25 * s, 4.5 * s, 0, Math.PI * 2);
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
  env: EnvTheme
): void {
  const farLeft = project(proj, -1.5, proj.zMax, 0);
  const farRight = project(proj, 1.5, proj.zMax, 0);
  const nearLeft = project(proj, -1.5, -5.5, 0);
  const nearRight = project(proj, 1.5, -5.5, 0);

  ctx.fillStyle = env.nightFactor > 0.35 ? 'rgba(2, 6, 23, 0.56)' : 'rgba(7, 35, 62, 0.42)';
  ctx.beginPath();
  ctx.moveTo(farLeft.x - 10, farLeft.y);
  ctx.lineTo(farRight.x + 10, farRight.y);
  ctx.lineTo(nearRight.x + 34, nearRight.y + 18);
  ctx.lineTo(nearLeft.x - 34, nearLeft.y + 18);
  ctx.closePath();
  ctx.fill();

  const deckGrad = ctx.createLinearGradient(0, proj.yHorizon, 0, proj.height);
  if (env.nightFactor > 0.35) {
    deckGrad.addColorStop(0, '#33293a');
    deckGrad.addColorStop(0.5, '#4c3a4e');
    deckGrad.addColorStop(1, '#3b2c3d');
  } else if (env.sunsetFactor > 0.2) {
    deckGrad.addColorStop(0, '#854d2b');
    deckGrad.addColorStop(0.5, '#b66f3f');
    deckGrad.addColorStop(1, '#96582f');
  } else {
    deckGrad.addColorStop(0, '#9a6332');
    deckGrad.addColorStop(0.5, '#c68a51');
    deckGrad.addColorStop(1, '#a96c35');
  }
  ctx.fillStyle = deckGrad;
  ctx.beginPath();
  ctx.moveTo(farLeft.x, farLeft.y);
  ctx.lineTo(farRight.x, farRight.y);
  ctx.lineTo(nearRight.x, nearRight.y);
  ctx.lineTo(nearLeft.x, nearLeft.y);
  ctx.closePath();
  ctx.fill();

  const plankLen = 2.6;
  const startIndex = Math.floor(distance / plankLen);
  const endIndex = startIndex + Math.ceil(proj.zMax / plankLen) + 2;

  for (let i = startIndex; i < endIndex; i++) {
    const z0 = i * plankLen - distance;
    const z1 = (i + 1) * plankLen - distance;
    if (z1 <= -5.5 || z0 >= proj.zMax) continue;

    const lz0 = project(proj, -1.5, Math.max(-5.5, z0), 0);
    const rz0 = project(proj, 1.5, Math.max(-5.5, z0), 0);
    const lz1 = project(proj, -1.5, Math.min(proj.zMax, z1), 0);
    const rz1 = project(proj, 1.5, Math.min(proj.zMax, z1), 0);

    const tone =
      env.nightFactor > 0.35
        ? i % 2 === 0
          ? 'rgba(56, 189, 248, 0.08)'
          : 'rgba(15, 23, 42, 0.24)'
        : i % 2 === 0
          ? 'rgba(254, 215, 170, 0.16)'
          : 'rgba(92, 51, 20, 0.14)';
    ctx.fillStyle = tone;
    ctx.beginPath();
    ctx.moveTo(lz1.x, lz1.y);
    ctx.lineTo(rz1.x, rz1.y);
    ctx.lineTo(rz0.x, rz0.y);
    ctx.lineTo(lz0.x, lz0.y);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = env.nightFactor > 0.35 ? 'rgba(15, 23, 42, 0.56)' : 'rgba(72, 39, 14, 0.42)';
    ctx.lineWidth = Math.max(1, lz0.scale * 2.2);
    ctx.beginPath();
    ctx.moveTo(lz0.x, lz0.y);
    ctx.lineTo(rz0.x, rz0.y);
    ctx.stroke();
  }

  if (turboActive || feverActive) {
    const sheen = ctx.createLinearGradient(0, proj.yHorizon, 0, proj.height);
    sheen.addColorStop(0, feverActive ? 'rgba(250, 204, 21, 0.24)' : 'rgba(34, 211, 238, 0.2)');
    sheen.addColorStop(1, feverActive ? 'rgba(34, 211, 238, 0.26)' : 'rgba(250, 204, 21, 0.24)');
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.moveTo(farLeft.x, farLeft.y);
    ctx.lineTo(farRight.x, farRight.y);
    ctx.lineTo(nearRight.x, nearRight.y);
    ctx.lineTo(nearLeft.x, nearLeft.y);
    ctx.closePath();
    ctx.fill();
  }

  for (const laneEdge of [-0.5, 0.5]) {
    const f = project(proj, laneEdge, proj.zMax, 0);
    const n = project(proj, laneEdge, -5.5, 0);
    ctx.strokeStyle = feverActive
      ? 'rgba(250, 204, 21, 0.95)'
      : turboActive
        ? 'rgba(254, 240, 138, 0.94)'
        : env.nightFactor > 0.35
          ? 'rgba(34, 211, 238, 0.65)'
          : 'rgba(255, 247, 237, 0.72)';
    ctx.lineWidth = Math.max(2, proj.trackWidthBottom * 0.014);
    ctx.setLineDash([14, 10]);
    ctx.lineDashOffset = (distance * 12) % 24;
    ctx.beginPath();
    ctx.moveTo(f.x, f.y);
    ctx.lineTo(n.x, n.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  for (const side of [-1, 1] as const) {
    const f = project(proj, side * 1.5, proj.zMax, 0);
    const n = project(proj, side * 1.5, -5.5, 0);
    ctx.strokeStyle = env.nightFactor > 0.35 ? '#1e293b' : '#6c3c16';
    ctx.lineWidth = Math.max(4, proj.trackWidthBottom * 0.026);
    ctx.beginPath();
    ctx.moveTo(f.x, f.y);
    ctx.lineTo(n.x, n.y);
    ctx.stroke();

    ctx.strokeStyle =
      env.nightFactor > 0.25
        ? `rgba(34, 211, 238, ${0.45 + env.nightFactor * 0.5})`
        : '#dca36d';
    ctx.lineWidth = Math.max(1.5, proj.trackWidthBottom * 0.008);
    ctx.beginPath();
    ctx.moveTo(f.x, f.y - 1);
    ctx.lineTo(n.x, n.y - 2);
    ctx.stroke();
  }

  // Scrolling wooden posts & gently swaying harbor ropes
  const postSpacing = 12;
  const firstPost = Math.floor(distance / postSpacing);
  const lastPost = firstPost + Math.ceil(proj.zMax / postSpacing) + 1;
  const ropeBounce = Math.sin(time * 3.6) * 3.5;

  for (let i = lastPost; i >= firstPost; i--) {
    const z = i * postSpacing - distance;
    if (z <= -5 || z >= proj.zMax) continue;

    const nextZ = (i + 1) * postSpacing - distance;

    for (const side of [-1, 1] as const) {
      const p = project(proj, side * 1.56, z, 0);
      const s = p.scale;
      const postW = 18 * s;
      const postH = 62 * s;

      if (nextZ < proj.zMax) {
        const pNext = project(proj, side * 1.56, nextZ, 0);
        const midX = (p.x + pNext.x) * 0.5;
        const midY =
          (p.y - postH * 0.72 + pNext.y - 62 * pNext.scale * 0.72) * 0.5 + (16 + ropeBounce) * s;
        ctx.strokeStyle = env.nightFactor > 0.35 ? 'rgba(56, 189, 248, 0.5)' : '#e7d0a6';
        ctx.lineWidth = Math.max(1, 5.5 * s);
        ctx.beginPath();
        ctx.moveTo(pNext.x, pNext.y - 62 * pNext.scale * 0.72);
        ctx.quadraticCurveTo(midX, midY, p.x, p.y - postH * 0.72);
        ctx.stroke();
        ctx.strokeStyle = env.nightFactor > 0.35 ? '#0284c7' : '#8d6e4c';
        ctx.lineWidth = Math.max(0.8, 1.5 * s);
        ctx.stroke();
      }

      ctx.fillStyle = env.nightFactor > 0.35 ? '#334155' : '#7c4a1d';
      ctx.strokeStyle = env.nightFactor > 0.35 ? '#0f172a' : '#3b210b';
      ctx.lineWidth = Math.max(1, 2.2 * s);
      ctx.beginPath();
      ctx.roundRect(p.x - postW / 2, p.y - postH, postW, postH + 8 * s, 4 * s);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = env.nightFactor > 0.35 ? '#475569' : '#b4743f';
      ctx.fillRect(p.x - postW * 0.25, p.y - postH + 4 * s, postW * 0.28, postH - 4 * s);

      ctx.fillStyle = env.nightFactor > 0.35 ? '#22d3ee' : '#e7d0a6';
      ctx.fillRect(p.x - postW * 0.55, p.y - postH * 0.76, postW * 1.1, 7 * s);

      if (env.nightFactor > 0.2) {
        const lampGlow = 0.45 + 0.35 * Math.sin(time * 5 + i);
        const lampColor = i % 2 === 0 ? `rgba(34, 211, 238, ${lampGlow * env.nightFactor})` : `rgba(250, 204, 21, ${lampGlow * env.nightFactor})`;
        ctx.save();
        ctx.fillStyle = lampColor;
        ctx.beginPath();
        ctx.arc(p.x, p.y - postH - 3 * s, 11 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = i % 2 === 0 ? '#67e8f9' : '#fef08a';
        ctx.beginPath();
        ctx.arc(p.x, p.y - postH - 3 * s, 4 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }
}

function drawCollectible(
  ctx: CanvasRenderingContext2D,
  proj: Projection,
  assets: GameAssets,
  c: CollectibleEntity,
  time: number,
  player: PlayerState
): void {
  const bob = Math.sin(time * 5.2 + c.bobPhase) * 0.085;
  const ground = project(proj, c.laneX, c.z, 0);
  const pos = project(proj, c.laneX, c.z, c.yWorld + bob);
  const s = pos.scale;

  const heightShrink = Math.max(0.42, 1 - c.yWorld * 0.42);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
  ctx.beginPath();
  ctx.ellipse(
    ground.x,
    ground.y,
    25 * ground.scale * heightShrink,
    8.5 * ground.scale * heightShrink,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  if (c.kind === 'fish' && c.yWorld > 0.35) {
    const pulse = (time * 1.8 + c.bobPhase) % 1;
    ctx.strokeStyle = `rgba(56, 189, 248, ${(1 - pulse) * 0.72})`;
    ctx.lineWidth = Math.max(1, 2.5 * ground.scale);
    ctx.beginPath();
    ctx.ellipse(
      ground.x,
      ground.y,
      (16 + pulse * 26) * ground.scale,
      (5 + pulse * 9) * ground.scale,
      0,
      0,
      Math.PI * 2
    );
    ctx.stroke();
  }

  if (c.magnetized && player.turboTimer > 0) {
    const pPos = project(proj, player.laneX, 0, player.y + 0.5);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.58)';
    ctx.lineWidth = Math.max(1.5, 4 * s);
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    ctx.lineTo(pPos.x, pPos.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  const isCoin = c.kind === 'coin';
  const iconSize = (isCoin ? 56 : c.kind === 'banana' ? 68 : 76) * s * (c.isGolden ? 1.15 : 1);

  const glowR = iconSize * 0.76;
  const glow = ctx.createRadialGradient(
    pos.x,
    pos.y - iconSize * 0.36,
    2,
    pos.x,
    pos.y - iconSize * 0.36,
    glowR
  );
  glow.addColorStop(0, c.isGolden ? 'rgba(254, 240, 138, 0.92)' : COLLECTIBLE_GLOW[c.kind]);
  glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y - iconSize * 0.36, glowR, 0, Math.PI * 2);
  ctx.fill();

  if (c.isGolden) {
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = Math.max(2, 4 * s);
    ctx.beginPath();
    ctx.arc(pos.x, pos.y - iconSize * 0.38, iconSize * 0.56, 0, Math.PI * 2);
    ctx.stroke();
  }

  const sprite = c.kind === 'coin' ? assets.coinSprite : assets.items[c.kind];
  ctx.save();
  ctx.translate(pos.x, pos.y - iconSize * 0.36);

  if (isCoin) {
    // Crisp 3D coin-spin illusion!
    const spinX = Math.max(0.22, Math.abs(Math.cos(time * 4.8 + c.bobPhase)));
    ctx.scale(spinX, 1);
  } else {
    const wobble = Math.sin(time * 4.2 + c.bobPhase) * 0.08;
    ctx.rotate(wobble);
  }

  if (c.isGolden) {
    ctx.filter = 'brightness(1.2) saturate(1.5) drop-shadow(0 0 8px #facc15)';
  }
  ctx.drawImage(sprite, -iconSize / 2, -iconSize / 2, iconSize, iconSize);
  ctx.restore();
}

function drawObstacle(
  ctx: CanvasRenderingContext2D,
  proj: Projection,
  o: ObstacleEntity,
  time: number
): void {
  const base = project(proj, o.lane, o.z, 0);
  const s = base.scale;
  const w = base.laneWidth * 0.84;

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
  ctx.strokeStyle = '#0f2942';
  ctx.lineWidth = Math.max(1.5, 3.4 * s);

  if (!o.smashed) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
    ctx.beginPath();
    ctx.ellipse(0, 3 * s, w * 0.52, 11 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (o.kind === 'low') {
    drawLowObstacle(ctx, w, s, o.variant, time);
  } else if (o.kind === 'high') {
    drawHighObstacle(ctx, w, s, o.variant, time);
  } else {
    drawFullObstacle(ctx, w, s, o.variant, time);
  }

  ctx.restore();
}

function drawLowObstacle(
  ctx: CanvasRenderingContext2D,
  w: number,
  s: number,
  variant: number,
  time: number
): void {
  const h = w * 0.42;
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
      ctx.roundRect(dx - bw / 2, -h * 1.05, bw, h * 1.05, 10 * s);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#475569';
      ctx.fillRect(dx - bw * 0.5, -h * 0.82, bw, 5 * s);
      ctx.fillRect(dx - bw * 0.5, -h * 0.28, bw, 5 * s);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.fillRect(dx - bw * 0.26, -h * 0.9, bw * 0.16, h * 0.78);
    }
  } else {
    ctx.fillStyle = '#d6b47c';
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.42, w * 0.46, h * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0f766e';
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.54, w * 0.36, h * 0.32, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f97316';
    for (const fx of [-w * 0.24, 0, w * 0.24]) {
      ctx.beginPath();
      ctx.arc(fx, -h * 0.72, 6 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Clear pulsing jump chevron telegraph
  if (s > 0.33) {
    const bounce = Math.sin(time * 7) * 4 * s;
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.95)';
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
  s: number,
  variant: number,
  time: number
): void {
  const totalH = w * 1.18;
  const gapY = w * 0.56;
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

    const sway = Math.sin(time * 3.8) * 0.04;
    ctx.save();
    ctx.translate(0, -totalH + 10 * s);
    ctx.rotate(sway);
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.roundRect(-w * 0.4, 2 * s, w * 0.8, totalH - gapY - 12 * s, 6 * s);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-w * 0.36, 8 * s, w * 0.72, 8 * s);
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
    ctx.moveTo(-w * 0.45, -gapY - 16 * s);
    ctx.lineTo(w * 0.45, -gapY - 16 * s);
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
      ctx.lineTo(fx, -gapY - 4 * s + Math.sin(time * 8 + i) * 3 * s);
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
    const arrowY = -gapY * 0.45 + Math.sin(time * 7) * 4 * s;
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.96)';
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
  s: number,
  variant: number,
  time: number
): void {
  const h = w * 1.12;
  if (variant === 0) {
    const rock = Math.sin(time * 3) * 0.025;
    ctx.save();
    ctx.rotate(rock);
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(-w * 0.48, -h * 0.25);
    ctx.lineTo(w * 0.48, -h * 0.25);
    ctx.lineTo(w * 0.34, 0);
    ctx.lineTo(-w * 0.34, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.roundRect(-w * 0.46, -h * 0.45, w * 0.92, h * 0.22, 6 * s);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.roundRect(-w * 0.3, -h * 0.88, w * 0.6, h * 0.44, 8 * s);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#bae6fd';
    ctx.beginPath();
    ctx.roundRect(-w * 0.22, -h * 0.78, w * 0.44, h * 0.22, 4 * s);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#7c4a1d';
    ctx.lineWidth = Math.max(2, 5 * s);
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.88);
    ctx.lineTo(0, -h * 1.15);
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(0, -h * 1.14);
    ctx.lineTo(w * 0.22, -h * 1.06);
    ctx.lineTo(0, -h * 0.98);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#0f2942';
    ctx.lineWidth = Math.max(1.2, 2.2 * s);
    ctx.stroke();
    ctx.restore();
  } else if (variant === 1) {
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.moveTo(-w * 0.46, 0);
    ctx.lineTo(-w * 0.42, -h * 0.56);
    ctx.lineTo(-w * 0.14, -h * 0.94);
    ctx.lineTo(w * 0.22, -h * 0.86);
    ctx.lineTo(w * 0.46, -h * 0.42);
    ctx.lineTo(w * 0.42, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.89);
    ctx.lineTo(w * 0.22, -h * 0.86);
    ctx.lineTo(w * 0.46, -h * 0.42);
    ctx.lineTo(w * 0.42, 0);
    ctx.lineTo(-w * 0.05, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.ellipse(-w * 0.06, -h * 0.78, w * 0.24, h * 0.11, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
    ctx.beginPath();
    ctx.ellipse(-w * 0.2, -h * 0.55, w * 0.08, h * 0.12, 0.35, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.roundRect(-w * 0.44, -h * 0.5, w * 0.88, h * 0.5, 5 * s);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#7c4a1d';
    ctx.fillRect(-w * 0.42, -h * 0.94, w * 0.09, h * 0.46);
    ctx.strokeRect(-w * 0.42, -h * 0.94, w * 0.09, h * 0.46);
    ctx.fillRect(w * 0.33, -h * 0.94, w * 0.09, h * 0.46);
    ctx.strokeRect(w * 0.33, -h * 0.94, w * 0.09, h * 0.46);

    const stripes = 5;
    const sw = (w * 0.98) / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#0ea5e9' : '#ffffff';
      ctx.beginPath();
      ctx.rect(-w * 0.49 + i * sw, -h * 1.02, sw, h * 0.22);
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = '#bae6fd';
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.52, w * 0.3, h * 0.07, 0, 0, Math.PI * 2);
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
}

function drawSpeedLines(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  intensity = 1
): void {
  ctx.save();
  ctx.strokeStyle = `rgba(224, 242, 254, ${(0.38 * intensity).toFixed(2)})`;
  ctx.lineWidth = 2.6 + intensity * 0.8;
  ctx.lineCap = 'round';
  for (let i = 0; i < 14; i++) {
    const side = i % 2 === 0 ? 0 : 1;
    const progress = (time * (3.8 + intensity * 1.4) + i * 0.31) % 1;
    const x = side === 0 ? width * (0.04 + progress * 0.14) : width * (0.96 - progress * 0.14);
    const y = height * ((i * 0.17 + progress * 0.6) % 1);
    const len = 45 + (i % 3) * 28;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (side === 0 ? -12 : 12), y + len);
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
      ctx.lineWidth = 1.6;
    }

    switch (p.shape) {
      case 'bubble':
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath();
        ctx.arc(-p.size * 0.32, -p.size * 0.32, p.size * 0.28, 0, Math.PI * 2);
        ctx.fill();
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
    const alpha = t < 0.7 ? 1 : Math.max(0, 1 - (t - 0.7) / 0.3);
    const pop = t < 0.14 ? 0.65 + (t / 0.14) * 0.52 : 1.0;
    const hasHebrew = /[\u0590-\u05FF]/.test(ft.text);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(ft.x, ft.y);
    ctx.scale(ft.scale * pop, ft.scale * pop);
    ctx.font = '900 24px Rubik, Heebo, system-ui, sans-serif';
    ctx.direction = hasHebrew ? 'rtl' : 'ltr';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = ft.stroke;
    ctx.strokeText(ft.text, 0, 0);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, 0, 0);
    ctx.restore();
  }
}

import { GameAssets } from './assets';
import {
  CloudEntity,
  CollectibleEntity,
  CollectibleKind,
  FloatingText,
  ObstacleEntity,
  Particle,
  PlayerState,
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

export function computeProjection(width: number, height: number): Projection {
  const isPortrait = width < 540 || height > width * 1.1;
  const trackWidthBottom = isPortrait
    ? width * 0.92
    : Math.min(width * 0.62, height * 0.72);
  return {
    width,
    height,
    centerX: width * 0.5,
    yHorizon: height * 0.30,
    yPlayer: height * 0.835,
    focal: 18,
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
  player: PlayerState;
  obstacles: ObstacleEntity[];
  collectibles: CollectibleEntity[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  clouds: CloudEntity[];
  seagulls: SeagullEntity[];
  buoys: SceneryBuoy[];
  isTitleDemo: boolean;
}

const COLLECTIBLE_GLOW: Record<CollectibleKind, string> = {
  hummus: 'rgba(250, 204, 21, 0.52)',
  banana: 'rgba(253, 224, 71, 0.36)',
  eggplant: 'rgba(192, 132, 252, 0.45)',
  beans: 'rgba(251, 146, 60, 0.5)',
  fish: 'rgba(56, 189, 248, 0.5)',
};

export function renderGame(
  ctx: CanvasRenderingContext2D,
  assets: GameAssets,
  state: RenderState
): void {
  const { width, height, time, distance, player } = state;
  const proj = computeProjection(width, height);

  ctx.save();
  ctx.translate(state.shakeX, state.shakeY);

  // 1. Sky, Sun, Clouds, Islands, Seagulls
  drawSkyAndHorizon(ctx, proj, state);

  // 2. Sparkling Ocean & Buoys
  drawOceanAndWaves(ctx, proj, time, distance, state.buoys);

  // 3. Wooden Fishing Pier Track & Posts
  drawPierDeck(ctx, proj, distance, player.turboTimer > 0);

  // 4. Depth-sorted entities + Leroy at z=0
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
    draw: () => drawLeroy(ctx, proj, assets, player, time, state.isTitleDemo),
  });

  drawList.sort((a, b) => b.z - a.z);
  for (const entry of drawList) {
    entry.draw();
  }

  // 5. Turbo speed lines around edges
  if (player.turboTimer > 0) {
    drawSpeedLines(ctx, width, height, time);
  }

  // 6. Particles
  drawParticles(ctx, state.particles);

  // 7. Floating Hebrew callouts
  drawFloatingTexts(ctx, state.floatingTexts);

  ctx.restore();
}

function drawSkyAndHorizon(
  ctx: CanvasRenderingContext2D,
  proj: Projection,
  state: RenderState
): void {
  const { width, yHorizon } = proj;
  const { time } = state;

  // Sunlit sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, yHorizon + 12);
  skyGrad.addColorStop(0, '#0284c7');
  skyGrad.addColorStop(0.55, '#38bdf8');
  skyGrad.addColorStop(0.88, '#bae6fd');
  skyGrad.addColorStop(1, '#fef9c3');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-20, -20, width + 40, yHorizon + 42);

  // Radiant tropical sun
  const sunX = width * 0.22;
  const sunY = yHorizon * 0.38;
  const sunR = Math.min(width, proj.height) * 0.085;

  // Rotating gentle sunbeams
  ctx.save();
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

  const sunGlow = ctx.createRadialGradient(sunX, sunY, sunR * 0.2, sunX, sunY, sunR * 2.5);
  sunGlow.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
  sunGlow.addColorStop(0.4, 'rgba(253, 224, 71, 0.4)');
  sunGlow.addColorStop(1, 'rgba(253, 224, 71, 0)');
  ctx.fillStyle = sunGlow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR * 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR * 0.72, 0, Math.PI * 2);
  ctx.fill();

  // Clouds
  for (const cl of state.clouds) {
    const cx = cl.x * width;
    const cy = cl.y * proj.height;
    const s = cl.scale * Math.min(width / 390, 1.35);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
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
    ctx.fillStyle = 'rgba(186, 230, 253, 0.4)';
    ctx.beginPath();
    ctx.ellipse(2, 9, 30, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Distant tropical islands at horizon
  drawIsland(ctx, width * 0.14, yHorizon + 2, width * 0.22, yHorizon * 0.22, '#22a06b');
  drawIsland(ctx, width * 0.87, yHorizon + 2, width * 0.26, yHorizon * 0.26, '#15803d');

  // Tiny distant lighthouse on right island
  const lhX = width * 0.82;
  const lhY = yHorizon - yHorizon * 0.12;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(lhX - 3, lhY - 16, 6, 16);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(lhX - 3, lhY - 12, 6, 4);
  ctx.fillRect(lhX - 4, lhY - 20, 8, 4);

  // Seagulls
  ctx.strokeStyle = '#0f2942';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (const g of state.seagulls) {
    const gx = g.x * width;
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

  // Warm sandy beach rim
  ctx.fillStyle = '#fde68a';
  ctx.fillRect(cx - w * 0.44, baseY - 3, w * 0.88, 3);
}

function drawOceanAndWaves(
  ctx: CanvasRenderingContext2D,
  proj: Projection,
  time: number,
  distance: number,
  buoys: SceneryBuoy[]
): void {
  const { width, height, yHorizon } = proj;

  const oceanGrad = ctx.createLinearGradient(0, yHorizon, 0, height);
  oceanGrad.addColorStop(0, '#0ea5e9');
  oceanGrad.addColorStop(0.25, '#0284c7');
  oceanGrad.addColorStop(1, '#0c4a6e');
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(-20, yHorizon, width + 40, height - yHorizon + 24);

  // Horizon sparkling line
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.fillRect(0, yHorizon, width, 2);

  // Perspective wave crests synced to run speed
  const waveSpacing = 9;
  const offset = distance % waveSpacing;
  for (let i = 0; i < 12; i++) {
    const z = i * waveSpacing - offset + 2;
    if (z <= 0 || z > proj.zMax) continue;
    const p = project(proj, 0, z, 0);
    const alpha = Math.min(0.42, p.t * 0.48);
    ctx.strokeStyle = `rgba(224, 242, 254, ${alpha})`;
    ctx.lineWidth = Math.max(1, p.scale * 3);
    const crestW = 28 + p.scale * 54;
    const shimmer = Math.sin(time * 3 + i * 1.4) * 14 * p.scale;

    // Left water crests
    const lx = p.x - p.laneWidth * 2.25 + shimmer;
    ctx.beginPath();
    ctx.moveTo(lx - crestW * 0.5, p.y);
    ctx.quadraticCurveTo(lx, p.y - 4 * p.scale, lx + crestW * 0.5, p.y);
    ctx.stroke();

    // Right water crests
    const rx = p.x + p.laneWidth * 2.25 - shimmer;
    ctx.beginPath();
    ctx.moveTo(rx - crestW * 0.5, p.y);
    ctx.quadraticCurveTo(rx, p.y - 4 * p.scale, rx + crestW * 0.5, p.y);
    ctx.stroke();
  }

  // Sun sparkles on left sea
  for (let i = 0; i < 14; i++) {
    const t = i / 13;
    const sy = yHorizon + 8 + t * (height - yHorizon) * 0.44;
    const sx = width * 0.22 + Math.sin(time * 2.6 + i * 2.1) * (10 + t * 28);
    const sw = 10 + t * 28 + Math.sin(time * 5 + i) * 5;
    const sh = 2 + t * 2.2;
    ctx.fillStyle = `rgba(254, 249, 195, ${0.42 + (1 - t) * 0.28})`;
    ctx.beginPath();
    ctx.ellipse(sx, sy, sw * 0.5, sh * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bobbing ocean buoys
  for (const buoy of buoys) {
    if (buoy.z <= -3 || buoy.z > proj.zMax - 4) continue;
    const p = project(proj, buoy.side * 2.38, buoy.z, 0);
    const bob = Math.sin(time * 4.2 + buoy.bobPhase) * 4 * p.scale;
    const s = p.scale;
    ctx.save();
    ctx.translate(p.x, p.y + bob);

    // Water ring
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.65)';
    ctx.lineWidth = Math.max(1, 2 * s);
    ctx.beginPath();
    ctx.ellipse(0, 4 * s, 20 * s, 6 * s, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Buoy body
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

    // White nautical stripe
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-10 * s, -12 * s, 20 * s, 6 * s);

    // Top lamp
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
  turboActive: boolean
): void {
  const farLeft = project(proj, -1.5, proj.zMax, 0);
  const farRight = project(proj, 1.5, proj.zMax, 0);
  const nearLeft = project(proj, -1.5, -5.5, 0);
  const nearRight = project(proj, 1.5, -5.5, 0);

  // Dark water shadow beneath pier deck edges
  ctx.fillStyle = 'rgba(7, 35, 62, 0.42)';
  ctx.beginPath();
  ctx.moveTo(farLeft.x - 10, farLeft.y);
  ctx.lineTo(farRight.x + 10, farRight.y);
  ctx.lineTo(nearRight.x + 34, nearRight.y + 18);
  ctx.lineTo(nearLeft.x - 34, nearLeft.y + 18);
  ctx.closePath();
  ctx.fill();

  // Base warm oak wooden deck
  const deckGrad = ctx.createLinearGradient(0, proj.yHorizon, 0, proj.height);
  deckGrad.addColorStop(0, '#9a6332');
  deckGrad.addColorStop(0.5, '#c68a51');
  deckGrad.addColorStop(1, '#a96c35');
  ctx.fillStyle = deckGrad;
  ctx.beginPath();
  ctx.moveTo(farLeft.x, farLeft.y);
  ctx.lineTo(farRight.x, farRight.y);
  ctx.lineTo(nearRight.x, nearRight.y);
  ctx.lineTo(nearLeft.x, nearLeft.y);
  ctx.closePath();
  ctx.fill();

  // Alternating horizontal scrolling planks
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

    const tone = i % 2 === 0 ? 'rgba(254, 215, 170, 0.16)' : 'rgba(92, 51, 20, 0.14)';
    ctx.fillStyle = tone;
    ctx.beginPath();
    ctx.moveTo(lz1.x, lz1.y);
    ctx.lineTo(rz1.x, rz1.y);
    ctx.lineTo(rz0.x, rz0.y);
    ctx.lineTo(lz0.x, lz0.y);
    ctx.closePath();
    ctx.fill();

    // Seam line between planks
    ctx.strokeStyle = 'rgba(72, 39, 14, 0.42)';
    ctx.lineWidth = Math.max(1, lz0.scale * 2.2);
    ctx.beginPath();
    ctx.moveTo(lz0.x, lz0.y);
    ctx.lineTo(rz0.x, rz0.y);
    ctx.stroke();
  }

  // Turbo golden sheen along pier
  if (turboActive) {
    const sheen = ctx.createLinearGradient(0, proj.yHorizon, 0, proj.height);
    sheen.addColorStop(0, 'rgba(34, 211, 238, 0.18)');
    sheen.addColorStop(1, 'rgba(250, 204, 21, 0.22)');
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.moveTo(farLeft.x, farLeft.y);
    ctx.lineTo(farRight.x, farRight.y);
    ctx.lineTo(nearRight.x, nearRight.y);
    ctx.lineTo(nearLeft.x, nearLeft.y);
    ctx.closePath();
    ctx.fill();
  }

  // Clear 3-lane painted sunlit rope dividers
  for (const laneEdge of [-0.5, 0.5]) {
    const f = project(proj, laneEdge, proj.zMax, 0);
    const n = project(proj, laneEdge, -5.5, 0);
    ctx.strokeStyle = turboActive ? 'rgba(254, 240, 138, 0.92)' : 'rgba(255, 247, 237, 0.72)';
    ctx.lineWidth = Math.max(2, proj.trackWidthBottom * 0.014);
    ctx.setLineDash([14, 10]);
    ctx.lineDashOffset = (distance * 12) % 24;
    ctx.beginPath();
    ctx.moveTo(f.x, f.y);
    ctx.lineTo(n.x, n.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Outer wooden side beams
  for (const side of [-1, 1] as const) {
    const f = project(proj, side * 1.5, proj.zMax, 0);
    const n = project(proj, side * 1.5, -5.5, 0);
    ctx.strokeStyle = '#6c3c16';
    ctx.lineWidth = Math.max(4, proj.trackWidthBottom * 0.026);
    ctx.beginPath();
    ctx.moveTo(f.x, f.y);
    ctx.lineTo(n.x, n.y);
    ctx.stroke();

    ctx.strokeStyle = '#dca36d';
    ctx.lineWidth = Math.max(1.5, proj.trackWidthBottom * 0.008);
    ctx.beginPath();
    ctx.moveTo(f.x, f.y - 1);
    ctx.lineTo(n.x, n.y - 2);
    ctx.stroke();
  }

  // Scrolling wooden pier posts & sagging harbor ropes rushing past!
  const postSpacing = 12;
  const firstPost = Math.floor(distance / postSpacing);
  const lastPost = firstPost + Math.ceil(proj.zMax / postSpacing) + 1;

  for (let i = lastPost; i >= firstPost; i--) {
    const z = i * postSpacing - distance;
    if (z <= -5 || z >= proj.zMax) continue;

    const nextZ = (i + 1) * postSpacing - distance;

    for (const side of [-1, 1] as const) {
      const p = project(proj, side * 1.56, z, 0);
      const s = p.scale;
      const postW = 18 * s;
      const postH = 62 * s;

      // Rope connecting to the farther post
      if (nextZ < proj.zMax) {
        const pNext = project(proj, side * 1.56, nextZ, 0);
        const midX = (p.x + pNext.x) * 0.5;
        const midY = (p.y - postH * 0.72 + pNext.y - 62 * pNext.scale * 0.72) * 0.5 + 16 * s;
        ctx.strokeStyle = '#e7d0a6';
        ctx.lineWidth = Math.max(1, 5.5 * s);
        ctx.beginPath();
        ctx.moveTo(pNext.x, pNext.y - 62 * pNext.scale * 0.72);
        ctx.quadraticCurveTo(midX, midY, p.x, p.y - postH * 0.72);
        ctx.stroke();
        ctx.strokeStyle = '#8d6e4c';
        ctx.lineWidth = Math.max(0.8, 1.5 * s);
        ctx.stroke();
      }

      // Post body
      ctx.fillStyle = '#7c4a1d';
      ctx.strokeStyle = '#3b210b';
      ctx.lineWidth = Math.max(1, 2.2 * s);
      ctx.beginPath();
      ctx.roundRect(p.x - postW / 2, p.y - postH, postW, postH + 8 * s, 4 * s);
      ctx.fill();
      ctx.stroke();

      // Post highlight + rope cap
      ctx.fillStyle = '#b4743f';
      ctx.fillRect(p.x - postW * 0.25, p.y - postH + 4 * s, postW * 0.28, postH - 4 * s);

      ctx.fillStyle = '#e7d0a6';
      ctx.fillRect(p.x - postW * 0.55, p.y - postH * 0.76, postW * 1.1, 7 * s);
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

  // Ground shadow ellipse (smaller when fish is high in the air)
  const heightShrink = Math.max(0.45, 1 - c.yWorld * 0.42);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
  ctx.beginPath();
  ctx.ellipse(ground.x, ground.y, 26 * ground.scale * heightShrink, 9 * ground.scale * heightShrink, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle water splash halo underneath elevated mid-air fish
  if (c.kind === 'fish' && c.yWorld > 0.35) {
    const pulse = (time * 1.8 + c.bobPhase) % 1;
    ctx.strokeStyle = `rgba(56, 189, 248, ${(1 - pulse) * 0.7})`;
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

  // Magnet trail line during Bean Jet Turbo
  if (c.magnetized && player.turboTimer > 0) {
    const pPos = project(proj, player.laneX, 0, player.y + 0.5);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
    ctx.lineWidth = Math.max(1.5, 4 * s);
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    ctx.lineTo(pPos.x, pPos.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  const iconSize = (c.kind === 'banana' ? 68 : 76) * s * (c.isGolden ? 1.15 : 1);

  // Soft radial glow behind item
  const glowR = iconSize * 0.76;
  const glow = ctx.createRadialGradient(pos.x, pos.y - iconSize * 0.36, 2, pos.x, pos.y - iconSize * 0.36, glowR);
  glow.addColorStop(0, c.isGolden ? 'rgba(254, 240, 138, 0.92)' : COLLECTIBLE_GLOW[c.kind]);
  glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y - iconSize * 0.36, glowR, 0, Math.PI * 2);
  ctx.fill();

  // Golden bean sparkle ring
  if (c.isGolden) {
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = Math.max(2, 4 * s);
    ctx.beginPath();
    ctx.arc(pos.x, pos.y - iconSize * 0.38, iconSize * 0.56, 0, Math.PI * 2);
    ctx.stroke();
  }

  const sprite = assets.items[c.kind];
  ctx.save();
  ctx.translate(pos.x, pos.y - iconSize * 0.36);
  const wobble = Math.sin(time * 4.2 + c.bobPhase) * 0.08;
  ctx.rotate(wobble);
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
  const strokeW = Math.max(1.5, 3.4 * s);
  ctx.strokeStyle = '#0f2942';
  ctx.lineWidth = strokeW;

  // Ground shadow
  if (!o.smashed) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
    ctx.beginPath();
    ctx.ellipse(0, 3 * s, w * 0.52, 11 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (o.kind === 'low') {
    drawLowObstacle(ctx, w, s, o.variant);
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
  variant: number
): void {
  const h = w * 0.44;
  if (variant === 0) {
    // Wooden fishing crate
    ctx.fillStyle = '#d98a3f';
    ctx.beginPath();
    ctx.roundRect(-w * 0.46, -h, w * 0.92, h, 6 * s);
    ctx.fill();
    ctx.stroke();

    // Inner recessed panel
    ctx.fillStyle = '#b46926';
    ctx.fillRect(-w * 0.36, -h * 0.82, w * 0.72, h * 0.64);

    // Diagonal brace slats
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

    // Top hazard jump rim
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-w * 0.44, -h - 4 * s, w * 0.88, 7 * s);
    ctx.strokeRect(-w * 0.44, -h - 4 * s, w * 0.88, 7 * s);
  } else if (variant === 1) {
    // Pair of low wooden harbor barrels
    for (const dx of [-w * 0.22, w * 0.22]) {
      const bw = w * 0.4;
      ctx.fillStyle = '#9a4f23';
      ctx.beginPath();
      ctx.roundRect(dx - bw / 2, -h * 1.05, bw, h * 1.05, 10 * s);
      ctx.fill();
      ctx.stroke();
      // Iron hoops
      ctx.fillStyle = '#475569';
      ctx.fillRect(dx - bw * 0.5, -h * 0.82, bw, 5 * s);
      ctx.fillRect(dx - bw * 0.5, -h * 0.28, bw, 5 * s);
      // Highlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.fillRect(dx - bw * 0.26, -h * 0.9, bw * 0.16, h * 0.78);
    }
  } else {
    // Coiled harbor rope & tangled fishing net pile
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

    // Cork floaters
    ctx.fillStyle = '#f97316';
    for (const fx of [-w * 0.24, 0, w * 0.24]) {
      ctx.beginPath();
      ctx.arc(fx, -h * 0.72, 6 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Upward subtle chevron hint on close low obstacles
  if (s > 0.36) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = Math.max(1.5, 3.2 * s);
    ctx.beginPath();
    ctx.moveTo(-10 * s, -h - 14 * s);
    ctx.lineTo(0, -h - 24 * s);
    ctx.lineTo(10 * s, -h - 14 * s);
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
  const gapY = w * 0.52; // generous clear gap underneath for sliding!
  const postW = w * 0.14;

  // Left & right supporting wooden posts
  ctx.fillStyle = '#7c4a1d';
  for (const sx of [-w * 0.44, w * 0.44]) {
    ctx.beginPath();
    ctx.roundRect(sx - postW / 2, -totalH, postW, totalH, 3 * s);
    ctx.fill();
    ctx.stroke();
  }

  if (variant === 0) {
    // Pier archway with hanging warning sign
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

    // Red-and-yellow hazard stripes bar
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-w * 0.36, 8 * s, w * 0.72, 8 * s);
    if (s > 0.32) {
      ctx.fillStyle = '#0f2942';
      ctx.font = `900 ${Math.max(9, Math.round(18 * s))}px Rubik, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('זהירות!', 0, (totalH - gapY) * 0.52);
    }
    ctx.restore();
  } else if (variant === 1) {
    // Overhead ropes with colorful nautical pennant flags
    ctx.strokeStyle = '#e7d0a6';
    ctx.lineWidth = Math.max(2, 6 * s);
    ctx.beginPath();
    ctx.moveTo(-w * 0.45, -gapY - 18 * s);
    ctx.lineTo(w * 0.45, -gapY - 18 * s);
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
      ctx.lineTo(fx, -gapY - 6 * s + Math.sin(time * 8 + i) * 3 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else {
    // Overhead painted harbor crossbar with lifebuoy
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.roundRect(-w * 0.52, -totalH, w * 1.04, totalH - gapY, 8 * s);
    ctx.fill();
    ctx.stroke();

    // Lifebuoy emblem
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

  // Downward chevron arrow pointing to the slide gap underneath
  if (s > 0.34) {
    const arrowY = -gapY * 0.45 + Math.sin(time * 7) * 4 * s;
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.95)';
    ctx.lineWidth = Math.max(2, 4 * s);
    ctx.beginPath();
    ctx.moveTo(-12 * s, arrowY - 8 * s);
    ctx.lineTo(0, arrowY + 4 * s);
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
    // Colorful small fishing boat blocking the lane
    const rock = Math.sin(time * 3) * 0.025;
    ctx.save();
    ctx.rotate(rock);
    // Hull
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(-w * 0.48, -h * 0.25);
    ctx.lineTo(w * 0.48, -h * 0.25);
    ctx.lineTo(w * 0.34, 0);
    ctx.lineTo(-w * 0.34, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // White upper gunwale
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.roundRect(-w * 0.46, -h * 0.45, w * 0.92, h * 0.22, 6 * s);
    ctx.fill();
    ctx.stroke();

    // Wheelhouse cabin
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.roundRect(-w * 0.3, -h * 0.88, w * 0.6, h * 0.44, 8 * s);
    ctx.fill();
    ctx.stroke();

    // Cabin window
    ctx.fillStyle = '#bae6fd';
    ctx.beginPath();
    ctx.roundRect(-w * 0.22, -h * 0.78, w * 0.44, h * 0.22, 4 * s);
    ctx.fill();
    ctx.stroke();

    // Mast & flag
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
    // Giant mossy harbor boulder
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

    // Rock shading facet
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.89);
    ctx.lineTo(w * 0.22, -h * 0.86);
    ctx.lineTo(w * 0.46, -h * 0.42);
    ctx.lineTo(w * 0.42, 0);
    ctx.lineTo(-w * 0.05, 0);
    ctx.closePath();
    ctx.fill();

    // Moss / seaweed cap
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.ellipse(-w * 0.06, -h * 0.78, w * 0.24, h * 0.11, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Specular glint
    ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
    ctx.beginPath();
    ctx.ellipse(-w * 0.2, -h * 0.55, w * 0.08, h * 0.12, 0.35, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Striped fish market stall
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.roundRect(-w * 0.44, -h * 0.5, w * 0.88, h * 0.5, 5 * s);
    ctx.fill();
    ctx.stroke();

    // Poles
    ctx.fillStyle = '#7c4a1d';
    ctx.fillRect(-w * 0.42, -h * 0.94, w * 0.09, h * 0.46);
    ctx.strokeRect(-w * 0.42, -h * 0.94, w * 0.09, h * 0.46);
    ctx.fillRect(w * 0.33, -h * 0.94, w * 0.09, h * 0.46);
    ctx.strokeRect(w * 0.33, -h * 0.94, w * 0.09, h * 0.46);

    // Striped canopy awning
    const stripes = 5;
    const sw = (w * 0.98) / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#0ea5e9' : '#ffffff';
      ctx.beginPath();
      ctx.rect(-w * 0.49 + i * sw, -h * 1.02, sw, h * 0.22);
      ctx.fill();
      ctx.stroke();
    }

    // Little silver fish display on counter
    ctx.fillStyle = '#bae6fd';
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.52, w * 0.3, h * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (s > 0.34) {
      ctx.fillStyle = '#fef08a';
      ctx.font = `900 ${Math.max(9, Math.round(16 * s))}px Rubik, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('דגים', 0, -h * 0.24);
    }
  }
}

function drawLeroy(
  ctx: CanvasRenderingContext2D,
  proj: Projection,
  assets: GameAssets,
  player: PlayerState,
  time: number,
  isTitleDemo: boolean
): void {
  const ground = project(proj, player.laneX, 0, 0);
  const footPos = project(proj, player.laneX, 0, player.y);
  const s = ground.scale;

  // Dynamic ground shadow shrinking smoothly with jump altitude
  const shadowScale = Math.max(0.42, 1 - player.y * 0.48);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
  ctx.beginPath();
  ctx.ellipse(
    ground.x,
    ground.y + 4 * s,
    44 * s * shadowScale,
    13 * s * shadowScale,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  const sprite = assets.leroy;
  const aspect = sprite.width / Math.max(1, sprite.height);
  const baseHeight = proj.trackWidthBottom * 0.44 * s;
  const baseWidth = baseHeight * aspect;

  // Rhythmic procedural running bounce + squash/stretch
  const runBounce = player.isJumping || player.isSliding ? 0 : Math.abs(Math.sin(player.runPhase)) * 11 * s;
  const breath = Math.sin(player.runPhase * 2) * 0.04;
  let sx = player.squashX * (1 - breath * 0.5);
  let sy = player.squashY * (1 + breath * 0.5);
  let rot = player.tilt;

  if (player.isSliding) {
    sx *= 1.24;
    sy *= 0.56;
    rot += 0.14;
  } else if (player.isJumping) {
    sx *= 0.93;
    sy *= 1.07;
  } else if (!isTitleDemo) {
    rot += Math.sin(player.runPhase) * 0.055;
  }

  // Invulnerability shimmer after shield break
  const blinkAlpha =
    player.invulnTimer > 0 && Math.floor(time * 16) % 2 === 0 ? 0.55 : 1;

  ctx.save();
  ctx.globalAlpha = blinkAlpha;
  ctx.translate(footPos.x, footPos.y - runBounce);

  // Crash tumble
  if (player.crashProgress > 0) {
    ctx.rotate(player.crashProgress * -0.95);
    ctx.translate(0, Math.sin(player.crashProgress * Math.PI) * -32);
  }

  // Bean Jet Turbo golden-cyan aura behind Leroy
  if (player.turboTimer > 0) {
    const auraR = baseHeight * 0.62;
    const aura = ctx.createRadialGradient(0, -baseHeight * 0.46, auraR * 0.15, 0, -baseHeight * 0.46, auraR);
    aura.addColorStop(0, 'rgba(254, 240, 138, 0.78)');
    aura.addColorStop(0.55, 'rgba(34, 211, 238, 0.48)');
    aura.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -baseHeight * 0.46, auraR, 0, Math.PI * 2);
    ctx.fill();

    // Comic jet boost flame puffs underneath
    const pulse = 0.8 + Math.sin(time * 38) * 0.25;
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.ellipse(0, 6 * s, 26 * s * pulse, 16 * s * pulse, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.rotate(rot);
  ctx.scale(sx, sy);

  // Draw Leroy sprite anchored at feet
  ctx.drawImage(sprite, -baseWidth / 2, -baseHeight + 6 * s, baseWidth, baseHeight);
  ctx.restore();

  // Hummus Wipe Shield ("מגן ניגוב") glowing golden cream bubble around Leroy
  if (player.hasShield) {
    const cy = footPos.y - runBounce - baseHeight * (player.isSliding ? 0.3 : 0.48);
    const rx = baseWidth * (player.isSliding ? 0.62 : 0.56);
    const ry = baseHeight * (player.isSliding ? 0.38 : 0.56);
    ctx.save();
    const shieldGrad = ctx.createRadialGradient(footPos.x, cy, rx * 0.3, footPos.x, cy, Math.max(rx, ry));
    shieldGrad.addColorStop(0, 'rgba(254, 243, 199, 0.08)');
    shieldGrad.addColorStop(0.75, 'rgba(250, 204, 21, 0.25)');
    shieldGrad.addColorStop(1, 'rgba(245, 158, 11, 0.58)');
    ctx.fillStyle = shieldGrad;
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.92)';
    ctx.lineWidth = Math.max(2.5, 4.5 * s);
    ctx.beginPath();
    ctx.ellipse(footPos.x, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Orbiting sesame/chickpea golden sparkles
    ctx.fillStyle = '#fffbeb';
    for (let i = 0; i < 4; i++) {
      const a = time * 3.4 + (i * Math.PI) / 2;
      const ox = footPos.x + Math.cos(a) * rx;
      const oy = cy + Math.sin(a) * ry * 0.88;
      ctx.beginPath();
      ctx.arc(ox, oy, 4.5 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawSpeedLines(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number
): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const side = i % 2 === 0 ? 0 : 1;
    const progress = ((time * 4.5 + i * 0.31) % 1);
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

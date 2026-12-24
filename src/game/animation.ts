import { GameAssets } from './assets';
import { EquippedGear } from './shopCatalog';
import { LeroyAnimState, PlayerState } from './types';

export function resolveAnimState(player: PlayerState, isLobby: boolean): LeroyAnimState {
  if (player.hitTimer > 0) return 'hit';
  if (player.turboTimer > 0) return 'turbo';
  if (player.isSliding) return 'slide';
  if (player.isJumping) return player.vy >= 0 ? 'jump' : 'fall';
  if (isLobby) return 'idle';
  return 'run';
}

export function updateLeroyAnimation(
  player: PlayerState,
  dt: number,
  speed: number,
  isLobby: boolean
): void {
  if (player.hitTimer > 0) {
    player.hitTimer = Math.max(0, player.hitTimer - dt);
  }
  if (player.rodWhip > 0) {
    player.rodWhip = Math.max(0, player.rodWhip - dt * 2.4);
  }
  if (player.landSquash > 0) {
    player.landSquash = Math.max(0, player.landSquash - dt * 4.5);
  }
  if (player.celebrateTimer > 0) {
    player.celebrateTimer = Math.max(0, player.celebrateTimer - dt);
  }

  player.animState = resolveAnimState(player, isLobby);

  if (isLobby) {
    player.runPhase += dt * 4.2;
  } else if (player.turboTimer > 0) {
    player.runPhase += dt * 22;
  } else if (!player.isJumping && !player.isSliding) {
    player.runPhase += dt * (speed * 0.48);
  }

  player.squashX += (1 - player.squashX) * Math.min(1, dt * 15);
  player.squashY += (1 - player.squashY) * Math.min(1, dt * 15);
}

/**
 * Draws Leroy using the articulated 3-layer rig (legs -> torso+rod -> head)
 * with state-specific secondary motion, dynamic fishing line + lure,
 * rim-lighting, and anatomically anchored Shop cosmetics.
 */
export function drawAnimatedLeroy(
  ctx: CanvasRenderingContext2D,
  assets: GameAssets,
  player: PlayerState,
  equipped: EquippedGear,
  footX: number,
  groundY: number,
  footY: number,
  baseHeight: number,
  scale: number,
  time: number,
  isLobby: boolean
): void {
  const rig = assets.leroyRig;
  const aspect = rig.width / Math.max(1, rig.height);
  const drawW = baseHeight * aspect;
  const drawH = baseHeight;

  // Dynamic altitude-responsive ground contact shadow
  const shadowShrink = Math.max(0.32, 1 - player.y * 0.44);
  const slideWide = player.isSliding ? 1.28 : 1;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.38)';
  ctx.beginPath();
  ctx.ellipse(
    footX,
    groundY + 5 * scale,
    46 * scale * shadowShrink * slideWide,
    13.5 * scale * shadowShrink,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  const phase = player.runPhase;
  const state = player.animState;

  // State-driven kinematic offsets (normalized to drawH / drawW)
  let bodyBob = 0;
  let legRot = 0;
  let legSkewX = 0;
  let legScaleX = 1;
  let legScaleY = 1;
  let torsoRot = player.tilt;
  let torsoOffsetY = 0;
  let torsoOffsetX = 0;
  let headRot = -player.tilt * 0.45;
  let headOffsetY = 0;
  let headOffsetX = 0;
  let rodRaise = player.rodWhip * 0.24;
  let overallSX = player.squashX;
  let overallSY = player.squashY;

  if (state === 'idle') {
    bodyBob = Math.sin(phase) * drawH * 0.02;
    legScaleY = 1 + Math.sin(phase) * 0.03;
    torsoRot = Math.sin(phase * 0.5) * 0.04;
    headRot = Math.sin(phase * 0.5 + 0.6) * 0.055;
    headOffsetY = Math.sin(phase - 0.5) * drawH * 0.012;
    rodRaise += Math.sin(phase * 0.8) * 0.05;
  } else if (state === 'run') {
    const stride = Math.sin(phase);
    const bounce = Math.abs(stride);
    bodyBob = bounce * drawH * 0.075;
    legRot = stride * 0.17;
    legSkewX = stride * 0.14;
    legScaleX = 1 + bounce * 0.1;
    legScaleY = 0.92 + bounce * 0.12;
    torsoRot += stride * 0.085 + Math.sin(phase * 2) * 0.025;
    torsoOffsetX = stride * drawW * 0.022;
    torsoOffsetY = Math.sin(phase - 0.4) * drawH * 0.018;
    headRot += -stride * 0.065;
    headOffsetY = Math.sin(phase - 0.75) * drawH * 0.024;
    rodRaise += Math.sin(phase - 0.6) * 0.09;
    overallSX *= 1 + (1 - bounce) * 0.045;
    overallSY *= 1 - (1 - bounce) * 0.045;
  } else if (state === 'jump') {
    bodyBob = drawH * 0.025;
    legRot = -0.22;
    legSkewX = -0.1;
    legScaleY = 0.84;
    torsoRot += -0.14;
    headRot += -0.07;
    headOffsetY = -drawH * 0.016;
    rodRaise += 0.28;
    overallSX *= 0.9;
    overallSY *= 1.1;
  } else if (state === 'fall') {
    legRot = 0.16;
    legSkewX = 0.08;
    legScaleY = 1.09;
    torsoRot += 0.11;
    headRot += 0.09;
    headOffsetY = drawH * 0.014;
    rodRaise -= 0.08;
    overallSX *= 0.93;
    overallSY *= 1.06;
  } else if (state === 'slide') {
    bodyBob = -drawH * 0.055;
    legRot = 0.38;
    legSkewX = -0.22;
    legScaleX = 1.26;
    legScaleY = 0.64;
    torsoRot += 0.26;
    torsoOffsetY = drawH * 0.13;
    torsoOffsetX = -drawW * 0.065;
    headRot += -0.16;
    headOffsetY = drawH * 0.115;
    headOffsetX = -drawW * 0.045;
    overallSX *= 1.22;
    overallSY *= 0.6;
  } else if (state === 'hit') {
    torsoRot += -0.24 * Math.sin(time * 36);
    headRot += 0.2 * Math.sin(time * 36);
    overallSX *= 1.07;
    overallSY *= 0.93;
  } else if (state === 'turbo') {
    const buzz = Math.sin(phase);
    bodyBob = Math.abs(buzz) * drawH * 0.085;
    legRot = buzz * 0.25;
    legSkewX = buzz * 0.18;
    torsoRot += 0.16 + buzz * 0.07;
    headRot += -0.09;
    headOffsetY = -drawH * 0.016;
    rodRaise += 0.18 + Math.sin(time * 18) * 0.06;
  }

  // Landing impact squash
  if (player.landSquash > 0) {
    overallSX *= 1 + player.landSquash * 0.2;
    overallSY *= 1 - player.landSquash * 0.18;
  }

  const blinkAlpha = player.invulnTimer > 0 && Math.floor(time * 16) % 2 === 0 ? 0.52 : 1;

  ctx.save();
  ctx.globalAlpha = blinkAlpha;
  ctx.translate(footX, footY - bodyBob);

  // Crash tumble
  if (player.crashProgress > 0) {
    ctx.rotate(player.crashProgress * -0.92);
    ctx.translate(0, Math.sin(player.crashProgress * Math.PI) * -36 * scale);
  } else if (player.celebrateTimer > 0) {
    const cWave = Math.sin(player.celebrateTimer * 22);
    ctx.rotate(cWave * 0.09);
    ctx.translate(0, -Math.abs(cWave) * 14 * scale);
  }

  const turboExpiring = player.turboTimer > 0 && player.turboTimer <= 0.8;
  const hoverExpiring = player.hoverBoardTimer > 0 && player.hoverBoardTimer <= 0.8;
  const warnBlink = Math.floor(time * 18) % 2 === 0;

  // Sleek thin Turbo rim ring (replaces heavy opaque yellow haze)
  if (player.turboTimer > 0) {
    ctx.save();
    const auraR = drawH * 0.56;
    ctx.globalAlpha = turboExpiring && warnBlink ? 0.36 : 0.92;
    ctx.strokeStyle = turboExpiring ? 'rgba(249, 115, 22, 0.92)' : 'rgba(34, 211, 238, 0.85)';
    ctx.lineWidth = Math.max(2, 3.2 * scale);
    ctx.beginPath();
    ctx.arc(0, -drawH * 0.45, auraR, 0, Math.PI * 2);
    ctx.stroke();

    const pulse = 0.82 + Math.sin(time * 32) * 0.18;
    ctx.fillStyle = turboExpiring ? 'rgba(251, 146, 60, 0.72)' : 'rgba(254, 240, 138, 0.78)';
    ctx.beginPath();
    ctx.ellipse(0, 8 * scale, 16 * scale * pulse, 9 * scale * pulse, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Hover-Hummus Board under Leroy's feet (flickers in amber during final 0.8s)
  if (player.hoverBoardTimer > 0) {
    const hoverFloat = Math.sin(time * 12) * 2.5 * scale;
    ctx.save();
    ctx.globalAlpha = hoverExpiring && warnBlink ? 0.38 : 0.96;
    ctx.translate(0, 6 * scale + hoverFloat);
    ctx.fillStyle = '#fef3c7';
    ctx.strokeStyle = hoverExpiring ? '#f97316' : '#22c55e';
    ctx.lineWidth = Math.max(2, 3 * scale);
    ctx.beginPath();
    ctx.ellipse(0, 0, 40 * scale, 12 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.ellipse(0, -1.5 * scale, 24 * scale, 6 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Sleek thin translucent Shield rim ring (keeps lanes razor-sharp)
  if (player.hasShield) {
    const shieldPulse = 0.96 + 0.04 * Math.sin(time * 6);
    const r = drawH * 0.58 * shieldPulse;
    const bubbleGrad = ctx.createRadialGradient(0, -drawH * 0.45, r * 0.65, 0, -drawH * 0.45, r);
    bubbleGrad.addColorStop(0, 'rgba(168, 85, 247, 0)');
    bubbleGrad.addColorStop(1, 'rgba(192, 132, 252, 0.14)');
    ctx.fillStyle = bubbleGrad;
    ctx.strokeStyle = 'rgba(216, 180, 254, 0.78)';
    ctx.lineWidth = Math.max(1.8, 2.4 * scale);
    ctx.beginPath();
    ctx.arc(0, -drawH * 0.45, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Subtle sunlit warm / Near-Miss rim-light silhouette glow
  ctx.shadowColor =
    player.rimFlashTimer > 0
      ? 'rgba(224, 242, 254, 0.95)'
      : player.turboTimer > 0
        ? 'rgba(34, 211, 238, 0.7)'
        : 'rgba(254, 249, 195, 0.45)';
  ctx.shadowBlur = player.rimFlashTimer > 0 ? 24 * scale : player.turboTimer > 0 ? 18 * scale : 10 * scale;

  ctx.scale(overallSX, overallSY);

  // Sprite coordinate origin: feet anchored at (0, +6*scale)
  const ox = -drawW / 2;
  const oy = -drawH + 6 * scale;

  // Optional external sprite-sheet frame support
  if (rig.spriteSheet) {
    const ss = rig.spriteSheet;
    const frameIdx =
      state === 'slide'
        ? ss.frameCount - 1
        : Math.floor((time * (state === 'turbo' ? 16 : 10)) % Math.max(1, ss.frameCount));
    ctx.drawImage(
      ss.image,
      frameIdx * ss.frameWidth,
      0,
      ss.frameWidth,
      ss.frameHeight,
      ox,
      oy,
      drawW,
      drawH
    );
  } else if (!rig.hasLayers) {
    ctx.drawImage(rig.full, ox, oy, drawW, drawH);
  } else {
    // Hip pivot in local sprite coords
    const hipX = ox + drawW * 0.49;
    const hipY = oy + drawH * 0.56;

    // 1. LEGS LAYER
    ctx.save();
    ctx.translate(hipX, hipY);
    ctx.rotate(legRot);
    ctx.transform(1, 0, legSkewX, 1, 0, 0);
    ctx.scale(legScaleX, legScaleY);
    ctx.drawImage(rig.legs, -drawW * 0.49, -drawH * 0.56, drawW, drawH);
    ctx.restore();

    // 2. TORSO + ARMS + FISHING ROD LAYER
    ctx.save();
    ctx.translate(hipX + torsoOffsetX, hipY + torsoOffsetY);
    ctx.rotate(torsoRot - rodRaise * 0.14);

    ctx.drawImage(rig.torso, -drawW * 0.49, -drawH * 0.56, drawW, drawH);

    // Clear shadowBlur before fine vector overlays
    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';

    // Equipped Vest trim overlay in torso local coordinates
    drawVestOverlay(ctx, equipped.vest, -drawW * 0.49, -drawH * 0.56, drawW, drawH);

    // Equipped Rod skin overlay along Leroy's fishing rod
    drawRodOverlay(ctx, equipped.rod, -drawW * 0.49, -drawH * 0.56, drawW, drawH, time);

    // Secondary dynamic fishing line & bobber lure dangling off rod tip!
    const rodTipX = -drawW * 0.49 + drawW * 0.875;
    const rodTipY = -drawH * 0.56 + drawH * 0.125;
    drawFishingLine(ctx, rodTipX, rodTipY, scale, time, state, isLobby, equipped.rod);

    ctx.restore();

    // 3. HEAD LAYER (counter-rotated around neck pivot for expressive life!)
    const neckX = ox + drawW * 0.585 + torsoOffsetX + headOffsetX;
    const neckY = oy + drawH * 0.27 + torsoOffsetY + headOffsetY;
    ctx.save();
    ctx.translate(neckX, neckY);
    ctx.rotate(headRot + torsoRot * 0.45);
    ctx.drawImage(rig.head, -drawW * 0.585, -drawH * 0.27, drawW, drawH);

    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';

    // Equipped Glasses anchored to head eyes
    drawGlassesOverlay(ctx, equipped.glasses, -drawW * 0.585, -drawH * 0.27, drawW, drawH, time);

    // Equipped Hat anchored to head crown
    drawHatOverlay(ctx, equipped.hat, -drawW * 0.585, -drawH * 0.27, drawW, drawH, time);

    ctx.restore();
  }

  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';
  ctx.restore();

  // Hummus Wipe Shield ("מגן ניגוב") bubble
  if (player.hasShield) {
    const cy = footY - bodyBob - drawH * (player.isSliding ? 0.28 : 0.48);
    const rx = drawW * (player.isSliding ? 0.62 : 0.55);
    const ry = drawH * (player.isSliding ? 0.36 : 0.55);
    ctx.save();
    const shieldGrad = ctx.createRadialGradient(footX, cy, rx * 0.28, footX, cy, Math.max(rx, ry));
    shieldGrad.addColorStop(0, 'rgba(254, 243, 199, 0.08)');
    shieldGrad.addColorStop(0.75, 'rgba(250, 204, 21, 0.26)');
    shieldGrad.addColorStop(1, 'rgba(245, 158, 11, 0.62)');
    ctx.fillStyle = shieldGrad;
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.94)';
    ctx.lineWidth = Math.max(2.5, 4.5 * scale);
    ctx.beginPath();
    ctx.ellipse(footX, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fffbeb';
    for (let i = 0; i < 4; i++) {
      const a = time * 3.4 + (i * Math.PI) / 2;
      const oxSpark = footX + Math.cos(a) * rx;
      const oySpark = cy + Math.sin(a) * ry * 0.88;
      ctx.beginPath();
      ctx.arc(oxSpark, oySpark, 4.5 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawFishingLine(
  ctx: CanvasRenderingContext2D,
  tipX: number,
  tipY: number,
  scale: number,
  time: number,
  state: LeroyAnimState,
  isLobby: boolean,
  rodId: string | undefined
): void {
  const wind = isLobby ? Math.sin(time * 2.8) * 14 : state === 'turbo' ? -36 + Math.sin(time * 24) * 8 : -20 + Math.sin(time * 9) * 10;
  const lineLen = (isLobby ? 54 : state === 'jump' ? 36 : 44) * scale;
  const endX = tipX + wind * scale;
  const endY = tipY + lineLen;

  ctx.save();
  ctx.strokeStyle =
    rodId === 'rod_laser'
      ? 'rgba(34, 211, 238, 0.9)'
      : rodId === 'rod_gold'
        ? 'rgba(253, 224, 71, 0.9)'
        : 'rgba(241, 245, 249, 0.78)';
  ctx.lineWidth = Math.max(1.2, 2.2 * scale);
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.quadraticCurveTo(tipX + wind * 0.4 * scale, tipY + lineLen * 0.65, endX, endY);
  ctx.stroke();

  // Cute swaying fishing bobber/lure
  const bobberR = Math.max(3.5, 6 * scale);
  ctx.fillStyle = rodId === 'rod_gold' ? '#facc15' : rodId === 'rod_laser' ? '#22d3ee' : '#ef4444';
  ctx.strokeStyle = '#0f2942';
  ctx.lineWidth = Math.max(1, 1.8 * scale);
  ctx.beginPath();
  ctx.arc(endX, endY, bobberR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(endX, endY + bobberR * 0.35, bobberR * 0.55, 0, Math.PI);
  ctx.fill();
  ctx.restore();
}

function drawVestOverlay(
  ctx: CanvasRenderingContext2D,
  vestId: string | undefined,
  ox: number,
  oy: number,
  w: number,
  h: number
): void {
  if (!vestId) return;
  ctx.save();
  const cx = ox + w * 0.54;
  const cy = oy + h * 0.41;

  if (vestId === 'vest_cyber' || vestId === 'vest_surf') {
    ctx.strokeStyle = '#22d3ee';
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 8;
    ctx.lineWidth = w * 0.025;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ox + w * 0.44, oy + h * 0.35);
    ctx.lineTo(ox + w * 0.62, oy + h * 0.38);
    ctx.moveTo(ox + w * 0.42, oy + h * 0.43);
    ctx.lineTo(ox + w * 0.61, oy + h * 0.46);
    ctx.stroke();
  } else if (vestId === 'vest_hummus') {
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = Math.max(1.5, w * 0.012);
    ctx.beginPath();
    ctx.arc(cx - w * 0.08, cy + h * 0.01, w * 0.048, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(cx - w * 0.08, cy + h * 0.01, w * 0.028, 0, Math.PI * 2);
    ctx.fill();
  } else if (vestId === 'vest_gold') {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = w * 0.024;
    ctx.beginPath();
    ctx.roundRect(ox + w * 0.42, oy + h * 0.3, w * 0.21, h * 0.21, w * 0.03);
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(cx - w * 0.02, cy + h * 0.01, w * 0.03, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawRodOverlay(
  ctx: CanvasRenderingContext2D,
  rodId: string | undefined,
  ox: number,
  oy: number,
  w: number,
  h: number,
  time: number
): void {
  if (!rodId) return;
  const x0 = ox + w * 0.29;
  const y0 = oy + h * 0.465;
  const x1 = ox + w * 0.875;
  const y1 = oy + h * 0.125;

  ctx.save();
  ctx.lineCap = 'round';
  if (rodId === 'rod_rainbow') {
    const grad = ctx.createLinearGradient(x0, y0, x1, y1);
    grad.addColorStop(0, '#ef4444');
    grad.addColorStop(0.25, '#facc15');
    grad.addColorStop(0.5, '#22c55e');
    grad.addColorStop(0.75, '#38bdf8');
    grad.addColorStop(1, '#a855f7');
    ctx.strokeStyle = grad;
    ctx.lineWidth = Math.max(4, w * 0.022);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  } else if (rodId === 'rod_laser') {
    ctx.strokeStyle = '#22d3ee';
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 12 + Math.sin(time * 16) * 4;
    ctx.lineWidth = Math.max(3.5, w * 0.018);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.strokeStyle = '#ecfeff';
    ctx.lineWidth = Math.max(1.5, w * 0.008);
    ctx.stroke();
  } else if (rodId === 'rod_gold') {
    ctx.strokeStyle = '#facc15';
    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 10;
    ctx.lineWidth = Math.max(4, w * 0.022);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  ctx.restore();
}

function drawGlassesOverlay(
  ctx: CanvasRenderingContext2D,
  glassesId: string | undefined,
  ox: number,
  oy: number,
  w: number,
  h: number,
  time: number
): void {
  if (!glassesId) return;
  const gx = ox + w * 0.625;
  const gy = oy + h * 0.16;
  ctx.save();
  ctx.translate(gx, gy);
  ctx.rotate(0.06);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = Math.max(2, w * 0.012);

  if (glassesId === 'glasses_shades') {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(-w * 0.072, -h * 0.022, w * 0.064, h * 0.044, w * 0.012);
    ctx.roundRect(w * 0.008, -h * 0.022, w * 0.064, h * 0.044, w * 0.012);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(-w * 0.012, -h * 0.012, w * 0.024, h * 0.01);
    // Gloss glare
    ctx.strokeStyle = 'rgba(255,255,255,0.68)';
    ctx.lineWidth = Math.max(1.2, w * 0.007);
    ctx.beginPath();
    ctx.moveTo(-w * 0.06, -h * 0.012);
    ctx.lineTo(-w * 0.036, h * 0.01);
    ctx.moveTo(w * 0.02, -h * 0.012);
    ctx.lineTo(w * 0.044, h * 0.01);
    ctx.stroke();
  } else if (glassesId === 'glasses_neon' || glassesId === 'glasses_snorkel') {
    ctx.fillStyle = 'rgba(34, 211, 238, 0.55)';
    ctx.strokeStyle = '#22d3ee';
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 10;
    ctx.lineWidth = Math.max(3, w * 0.018);
    ctx.beginPath();
    ctx.roundRect(-w * 0.08, -h * 0.026, w * 0.16, h * 0.052, w * 0.024);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = Math.max(1.5, w * 0.008);
    ctx.beginPath();
    ctx.moveTo(-w * 0.06, 0);
    ctx.lineTo(w * 0.06, 0);
    ctx.stroke();
  } else if (glassesId === 'glasses_stars') {
    const pulse = 1 + Math.sin(time * 8) * 0.06;
    ctx.scale(pulse, pulse);
    for (const sx of [-w * 0.042, w * 0.042]) {
      ctx.fillStyle = '#ec4899';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = Math.max(1.8, w * 0.01);
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? w * 0.044 : w * 0.02;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const px = sx + Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawHatOverlay(
  ctx: CanvasRenderingContext2D,
  hatId: string | undefined,
  ox: number,
  oy: number,
  w: number,
  h: number,
  time: number
): void {
  if (!hatId) return;
  const hx = ox + w * 0.61;
  const hy = oy + h * 0.055;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(-0.04);
  ctx.strokeStyle = '#0f2942';
  ctx.lineWidth = Math.max(2, w * 0.012);
  ctx.lineJoin = 'round';

  if (hatId === 'hat_pro' || hatId === 'hat_bucket') {
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.ellipse(0, h * 0.015, w * 0.128, h * 0.028, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-w * 0.088, h * 0.01);
    ctx.lineTo(-w * 0.072, -h * 0.058);
    ctx.lineTo(w * 0.072, -h * 0.058);
    ctx.lineTo(w * 0.088, h * 0.01);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(-w * 0.078, -h * 0.008, w * 0.156, h * 0.016);
  } else if (hatId === 'hat_straw') {
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.ellipse(0, h * 0.015, w * 0.165, h * 0.032, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, h * 0.006, w * 0.082, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-w * 0.082, -h * 0.008, w * 0.164, h * 0.018);
  } else if (hatId === 'hat_captain') {
    ctx.fillStyle = '#0f2942';
    ctx.beginPath();
    ctx.ellipse(0, h * 0.016, w * 0.118, h * 0.024, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-w * 0.095, h * 0.005);
    ctx.lineTo(-w * 0.11, -h * 0.048);
    ctx.quadraticCurveTo(0, -h * 0.085, w * 0.11, -h * 0.048);
    ctx.lineTo(w * 0.095, h * 0.005);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(0, -h * 0.032, w * 0.024, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (hatId === 'hat_crown') {
    const glint = Math.sin(time * 5) * 0.08;
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#92400e';
    ctx.beginPath();
    ctx.moveTo(-w * 0.09, h * 0.014);
    ctx.lineTo(-w * 0.098, -h * 0.068);
    ctx.lineTo(-w * 0.042, -h * 0.028);
    ctx.lineTo(0, -h * 0.088);
    ctx.lineTo(w * 0.042, -h * 0.028);
    ctx.lineTo(w * 0.098, -h * 0.068);
    ctx.lineTo(w * 0.09, h * 0.014);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(0, -h * 0.014, w * (0.018 + glint * 0.02), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Renders a live animated preview of Leroy inside the Shop Modal wearing equipped cosmetics.
 */
export function drawShopPreviewLeroy(
  ctx: CanvasRenderingContext2D,
  assets: GameAssets,
  equipped: EquippedGear,
  width: number,
  height: number,
  time: number
): void {
  ctx.clearRect(0, 0, width, height);

  // Bright coastal podium backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#38bdf8');
  bg.addColorStop(0.7, '#bae6fd');
  bg.addColorStop(0.72, '#c68a51');
  bg.addColorStop(1, '#9a6332');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle sunlit halo
  const halo = ctx.createRadialGradient(width * 0.5, height * 0.45, 10, width * 0.5, height * 0.45, width * 0.42);
  halo.addColorStop(0, 'rgba(254, 249, 195, 0.72)');
  halo.addColorStop(1, 'rgba(254, 249, 195, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, width, height);

  // Preview dummy player state in idle/gentle run bounce
  const previewPlayer: PlayerState = {
    targetLane: 0,
    laneX: 0,
    laneVel: 0,
    y: 0,
    vy: 0,
    isJumping: false,
    isSliding: false,
    slideTimer: 0,
    slideGraceTimer: 0,
    coyoteTimer: 0,
    queuedSlideOnLand: false,
    runPhase: time * 4.5,
    squashX: 1,
    squashY: 1,
    landSquash: 0,
    tilt: Math.sin(time * 2.1) * 0.04,
    rodWhip: 0,
    hitTimer: 0,
    celebrateTimer: 0,
    animState: 'idle',
    hasShield: false,
    invulnTimer: 0,
    turboCharge: 0,
    turboTimer: 0,
    turboDuration: 4.5,
    hoverBoardTimer: 0,
    giantBananaTimer: 0,
    magnetTimer: 0,
    rimFlashTimer: 0,
    crashProgress: 0,
  };

  drawAnimatedLeroy(
    ctx,
    assets,
    previewPlayer,
    equipped,
    width * 0.5,
    height * 0.87,
    height * 0.87,
    height * 0.72,
    height / 230,
    time,
    true
  );

  // Preview trail sparkles behind Leroy
  if (equipped.trail) {
    const palette =
      equipped.trail === 'trail_hummus'
        ? ['#facc15', '#fef3c7', '#d97706']
        : equipped.trail === 'trail_banana'
          ? ['#fef08a', '#facc15', '#eab308']
          : equipped.trail === 'trail_cyber'
            ? ['#22d3ee', '#38bdf8', '#a5f3fc']
            : ['#a855f7', '#ec4899', '#f97316'];
    for (let i = 0; i < 8; i++) {
      const p = (time * 1.4 + i * 0.14) % 1;
      const sx = width * 0.36 - p * width * 0.25 + Math.sin(time * 5 + i) * 6;
      const sy = height * 0.78 - p * height * 0.22 + (i % 2 === 0 ? 4 : -4);
      ctx.globalAlpha = 1 - p;
      ctx.fillStyle = palette[i % palette.length];
      ctx.beginPath();
      ctx.arc(sx, sy, (1 - p) * 7 + 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Preview celebratory effect bursts in Shop!
  if (equipped.effect) {
    const cycle = (time * 0.85) % 1;
    const burstColors =
      equipped.effect === 'fx_confetti'
        ? ['#ec4899', '#facc15', '#38bdf8', '#22c55e', '#f97316']
        : equipped.effect === 'fx_fireworks'
          ? ['#fef08a', '#818cf8', '#22d3ee', '#f472b6']
          : ['#facc15', '#fde68a', '#d97706', '#ffffff'];
    for (let i = 0; i < 14; i++) {
      const angle = (i / 14) * Math.PI * 2 + (equipped.effect === 'fx_confetti' ? 0.3 : 0);
      const dist = cycle * Math.min(width, height) * (equipped.effect === 'fx_fireworks' ? 0.44 : 0.38);
      const px = width * 0.5 + Math.cos(angle) * dist;
      const py = height * 0.36 + Math.sin(angle) * dist + cycle * cycle * 26;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - cycle);
      ctx.translate(px, py);
      ctx.rotate(angle + cycle * 4);
      ctx.fillStyle = burstColors[i % burstColors.length];
      if (equipped.effect === 'fx_confetti') {
        ctx.fillRect(-5, -3, 10, 6);
      } else if (equipped.effect === 'fx_fireworks') {
        ctx.beginPath();
        for (let k = 0; k < 10; k++) {
          const r = k % 2 === 0 ? 7 : 3;
          const a = (k * Math.PI) / 5;
          if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

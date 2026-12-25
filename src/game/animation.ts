import { GameAssets } from './assets';
import {
  DEFAULT_SKIN_ID,
  EquippedGear,
  isSkinId,
  SkinId,
} from './shopCatalog';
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

const SKIN_RIM_COLORS: Record<SkinId, string> = {
  skin_default: 'rgba(255, 224, 130, 0.42)',
  skin_diver: 'rgba(0, 212, 255, 0.56)',
  skin_chef: 'rgba(255, 184, 0, 0.54)',
  skin_cyber: 'rgba(0, 212, 255, 0.72)',
  skin_banana: 'rgba(255, 214, 0, 0.68)',
  skin_eggplant: 'rgba(168, 85, 247, 0.68)',
  skin_pirate: 'rgba(56, 189, 248, 0.65)',
  skin_poseidon: 'rgba(45, 212, 191, 0.72)',
  skin_king: 'rgba(255, 184, 0, 0.74)',
};

/**
 * Draws Leroy using the active full-body PNG skin cleanly with procedural
 * run/jump/slide bobbing, squash & stretch, ground contact shadow, and ONLY
 * external dynamic VFX (particles, sparks, translucent rim auras).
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
  const activeSkinId: SkinId = isSkinId(equipped.skin ?? '')
    ? (equipped.skin as SkinId)
    : DEFAULT_SKIN_ID;
  const skin = assets.skins[activeSkinId] ?? assets.skins.skin_default;

  const aspect = skin.width / Math.max(1, skin.height);
  const drawH = baseHeight;
  const drawW = drawH * aspect;

  // Dynamic altitude-responsive ground contact shadow
  const shadowShrink = Math.max(0.32, 1 - player.y * 0.44);
  const slideWide = player.isSliding ? 1.28 : 1;
  ctx.fillStyle = 'rgba(11, 15, 23, 0.42)';
  ctx.beginPath();
  ctx.ellipse(
    footX,
    groundY + 5 * scale,
    44 * scale * shadowShrink * slideWide,
    12.5 * scale * shadowShrink,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  const phase = player.runPhase;
  const state = player.animState;

  // State-driven coherent kinematic motion (zero seam-tearing across capes/aprons/snorkels)
  let bodyBob = 0;
  let bodyRot = player.tilt;
  let bodySkewX = 0;
  let overallSX = player.squashX;
  let overallSY = player.squashY;

  if (state === 'idle') {
    const breath = Math.sin(phase);
    bodyBob = Math.abs(breath) * drawH * 0.022;
    bodyRot = Math.sin(phase * 0.5) * 0.032;
    overallSX *= 1 + breath * 0.022;
    overallSY *= 1 - breath * 0.022;
  } else if (state === 'run') {
    const stride = Math.sin(phase);
    const bounce = Math.abs(stride);
    bodyBob = bounce * drawH * 0.082;
    bodyRot += stride * 0.058 + Math.sin(phase * 2) * 0.018;
    bodySkewX = stride * 0.045;
    overallSX *= 1 + (1 - bounce) * 0.05;
    overallSY *= 1 - (1 - bounce) * 0.05;
  } else if (state === 'jump') {
    bodyBob = drawH * 0.028;
    bodyRot += -0.11;
    overallSX *= 0.9;
    overallSY *= 1.11;
  } else if (state === 'fall') {
    bodyRot += 0.09;
    overallSX *= 0.94;
    overallSY *= 1.06;
  } else if (state === 'slide') {
    bodyBob = -drawH * 0.055;
    bodyRot += 0.28;
    bodySkewX = -0.12;
    overallSX *= 1.22;
    overallSY *= 0.56;
  } else if (state === 'hit') {
    bodyRot += -0.22 * Math.sin(time * 36);
    overallSX *= 1.07;
    overallSY *= 0.93;
  } else if (state === 'turbo') {
    const buzz = Math.sin(phase);
    bodyBob = Math.abs(buzz) * drawH * 0.088;
    bodyRot += 0.14 + buzz * 0.055;
    bodySkewX = buzz * 0.055;
    overallSX *= 1 + (1 - Math.abs(buzz)) * 0.04;
    overallSY *= 1 - (1 - Math.abs(buzz)) * 0.04;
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

  // Crash tumble / celebration hop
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

  // Sleek thin Turbo rim ring
  if (player.turboTimer > 0) {
    ctx.save();
    const auraR = drawH * 0.56;
    ctx.globalAlpha = turboExpiring && warnBlink ? 0.36 : 0.92;
    ctx.strokeStyle = turboExpiring ? 'rgba(255, 138, 0, 0.92)' : 'rgba(0, 212, 255, 0.88)';
    ctx.lineWidth = Math.max(2, 3 * scale);
    ctx.beginPath();
    ctx.arc(0, -drawH * 0.45, auraR, 0, Math.PI * 2);
    ctx.stroke();

    const pulse = 0.82 + Math.sin(time * 32) * 0.18;
    ctx.fillStyle = turboExpiring ? 'rgba(255, 138, 0, 0.72)' : 'rgba(255, 184, 0, 0.78)';
    ctx.beginPath();
    ctx.ellipse(0, 8 * scale, 16 * scale * pulse, 8.5 * scale * pulse, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Hover-Hummus Board under Leroy's feet
  if (player.hoverBoardTimer > 0) {
    const hoverFloat = Math.sin(time * 12) * 2.5 * scale;
    ctx.save();
    ctx.globalAlpha = hoverExpiring && warnBlink ? 0.38 : 0.96;
    ctx.translate(0, 6 * scale + hoverFloat);
    ctx.fillStyle = '#fef3c7';
    ctx.strokeStyle = hoverExpiring ? '#ff8a00' : '#00d4ff';
    ctx.lineWidth = Math.max(2, 2.8 * scale);
    ctx.beginPath();
    ctx.ellipse(0, 0, 38 * scale, 11 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffb800';
    ctx.beginPath();
    ctx.ellipse(0, -1.5 * scale, 22 * scale, 5.5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Subtle rim-light silhouette glow
  ctx.shadowColor =
    player.rimFlashTimer > 0
      ? 'rgba(0, 212, 255, 0.95)'
      : player.turboTimer > 0
        ? 'rgba(0, 212, 255, 0.75)'
        : SKIN_RIM_COLORS[activeSkinId];
  ctx.shadowBlur = player.rimFlashTimer > 0 ? 22 * scale : player.turboTimer > 0 ? 16 * scale : 10 * scale;

  ctx.save();
  ctx.rotate(bodyRot);
  if (bodySkewX !== 0) {
    ctx.transform(1, 0, bodySkewX, 1, 0, 0);
  }
  ctx.scale(overallSX, overallSY);

  const ox = -drawW * skin.anchorX;
  const oy = -drawH + 7 * scale;
  ctx.drawImage(skin.canvas, ox, oy, drawW, drawH);
  ctx.restore();

  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';

  // External floating ambient skin sparkles/bubbles (never pasted onto his body)
  if (activeSkinId !== 'skin_default' && !player.crashProgress) {
    drawSkinAmbientFx(ctx, activeSkinId, drawW, drawH, scale, time, isLobby);
  }

  ctx.restore();

  // Single crisp translucent Hummus Wipe Shield rim ring
  if (player.hasShield) {
    const cy = footY - bodyBob - drawH * (player.isSliding ? 0.28 : 0.48);
    const rx = drawW * (player.isSliding ? 0.56 : 0.5);
    const ry = drawH * (player.isSliding ? 0.34 : 0.53);
    ctx.save();
    const shieldGrad = ctx.createRadialGradient(footX, cy, rx * 0.35, footX, cy, Math.max(rx, ry));
    shieldGrad.addColorStop(0, 'rgba(0, 212, 255, 0.03)');
    shieldGrad.addColorStop(0.76, 'rgba(255, 184, 0, 0.16)');
    shieldGrad.addColorStop(1, 'rgba(0, 212, 255, 0.48)');
    ctx.fillStyle = shieldGrad;
    ctx.strokeStyle = 'rgba(0, 212, 255, 0.88)';
    ctx.lineWidth = Math.max(2, 3.2 * scale);
    ctx.beginPath();
    ctx.ellipse(footX, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fef08a';
    for (let i = 0; i < 4; i++) {
      const a = time * 3.4 + (i * Math.PI) / 2;
      const oxSpark = footX + Math.cos(a) * rx;
      const oySpark = cy + Math.sin(a) * ry * 0.88;
      ctx.beginPath();
      ctx.arc(oxSpark, oySpark, 3.6 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawSkinAmbientFx(
  ctx: CanvasRenderingContext2D,
  skinId: SkinId,
  drawW: number,
  drawH: number,
  scale: number,
  time: number,
  isLobby: boolean
): void {
  const count = isLobby ? 5 : 4;
  ctx.save();
  for (let i = 0; i < count; i++) {
    const phase = (time * 1.15 + i * (1 / count)) % 1;
    const side = i % 2 === 0 ? -1 : 1;
    const px = side * (drawW * 0.42 + Math.sin(time * 3 + i * 2.1) * 9 * scale);
    const py = -drawH * (0.14 + phase * 0.78);
    const alpha = Math.sin(phase * Math.PI) * 0.82;
    const r = (2.6 + (i % 2) * 1.4) * scale;
    ctx.globalAlpha = alpha;

    if (skinId === 'skin_diver') {
      ctx.strokeStyle = '#7dd3fc';
      ctx.fillStyle = 'rgba(0, 212, 255, 0.28)';
      ctx.lineWidth = Math.max(1, 1.5 * scale);
      ctx.beginPath();
      ctx.arc(px, py, r * 1.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (skinId === 'skin_cyber') {
      ctx.fillStyle = i % 2 === 0 ? '#00d4ff' : '#38bdf8';
      ctx.fillRect(px - r, py - r * 0.4, r * 2, r * 0.8);
    } else {
      ctx.fillStyle = skinId === 'skin_king' ? '#ffb800' : skinId === 'skin_banana' ? '#fde047' : '#fbbf24';
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/**
 * Renders a live animated preview of Leroy inside the Shop Modal wearing the selected full-body skin.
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

  // Kinetic Arcade-Tech Obsidian/Gunmetal coastal spotlight backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#0b0f17');
  bg.addColorStop(0.65, '#131a26');
  bg.addColorStop(1, '#0d1420');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle diagonal technical grid lines
  ctx.save();
  ctx.strokeStyle = 'rgba(0, 212, 255, 0.05)';
  ctx.lineWidth = 1;
  for (let x = -height; x < width + height; x += 22) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + height * 0.45, height);
    ctx.stroke();
  }
  ctx.restore();

  const skinId: SkinId = isSkinId(equipped.skin ?? '')
    ? (equipped.skin as SkinId)
    : DEFAULT_SKIN_ID;
  const accentRgba =
    skinId === 'skin_king' || skinId === 'skin_banana' || skinId === 'skin_chef'
      ? 'rgba(255, 184, 0, 0.24)'
      : 'rgba(0, 212, 255, 0.22)';

  const halo = ctx.createRadialGradient(
    width * 0.5,
    height * 0.46,
    8,
    width * 0.5,
    height * 0.46,
    Math.max(width, height) * 0.44
  );
  halo.addColorStop(0, accentRgba);
  halo.addColorStop(1, 'rgba(11, 15, 23, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, width, height);

  // Sleek illuminated podium disc under Leroy's feet
  const podiumY = height * 0.88;
  ctx.save();
  ctx.fillStyle = 'rgba(19, 26, 38, 0.92)';
  ctx.strokeStyle = 'rgba(0, 212, 255, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(width * 0.5, podiumY, Math.min(width * 0.32, 92), 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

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
    tilt: Math.sin(time * 2.1) * 0.035,
    rodWhip: 0,
    hitTimer: 0,
    celebrateTimer: 0,
    animState: 'idle',
    hasShield: false,
    invulnTimer: 0,
    turboCharge: 0,
    turboTimer: 0,
    turboDuration: 3.0,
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
    podiumY,
    podiumY,
    height * 0.78,
    height / 225,
    time,
    true
  );

  // Preview trail sparkles behind Leroy
  if (equipped.trail) {
    const palette =
      equipped.trail === 'trail_hummus'
        ? ['#ffb800', '#fef3c7', '#ff8a00']
        : equipped.trail === 'trail_banana'
          ? ['#fef08a', '#ffb800', '#eab308']
          : equipped.trail === 'trail_cyber'
            ? ['#00d4ff', '#38bdf8', '#a5f3fc']
            : ['#ff3b5c', '#ffb800', '#00d4ff'];
    for (let i = 0; i < 8; i++) {
      const p = (time * 1.4 + i * 0.14) % 1;
      const sx = width * 0.36 - p * width * 0.24 + Math.sin(time * 5 + i) * 6;
      const sy = height * 0.78 - p * height * 0.2 + (i % 2 === 0 ? 4 : -4);
      ctx.globalAlpha = 1 - p;
      ctx.fillStyle = palette[i % palette.length];
      ctx.beginPath();
      ctx.arc(sx, sy, (1 - p) * 6.5 + 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Preview celebratory effect bursts in Shop!
  if (equipped.effect) {
    const cycle = (time * 0.85) % 1;
    const burstColors =
      equipped.effect === 'fx_confetti'
        ? ['#ff3b5c', '#ffb800', '#00d4ff', '#22c55e']
        : equipped.effect === 'fx_fireworks'
          ? ['#fef08a', '#00d4ff', '#ffb800', '#ff3b5c']
          : ['#ffb800', '#fde68a', '#ff8a00', '#ffffff'];
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2 + (equipped.effect === 'fx_confetti' ? 0.3 : 0);
      const dist = cycle * Math.min(width, height) * (equipped.effect === 'fx_fireworks' ? 0.42 : 0.36);
      const px = width * 0.5 + Math.cos(angle) * dist;
      const py = height * 0.36 + Math.sin(angle) * dist + cycle * cycle * 24;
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

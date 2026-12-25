/**
 * Single Source of Truth for 3D world-space vertical heights (worldY, 0 = pier surface)
 * and jump kinematics — shared strictly by engine.ts (collision/physics),
 * spawner.ts (collectible altitudes), and renderer.ts (3D vertical projection).
 */

export const PLAYER_STAND_HEIGHT = 1.35;
export const PLAYER_SLIDE_HEIGHT = 0.55;

// Asymmetric gravity kinematics:
// Peak = (v0^2 - APEX_VY^2) / (2 * GRAVITY_UP) + APEX_VY^2 / (2 * GRAVITY_APEX)
export const GRAVITY_UP = 30.0;
export const GRAVITY_APEX = 38.0;
export const GRAVITY_DOWN = 49.0;
export const GRAVITY_APEX_VY_THRESHOLD = 1.8;

// Normal jump peak: (9.52^2 - 1.8^2)/60 + 1.8^2/76 = 1.499 (~1.50 world units, within 1.45-1.55)
export const NORMAL_JUMP_IMPULSE = 9.52;
export const NORMAL_JUMP_PEAK_Y = 1.50;

// Ramp / super-jump peak: (12.64^2 - 1.8^2)/60 + 1.8^2/76 = 2.651 (~2.65 world units, within 2.55-2.75)
export const RAMP_JUMP_IMPULSE = 12.64;
export const RAMP_JUMP_PEAK_Y = 2.65;

// Category 1 — Low Jump-Over obstacles (▲ crates, barrels, rope hurdles)
export const OBSTACLE_LOW_HEIGHT = 1.00;
export const OBSTACLE_LOW_CLEARANCE_FORGIVENESS = 0.26; // clears cleanly when feetY >= 0.74

// Category 2 — Slide-Under Overhead Gates (▼ archways, hanging signs, dock beams)
export const OBSTACLE_HIGH_CLEARANCE_BOTTOM = 0.75; // sliding headY (0.55) < 0.75 passes underneath
export const OBSTACLE_HIGH_BEAM_TOP = 2.15; // ramp super-jump (2.65) vaults over top cleanly
export const OBSTACLE_HIGH_TOP_FORGIVENESS = 0.14; // clears over top when feetY >= 2.01

// Category 3 — Full Blockers (Fish Stall, Boat, Industrial Container/Dumpster)
export const OBSTACLE_FULL_HEIGHT = 2.15; // visibly taller than normal jump peak (1.50)
export const OBSTACLE_FULL_TOP_FORGIVENESS = 0.14; // ramp super-jump (feetY >= 2.01) vaults over cleanly!

// Boost Ramp visual height
export const OBSTACLE_RAMP_HEIGHT = 0.56;

// Aerial Fish catch band (above running height, squarely inside normal jump arc)
export const AERIAL_FISH_MIN_Y = 1.15;
export const AERIAL_FISH_DEFAULT_Y = 1.35;
export const AERIAL_FISH_MAX_Y = 1.55;
export const AERIAL_COLLECT_MIN_PLAYER_Y = 0.40; // running at y=0 never grabs aerial fish

/**
 * Pure vertical collision test used by engine.ts.
 * Returns true if Leroy safely clears the obstacle vertically, false if collision occurs.
 */
export function doesPlayerClearObstacleVertically(
  kind: 'low' | 'high' | 'full' | 'ramp',
  playerFeetY: number,
  isSlidingOrGrace: boolean,
  hasHoverBoard: boolean
): boolean {
  if (kind === 'ramp') return true;

  if (kind === 'low') {
    if (hasHoverBoard) return true;
    return playerFeetY >= OBSTACLE_LOW_HEIGHT - OBSTACLE_LOW_CLEARANCE_FORGIVENESS;
  }

  if (kind === 'high') {
    // 1. Sliding cleanly underneath the open archway (headY = feetY + 0.55 < 0.75)
    if (isSlidingOrGrace && playerFeetY + PLAYER_SLIDE_HEIGHT < OBSTACLE_HIGH_CLEARANCE_BOTTOM) {
      return true;
    }
    // 2. Super-jumping / Ramp-vaulting cleanly OVER the top of the overhead beam
    if (playerFeetY >= OBSTACLE_HIGH_BEAM_TOP - OBSTACLE_HIGH_TOP_FORGIVENESS) {
      return true;
    }
    return false;
  }

  // Category 3: Full Blocker — true height-based clearance (never blind auto-kill!)
  // Normal jump peaks at ~1.50 (< 2.01 -> honest collision); Ramp Super-Jump peaks at ~2.65 (>= 2.01 -> vaults over!)
  return playerFeetY >= OBSTACLE_FULL_HEIGHT - OBSTACLE_FULL_TOP_FORGIVENESS;
}

export type Lane = -1 | 0 | 1;

export type CollectibleKind = 'hummus' | 'banana' | 'eggplant' | 'beans' | 'fish';

export const COLLECTIBLE_ORDER: readonly CollectibleKind[] = [
  'hummus',
  'banana',
  'eggplant',
  'beans',
  'fish',
] as const;

export type ObstacleKind = 'low' | 'high' | 'full';

export type ObstacleVariant = 0 | 1 | 2;

export type GamePhase = 'start' | 'playing' | 'paused' | 'gameover';

export type InputAction = 'left' | 'right' | 'jump' | 'slide';

export interface PlayerState {
  targetLane: Lane;
  laneX: number;
  laneVel: number;
  y: number;
  vy: number;
  isJumping: boolean;
  isSliding: boolean;
  slideTimer: number;
  queuedSlideOnLand: boolean;
  runPhase: number;
  squashX: number;
  squashY: number;
  tilt: number;
  hasShield: boolean;
  invulnTimer: number;
  turboCharge: number; // 0..3
  turboTimer: number; // seconds left when active
  turboDuration: number;
  crashProgress: number;
}

export interface ObstacleEntity {
  id: number;
  kind: ObstacleKind;
  variant: ObstacleVariant;
  lane: Lane;
  z: number;
  smashed: boolean;
  smashTime: number;
  smashVx: number;
  smashVy: number;
  smashRot: number;
  passed: boolean;
}

export interface CollectibleEntity {
  id: number;
  kind: CollectibleKind;
  lane: Lane;
  laneX: number; // smooth interpolated x for magnet pull
  z: number;
  yWorld: number; // base height off deck
  bobPhase: number;
  isGolden?: boolean;
  collected: boolean;
  magnetized: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  stroke?: string;
  life: number;
  maxLife: number;
  gravity: number;
  shape: 'circle' | 'bubble' | 'rect' | 'drop' | 'star';
  rotation: number;
  vRot: number;
}

export interface FloatingText {
  text: string;
  x: number;
  y: number;
  vy: number;
  color: string;
  stroke: string;
  scale: number;
  life: number;
  maxLife: number;
}

export interface SceneryBuoy {
  side: -1 | 1;
  z: number;
  bobPhase: number;
  color: string;
}

export interface CloudEntity {
  x: number; // normalized 0..1
  y: number; // normalized 0.03..0.21
  scale: number;
  speed: number;
}

export interface SeagullEntity {
  x: number;
  y: number;
  speed: number;
  wingPhase: number;
  scale: number;
}

export interface RunStats {
  score: number;
  distance: number;
  highScore: number;
  isNewHighScore: boolean;
  maxCombo: number;
  obstaclesSmashed: number;
  counts: Record<CollectibleKind, number>;
}

export interface HudSnapshot {
  phase: GamePhase;
  score: number;
  distance: number;
  highScore: number;
  comboCount: number;
  multiplier: number;
  hasShield: boolean;
  turboCharge: number;
  turboActive: boolean;
  turboRemainingRatio: number;
  muted: boolean;
  stats: RunStats;
}

export interface SliceBound {
  kind: CollectibleKind;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface AssetsSummary {
  loaded: boolean;
  splashLoaded: boolean;
  leroyFromFile: boolean;
  itemsFromFile: boolean;
  leroySize: { w: number; h: number };
  sliceBounds: SliceBound[];
}

export interface CollectibleMeta {
  kind: CollectibleKind;
  label: string;
  shortDesc: string;
  points: number;
}

export const COLLECTIBLE_META: Record<CollectibleKind, CollectibleMeta> = {
  hummus: {
    kind: 'hummus',
    label: 'חומוס',
    shortDesc: 'מגן ניגוב \u200E+40',
    points: 40,
  },
  banana: {
    kind: 'banana',
    label: 'בננות',
    shortDesc: 'ניקוד \u200E+10',
    points: 10,
  },
  eggplant: {
    kind: 'eggplant',
    label: 'חציל',
    shortDesc: 'בונוס \u200E+25',
    points: 25,
  },
  beans: {
    kind: 'beans',
    label: 'שעועית',
    shortDesc: 'טורבו סילון \u200E+30',
    points: 30,
  },
  fish: {
    kind: 'fish',
    label: 'דג',
    shortDesc: 'קפוץ לתפוס! \u200E+50',
    points: 50,
  },
};

export interface LiroyDebugHandle {
  phase: GamePhase;
  assetsSummary: AssetsSummary;
  stats: RunStats;
  score: number;
  distance: number;
  comboCount: number;
  multiplier: number;
  player: {
    targetLane: Lane;
    laneX: number;
    y: number;
    isJumping: boolean;
    isSliding: boolean;
    hasShield: boolean;
    turboCharge: number;
    turboTimer: number;
  };
  obstacleCount: number;
  collectibleCount: number;
  triggerAction: (action: InputAction) => void;
  forcePowerup: (kind: 'shield' | 'turbo' | 'crash') => void;
  setMuted: (muted: boolean) => void;
}

declare global {
  interface Window {
    __LIROY_GAME__?: LiroyDebugHandle;
  }
}

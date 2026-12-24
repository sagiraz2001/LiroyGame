import { EquippedGear, MusicTrackId, UpgradeLevels } from './shopCatalog';

export type Lane = -1 | 0 | 1;

export type CollectibleKind = 'hummus' | 'banana' | 'eggplant' | 'beans' | 'fish';

export type RunCollectibleKind = CollectibleKind | 'coin';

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

export type LeroyAnimState = 'idle' | 'run' | 'jump' | 'fall' | 'slide' | 'hit' | 'turbo';

export type DifficultyPhase = 1 | 2 | 3;

export interface PlayerState {
  targetLane: Lane;
  laneX: number;
  laneVel: number;
  y: number;
  vy: number;
  isJumping: boolean;
  isSliding: boolean;
  slideTimer: number;
  slideGraceTimer: number;
  coyoteTimer: number;
  queuedSlideOnLand: boolean;
  runPhase: number;
  squashX: number;
  squashY: number;
  landSquash: number;
  tilt: number;
  rodWhip: number;
  hitTimer: number;
  celebrateTimer: number;
  animState: LeroyAnimState;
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
  kind: RunCollectibleKind;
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
  bestDistance: number;
  isNewHighScore: boolean;
  coinsEarned: number;
  totalCoins: number;
  maxCombo: number;
  obstaclesSmashed: number;
  obstaclesJumped: number;
  counts: Record<CollectibleKind, number>;
}

export interface HudSnapshot {
  phase: GamePhase;
  score: number;
  distance: number;
  highScore: number;
  coinsEarned: number;
  totalCoins: number;
  speedMetersPerSec: number;
  difficultyPhase: DifficultyPhase;
  comboCount: number;
  multiplier: number;
  hasShield: boolean;
  invulnRemaining: number;
  magnetLevel: number;
  turboCharge: number;
  turboActive: boolean;
  turboRemainingRatio: number;
  feverProgress: number; // 0..1
  feverActive: boolean;
  feverRemainingRatio: number;
  muted: boolean;
  musicMuted: boolean;
  activeTrack: MusicTrackId;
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
  hasRigLayers: boolean;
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

export type DailyMissionKind =
  | 'collect_hummus_run'
  | 'jump_obstacles'
  | 'reach_distance'
  | 'collect_coins'
  | 'catch_fish';

export interface DailyMission {
  id: string;
  kind: DailyMissionKind;
  title: string;
  target: number;
  progress: number;
  rewardCoins: number;
  claimed: boolean;
}

export interface DailyMissionsState {
  dateKey: string; // YYYY-MM-DD local date
  missions: DailyMission[];
}

export interface PlayerProfile {
  uid: string;
  isGuest: boolean;
  email: string | null;
  displayName: string;
  photoURL: string | null;
  username: string;
  usernameLower: string;
  needsUsernameSetup?: boolean;
  friendCode: string;
  highScore: number;
  bestDistance: number;
  coinsBalance: number;
  ownedItems: string[];
  equipped: EquippedGear;
  upgrades: UpgradeLevels;
  dailyMissions?: DailyMissionsState;
  totalHummus?: number;
  totalFish?: number;
  unlockedAchievements?: string[];
  friends: string[]; // friend UIDs (or local handles in guest mode)
  lastUpdated: number;
}

export interface FriendLeaderboardEntry {
  uid: string;
  username: string;
  displayName: string;
  photoURL: string | null;
  highScore: number;
  bestDistance: number;
  equipped: EquippedGear;
  isCurrentUser: boolean;
  isSampleRival?: boolean;
}

export interface LiroyDebugHandle {
  phase: GamePhase;
  assetsSummary: AssetsSummary;
  stats: RunStats;
  score: number;
  distance: number;
  coinsEarned: number;
  totalCoins: number;
  speedMetersPerSec: number;
  difficultyPhase: DifficultyPhase;
  comboCount: number;
  multiplier: number;
  equipped: EquippedGear;
  upgrades: UpgradeLevels;
  musicMuted: boolean;
  player: {
    targetLane: Lane;
    laneX: number;
    y: number;
    isJumping: boolean;
    isSliding: boolean;
    animState: LeroyAnimState;
    hasShield: boolean;
    turboCharge: number;
    turboTimer: number;
  };
  obstacleCount: number;
  collectibleCount: number;
  triggerAction: (action: InputAction) => void;
  forcePowerup: (kind: 'shield' | 'turbo' | 'crash') => void;
  addTestCoins: (amount: number) => void;
  setMuted: (muted: boolean) => void;
}

declare global {
  interface Window {
    __LIROY_GAME__?: LiroyDebugHandle;
  }
}

import { AudioDiagnostics } from './audio';
import { EquippedGear, MusicTrackId, SkinId, UpgradeLevels } from './shopCatalog';

export type CameraZoomMode = 'compact' | 'normal';

export type RunMode = 'normal' | 'daily_challenge' | 'duel';

export type DeathHazardKind = 'low' | 'high' | 'full' | 'seagull';

export interface DuelTarget {
  uid: string;
  username: string;
  displayName: string;
  targetScore: number;
  targetDistance: number;
}

export interface GhostSample {
  d: number;
  l: number;
  y: number;
  s: boolean;
}

export type ConsumableId = 'boost_start_shield' | 'boost_x2_start' | 'boost_headstart_250';
export type ConsumableInventory = Record<ConsumableId, number>;
export type ArmedConsumables = Record<ConsumableId, boolean>;
export type FishExclusiveId =
  | 'title_fishing_legend'
  | 'fx_golden_fish_shower'
  | 'trail_golden_fish_bubbles';

export interface RunStats {
  score: number;
  distance: number;
  highScore: number;
  bestDistance: number;
  isNewHighScore: boolean;
  coinsEarned: number;
  totalCoins: number;
  fishEarned?: number;
  maxCombo: number;
  obstaclesSmashed: number;
  obstaclesJumped: number;
  nearMisses?: number;
  feverCount?: number;
  seagullsSurvived?: number;
  revivedUsed?: boolean;
  killedBy?: DeathHazardKind;
  mode?: RunMode;
  duelWon?: boolean;
  duelTargetName?: string;
  xpEarned?: number;
  counts: Record<CollectibleKind, number>;
}

export type HoverboardId =
  | 'board_classic'
  | 'board_cyber'
  | 'board_eggplant'
  | 'board_royal';

export interface WordHuntState {
  dateKey: string;
  word: string;
  collectedSlots: boolean[];
  completedToday: boolean;
  streakDays: number;
  lastCompletedDate?: string;
}

export interface WordHuntPopup {
  word: string;
  collectedSlots: boolean[];
  justCollectedIndex: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: RunMode;
  score: number;
  distance: number;
  highScore: number;
  coinsEarned: number;
  totalCoins: number;
  fishEarned: number;
  fishDeltaPopup: number;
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
  goldenRushActive: boolean;
  goldenRushRemainingRatio: number;
  seagullActive: boolean;
  seagullWarningLane: Lane | null;
  stormWaveActive: boolean;
  stormWaveWarningLane: Lane | null;
  hoverRemainingRatio: number;
  hoverboardActive: boolean;
  hoverboardRemainingRatio: number;
  hoverboardCount: number;
  hoverboardCooldownRatio: number;
  skyPierActive: boolean;
  skyPierRemainingRatio: number;
  wordHuntPopup: WordHuntPopup | null;
  giantBananaRemainingRatio: number;
  magnetRemainingRatio: number;
  openingX2RemainingRatio: number;
  headstartActive: boolean;
  headstartRemainingRatio: number;
  tutorialPrompt: string | null;
  rivalName: string | null;
  rivalRemainingMeters: number | null;
  duelTargetScore: number | null;
  beatPulse: number; // 0..1
  reviveTimeLeft: number; // seconds left during 'revive' phase
  muted: boolean;
  musicMuted: boolean;
  activeTrack: MusicTrackId;
  currentLyric: string | null;
  boostExpiring: boolean;
  boostCooldownActive: boolean;
  eventBanner: string | null;
  scoreDeltaPopup: number;
  coinDeltaPopup: number;
  floatingTextCount?: number;
  stats: RunStats;
}

export type Lane = -1 | 0 | 1;

export type CollectibleKind = 'hummus' | 'banana' | 'eggplant' | 'beans' | 'fish';

export type RunCollectibleKind =
  | CollectibleKind
  | 'coin'
  | 'hover_hummus'
  | 'giant_banana'
  | 'super_magnet'
  | 'word_letter';

export const COLLECTIBLE_ORDER: readonly CollectibleKind[] = [
  'hummus',
  'banana',
  'eggplant',
  'beans',
  'fish',
] as const;

export type ObstacleKind = 'low' | 'high' | 'full' | 'ramp' | 'sky_ramp';

export type ObstacleVariant = 0 | 1 | 2;

export type GamePhase = 'start' | 'playing' | 'paused' | 'revive' | 'gameover';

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
  hoverBoardTimer: number; // 5s Hover-Hummus Board
  giantBananaTimer: number; // 4s Giant Golden Banana x3 coins
  magnetTimer: number; // 7s Super Magnet
  rimFlashTimer: number; // Near-miss white-cyan rim flash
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
  magnetTime?: number;
  magnetTrail?: Array<{ laneX: number; z: number; yWorld: number }>;
  wordLetter?: string;
  wordSlotIdx?: number;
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
  loadedSkins?: SkinId[];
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
  | 'catch_fish'
  | 'near_misses';

export interface DailyMission {
  id: string;
  kind: DailyMissionKind;
  title: string;
  target: number;
  progress: number;
  rewardCoins: number;
  rewardXp?: number;
  claimed: boolean;
}

export interface DailyMissionsState {
  dateKey: string; // YYYY-MM-DD local date
  missions: DailyMission[];
}

export type WeeklyMissionKind =
  | 'weekly_distance'
  | 'weekly_fish'
  | 'weekly_fever'
  | 'weekly_coins';

export interface WeeklyMission {
  id: string;
  kind: WeeklyMissionKind;
  title: string;
  target: number;
  progress: number;
  rewardCoins: number;
  rewardXp: number;
  claimed: boolean;
}

export interface WeeklyMissionsState {
  weekKey: string;
  missions: WeeklyMission[];
}

export interface CareerStats {
  totalRuns: number;
  totalDistance: number;
  totalScore: number;
  totalCoinsEarned: number;
  totalHummus: number;
  totalBananas: number;
  totalEggplants: number;
  totalBeans: number;
  totalFish: number;
  totalNearMisses: number;
  totalFever: number;
  seagullsSurvived: number;
  duelsPlayed: number;
  duelsWon: number;
  dailyChallengesCompleted: number;
  weeklyChallengesCompleted: number;
  totalRevives: number;
  deathsByObstacle: Record<DeathHazardKind, number>;
}

export interface DailyStreakState {
  lastClaimDate: string; // YYYY-MM-DD local date
  streakDay: number; // 1..7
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
  fishBalance?: number;
  consumables?: Partial<ConsumableInventory>;
  armedConsumables?: Partial<ArmedConsumables>;
  ownedFishExclusives?: FishExclusiveId[];
  hoverboards?: number;
  ownedHoverboards?: HoverboardId[];
  equippedHoverboard?: HoverboardId;
  wordHuntState?: WordHuntState;
  shuffleLoadout?: boolean;
  xp?: number;
  equippedTitle?: string | null;
  ownedItems: string[];
  equipped: EquippedGear;
  ownedWorlds?: import('./worlds').WorldId[];
  equippedWorld?: import('./worlds').WorldId;
  upgrades: UpgradeLevels;
  dailyMissions?: DailyMissionsState;
  weeklyMissions?: WeeklyMissionsState;
  dailyStreak?: DailyStreakState;
  pendingFreeShield?: boolean;
  musicShuffle?: boolean;
  ownedTracks: MusicTrackId[];
  selectedTrack: MusicTrackId;
  shuffleTracks: boolean;
  showLyricsTicker: boolean;
  showGhost?: boolean;
  pendingChests?: number;
  runsCompleted?: number;
  reviveTokens?: number;
  totalHummus?: number;
  totalFish?: number;
  unlockedAchievements?: string[];
  claimedAchievementTiers?: Record<string, number>;
  weeklyBestScore?: number;
  weeklyKey?: string;
  dailyChallengeDate?: string;
  dailyChallengeScore?: number;
  dailyChallengeDistance?: number;
  dailyChallengeRewardDate?: string;
  stats?: CareerStats;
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
  xp?: number;
  equippedTitle?: string | null;
  weeklyBestScore?: number;
  weeklyKey?: string;
  dailyChallengeDate?: string;
  dailyChallengeScore?: number;
  dailyChallengeDistance?: number;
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
  audio: AudioDiagnostics;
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
  viewport?: {
    width: number;
    height: number;
    isLandscape: boolean;
    viewportScale: number;
    cameraZoom: CameraZoomMode;
    leroyHeightPx: number;
    leroyBounds?: {
      top: number;
      bottom: number;
      left: number;
      right: number;
    };
    forwardVisibilityRatio: number;
  };
  obstacleCount: number;
  collectibleCount: number;
  triggerAction: (action: InputAction) => void;
  forcePowerup: (kind: 'shield' | 'turbo' | 'crash') => void;
  addTestCoins: (amount: number) => void;
  setMuted: (muted: boolean) => void;
  setCameraZoom?: (mode: CameraZoomMode) => void;
  setDistance?: (meters: number) => void;
  setWorld?: (worldId: import('./worlds').WorldId) => void;
  clearObstacles?: () => void;
  clearCollectibles?: () => void;
  spawnTestObstacle?: (
    kind: 'low' | 'high' | 'full' | 'ramp',
    lane?: Lane,
    z?: number,
    variant?: ObstacleVariant
  ) => void;
  spawnTestCollectible?: (
    kind: 'coin' | 'fish' | 'hummus' | 'banana' | 'eggplant' | 'beans',
    lane?: Lane,
    z?: number,
    yWorld?: number
  ) => void;
  setUpgrades?: (upgrades: Partial<Record<import('./shopCatalog').UpgradeId, number>>) => void;
  spawnTestGoldenFish?: (lane?: Lane, z?: number, yWorld?: number) => void;
  triggerSeagullSurvival?: () => void;
  startRunWithConsumables?: (armed: Partial<ArmedConsumables>, mode?: RunMode) => void;
  activateHoverboard?: () => boolean;
  triggerSkyPier?: () => void;
  triggerStormWave?: () => void;
  spawnTestWordLetter?: (lane?: Lane, z?: number) => void;
  triggerHitStop?: () => void;
  getHoverboardState?: () => {
    active: boolean;
    remaining: number;
    cooldown: number;
    usesInRun: number;
    count: number;
  };
  getWordHuntState?: () => WordHuntState;
  getAudioPitchStep?: () => number;
  getWeatherCount?: () => number;
  getCollectiblesSnapshot?: () => Array<{
    kind: RunCollectibleKind;
    lane: number;
    laneX: number;
    z: number;
    yWorld: number;
    magnetized: boolean;
    collected: boolean;
    wordLetter?: string;
    wordSlotIdx?: number;
  }>;
  getPhysicsSnapshot?: () => {
    phase: GamePhase;
    y: number;
    vy: number;
    laneX: number;
    isJumping: boolean;
    isSliding: boolean;
    hasShield: boolean;
    score: number;
    coinsEarned: number;
    fishEarned: number;
    distance: number;
    worldId: import('./worlds').WorldId;
    shieldBreakCooldownTimer: number;
    turboCooldownTimer: number;
    invulnTimer: number;
    turboTimer: number;
    openingX2Timer: number;
    headstartActive: boolean;
    revivedUsed: boolean;
    hoverboardActive: boolean;
    skyPierActive: boolean;
    stormWaveActive: boolean;
  };
}

declare global {
  interface Window {
    __LIROY_GAME__?: LiroyDebugHandle;
  }
}

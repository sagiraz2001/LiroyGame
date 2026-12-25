import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  DEFAULT_HOVERBOARD_ID,
  DEFAULT_SKIN_ID,
  DEFAULT_TRACK_ID,
  FISH_EXCLUSIVES,
  FISH_MARKET_CONSUMABLES,
  FISH_REVIVE_TOKEN_PRICE,
  FISH_TITLE_LEGEND_LABEL,
  getDailyWordForDate,
  getShopItem,
  getUpgradeDef,
  getUpgradeNextPrice,
  getWordHuntStreakReward,
  HOVERBOARD_CHARGE_COINS,
  HOVERBOARD_CHARGE_FISH,
  HOVERBOARD_DEFS,
  isHoverboardId,
  MAX_CONSUMABLE_QTY,
  MAX_HOVERBOARDS,
  migrateOutfitToSkin,
  migrateTrackId,
  PIER_CHEST_FISH_COST,
  STARTER_HOVERBOARDS,
  type CosmeticSlot,
  type EquippedGear,
  type MusicTrackId,
  type UpgradeId,
  type UpgradeLevels,
} from '../game/shopCatalog';
import {
  type ArmedConsumables,
  type CareerStats,
  type ConsumableId,
  type ConsumableInventory,
  type DeathHazardKind,
  type FishExclusiveId,
  type FriendLeaderboardEntry,
  type HoverboardId,
  type PlayerProfile,
  type RunStats,
  type WordHuntState,
} from '../game/types';
import {
  DEFAULT_WORLD_ID,
  getWorldDef,
  isWorldId,
  type WorldId,
} from '../game/worlds';
import { auth, db, googleProvider, isFirebaseConfigured } from '../firebase';
import {
  applyRunToMissions,
  applyRunToWeeklyMissions,
  claimMissionInProfile,
  claimWeeklyMissionInProfile,
  ensureCurrentWeeklyMissions,
  ensureTodayMissions,
} from './missionsService';
import { type AchievementId, claimAchievementTier, evaluateAchievements } from './achievementsService';
import { applyDailyRewardClaim } from './dailyRewardService';
import { computeRunXp, getIsoWeekKey, getRankInfo } from './rankService';

const PROFILE_STORAGE_KEY = 'liroy_run_profile_v2';
const LEGACY_HIGH_SCORE_KEY = 'liroy_run_highscore';
const LOCAL_FRIENDS_KEY = 'liroy_run_local_friends_v1';
const REDIRECT_PENDING_KEY = 'liroy_auth_redirect_pending';

const EMPTY_CAREER_STATS: CareerStats = {
  totalRuns: 0,
  totalDistance: 0,
  totalScore: 0,
  totalCoinsEarned: 0,
  totalHummus: 0,
  totalBananas: 0,
  totalEggplants: 0,
  totalBeans: 0,
  totalFish: 0,
  totalNearMisses: 0,
  totalFever: 0,
  seagullsSurvived: 0,
  duelsPlayed: 0,
  duelsWon: 0,
  dailyChallengesCompleted: 0,
  weeklyChallengesCompleted: 0,
  totalRevives: 0,
  deathsByObstacle: { low: 0, high: 0, full: 0, seagull: 0 },
};

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function sanitizeCareerStats(raw: unknown): CareerStats {
  const src = raw && typeof raw === 'object' ? (raw as Partial<CareerStats>) : {};
  const deaths = (src.deathsByObstacle && typeof src.deathsByObstacle === 'object'
    ? src.deathsByObstacle
    : {}) as Partial<Record<DeathHazardKind, number>>;
  return {
    totalRuns: Math.max(0, Number(src.totalRuns) || 0),
    totalDistance: Math.max(0, Number(src.totalDistance) || 0),
    totalScore: Math.max(0, Number(src.totalScore) || 0),
    totalCoinsEarned: Math.max(0, Number(src.totalCoinsEarned) || 0),
    totalHummus: Math.max(0, Number(src.totalHummus) || 0),
    totalBananas: Math.max(0, Number(src.totalBananas) || 0),
    totalEggplants: Math.max(0, Number(src.totalEggplants) || 0),
    totalBeans: Math.max(0, Number(src.totalBeans) || 0),
    totalFish: Math.max(0, Number(src.totalFish) || 0),
    totalNearMisses: Math.max(0, Number(src.totalNearMisses) || 0),
    totalFever: Math.max(0, Number(src.totalFever) || 0),
    seagullsSurvived: Math.max(0, Number(src.seagullsSurvived) || 0),
    duelsPlayed: Math.max(0, Number(src.duelsPlayed) || 0),
    duelsWon: Math.max(0, Number(src.duelsWon) || 0),
    dailyChallengesCompleted: Math.max(0, Number(src.dailyChallengesCompleted) || 0),
    weeklyChallengesCompleted: Math.max(0, Number(src.weeklyChallengesCompleted) || 0),
    totalRevives: Math.max(0, Number(src.totalRevives) || 0),
    deathsByObstacle: {
      low: Math.max(0, Number(deaths.low) || 0),
      high: Math.max(0, Number(deaths.high) || 0),
      full: Math.max(0, Number(deaths.full) || 0),
      seagull: Math.max(0, Number(deaths.seagull) || 0),
    },
  };
}

function mergeCareerStats(a?: CareerStats, b?: CareerStats): CareerStats {
  const sa = sanitizeCareerStats(a ?? EMPTY_CAREER_STATS);
  const sb = sanitizeCareerStats(b ?? EMPTY_CAREER_STATS);
  return {
    totalRuns: Math.max(sa.totalRuns, sb.totalRuns),
    totalDistance: Math.max(sa.totalDistance, sb.totalDistance),
    totalScore: Math.max(sa.totalScore, sb.totalScore),
    totalCoinsEarned: Math.max(sa.totalCoinsEarned, sb.totalCoinsEarned),
    totalHummus: Math.max(sa.totalHummus, sb.totalHummus),
    totalBananas: Math.max(sa.totalBananas, sb.totalBananas),
    totalEggplants: Math.max(sa.totalEggplants, sb.totalEggplants),
    totalBeans: Math.max(sa.totalBeans, sb.totalBeans),
    totalFish: Math.max(sa.totalFish, sb.totalFish),
    totalNearMisses: Math.max(sa.totalNearMisses, sb.totalNearMisses),
    totalFever: Math.max(sa.totalFever, sb.totalFever),
    seagullsSurvived: Math.max(sa.seagullsSurvived, sb.seagullsSurvived),
    duelsPlayed: Math.max(sa.duelsPlayed, sb.duelsPlayed),
    duelsWon: Math.max(sa.duelsWon, sb.duelsWon),
    dailyChallengesCompleted: Math.max(sa.dailyChallengesCompleted, sb.dailyChallengesCompleted),
    weeklyChallengesCompleted: Math.max(sa.weeklyChallengesCompleted, sb.weeklyChallengesCompleted),
    totalRevives: Math.max(sa.totalRevives, sb.totalRevives),
    deathsByObstacle: {
      low: Math.max(sa.deathsByObstacle.low, sb.deathsByObstacle.low),
      high: Math.max(sa.deathsByObstacle.high, sb.deathsByObstacle.high),
      full: Math.max(sa.deathsByObstacle.full, sb.deathsByObstacle.full),
      seagull: Math.max(sa.deathsByObstacle.seagull, sb.deathsByObstacle.seagull),
    },
  };
}

const SAMPLE_PIER_RIVALS: ReadonlyArray<FriendLeaderboardEntry> = [
  {
    uid: 'rival_avi',
    username: 'avi_hadayag',
    displayName: 'אבי הדייג',
    photoURL: null,
    highScore: 980,
    bestDistance: 460,
    equipped: { skin: 'skin_king', trail: 'trail_cyber' },
    isCurrentUser: false,
    isSampleRival: true,
  },
  {
    uid: 'rival_noa',
    username: 'noa_hummus',
    displayName: 'נועה חומוס',
    photoURL: null,
    highScore: 640,
    bestDistance: 315,
    equipped: { skin: 'skin_chef', trail: 'trail_hummus' },
    isCurrentUser: false,
    isSampleRival: true,
  },
  {
    uid: 'rival_danny',
    username: 'danny_banana',
    displayName: 'דני בננה',
    photoURL: null,
    highScore: 390,
    bestDistance: 195,
    equipped: { skin: 'skin_banana', trail: 'trail_banana' },
    isCurrentUser: false,
    isSampleRival: true,
  },
];

const EQUIP_CATEGORIES: readonly CosmeticSlot[] = ['skin', 'trail', 'effect', 'music'];

function sanitizeUpgrades(raw: unknown): UpgradeLevels {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as Record<string, unknown>;
  const out: UpgradeLevels = {};
  for (const key of ['upg_magnet', 'upg_shield', 'upg_multiplier', 'upg_turbo', 'upg_reflex', 'upg_lucky_rod'] as UpgradeId[]) {
    const val = Number(obj[key]);
    if (Number.isFinite(val) && val > 0) {
      out[key] = Math.min(5, Math.floor(val));
    }
  }
  return out;
}

function randomChars(length: number, alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}

export function cleanUsernameDisplay(raw: string): string {
  return raw.trim().replace(/^@+/, '').replace(/[^a-zA-Z0-9_]/g, '');
}

export function normalizeUsername(raw: string): string {
  return cleanUsernameDisplay(raw).toLowerCase();
}

export function validateUsername(
  raw: string
): { valid: boolean; username: string; usernameLower: string; error?: string } {
  const cleaned = cleanUsernameDisplay(raw);
  const lower = cleaned.toLowerCase();
  if (cleaned.length < 3) {
    return {
      valid: false,
      username: cleaned,
      usernameLower: lower,
      error: 'שם משתמש חייב להכיל לפחות 3 תווים באנגלית או מספרים',
    };
  }
  if (cleaned.length > 16) {
    return {
      valid: false,
      username: cleaned,
      usernameLower: lower,
      error: 'שם משתמש יכול להכיל עד 16 תווים',
    };
  }
  if (!/^[a-zA-Z0-9_]+$/.test(cleaned)) {
    return {
      valid: false,
      username: cleaned,
      usernameLower: lower,
      error: 'מותר להשתמש באותיות אנגלית, מספרים וקו תחתון בלבד',
    };
  }
  return { valid: true, username: cleaned, usernameLower: lower };
}

function readLegacyHighScore(): number {
  try {
    const raw = localStorage.getItem(LEGACY_HIGH_SCORE_KEY);
    const val = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(val) && val > 0 ? val : 0;
  } catch {
    return 0;
  }
}

function normalizeMusicState(
  rawOwnedItems: unknown,
  rawOwnedTracks: unknown,
  rawEquipped: EquippedGear,
  rawSelectedTrack: unknown,
  rawShuffle: unknown,
  rawShowLyrics: unknown
): {
  ownedItems: string[];
  ownedTracks: MusicTrackId[];
  selectedTrack: MusicTrackId;
  equipped: EquippedGear;
  shuffleTracks: boolean;
  showLyricsTicker: boolean;
} {
  const ownedSet = new Set<string>([DEFAULT_TRACK_ID, DEFAULT_SKIN_ID]);
  const trackSet = new Set<MusicTrackId>([DEFAULT_TRACK_ID]);

  if (Array.isArray(rawOwnedItems)) {
    for (const entry of rawOwnedItems) {
      if (typeof entry !== 'string') continue;
      const migratedTrack = migrateTrackId(entry);
      if (migratedTrack) {
        ownedSet.add(migratedTrack);
        trackSet.add(migratedTrack);
        continue;
      }
      const migratedSkin = migrateOutfitToSkin(entry);
      if (migratedSkin) {
        ownedSet.add(migratedSkin);
        continue;
      }
      if (!entry.startsWith('track_') && getShopItem(entry)) {
        ownedSet.add(entry);
      }
    }
  }

  if (Array.isArray(rawOwnedTracks)) {
    for (const entry of rawOwnedTracks) {
      if (typeof entry !== 'string') continue;
      const migrated = migrateTrackId(entry);
      if (migrated) {
        ownedSet.add(migrated);
        trackSet.add(migrated);
      }
    }
  }

  const candSelected =
    (typeof rawSelectedTrack === 'string' ? migrateTrackId(rawSelectedTrack) : null) ??
    (typeof rawEquipped.music === 'string' ? migrateTrackId(rawEquipped.music) : null) ??
    DEFAULT_TRACK_ID;
  const selectedTrack: MusicTrackId = trackSet.has(candSelected) ? candSelected : DEFAULT_TRACK_ID;
  const equippedSkin =
    rawEquipped.skin && ownedSet.has(rawEquipped.skin) ? rawEquipped.skin : DEFAULT_SKIN_ID;

  return {
    ownedItems: Array.from(ownedSet),
    ownedTracks: Array.from(trackSet),
    selectedTrack,
    equipped: {
      ...rawEquipped,
      skin: equippedSkin,
      music: selectedTrack,
    },
    shuffleTracks: Boolean(rawShuffle),
    showLyricsTicker: rawShowLyrics !== false,
  };
}

export function createGuestProfile(): PlayerProfile {
  const suffix = randomChars(4, '0123456789');
  const code = `LR-${randomChars(4)}`;
  const username = `liroy_${suffix}`;
  return {
    uid: `guest_${suffix}_${Date.now().toString(36)}`,
    isGuest: true,
    email: null,
    displayName: 'לירוי אורח',
    photoURL: null,
    username,
    usernameLower: username.toLowerCase(),
    needsUsernameSetup: false,
    friendCode: code,
    highScore: readLegacyHighScore(),
    bestDistance: 0,
    coinsBalance: 0,
    fishBalance: 0,
    consumables: { boost_start_shield: 0, boost_x2_start: 0, boost_headstart_250: 0 },
    armedConsumables: { boost_start_shield: false, boost_x2_start: false, boost_headstart_250: false },
    ownedFishExclusives: [],
    hoverboards: STARTER_HOVERBOARDS,
    ownedHoverboards: [DEFAULT_HOVERBOARD_ID],
    equippedHoverboard: DEFAULT_HOVERBOARD_ID,
    wordHuntState: ensureTodayWordHunt(),
    shuffleLoadout: false,
    xp: 0,
    ownedItems: [DEFAULT_TRACK_ID, DEFAULT_SKIN_ID],
    equipped: { skin: DEFAULT_SKIN_ID, music: DEFAULT_TRACK_ID },
    ownedWorlds: [DEFAULT_WORLD_ID],
    equippedWorld: DEFAULT_WORLD_ID,
    upgrades: {},
    dailyMissions: ensureTodayMissions(),
    weeklyMissions: ensureCurrentWeeklyMissions(),
    claimedAchievementTiers: {},
    weeklyBestScore: 0,
    weeklyKey: getIsoWeekKey(),
    stats: sanitizeCareerStats(EMPTY_CAREER_STATS),
    showGhost: true,
    musicShuffle: false,
    ownedTracks: [DEFAULT_TRACK_ID],
    selectedTrack: DEFAULT_TRACK_ID,
    shuffleTracks: false,
    showLyricsTicker: true,
    friends: [],
    lastUpdated: Date.now(),
  };
}

function sanitizeOwnedHoverboards(raw: unknown): HoverboardId[] {
  const set = new Set<HoverboardId>([DEFAULT_HOVERBOARD_ID]);
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === 'string' && isHoverboardId(item)) {
        set.add(item);
      }
    }
  }
  return Array.from(set);
}

function sanitizeEquippedHoverboard(raw: unknown, owned: HoverboardId[]): HoverboardId {
  if (typeof raw === 'string' && isHoverboardId(raw) && owned.includes(raw)) {
    return raw;
  }
  return DEFAULT_HOVERBOARD_ID;
}

export function ensureTodayWordHunt(raw?: WordHuntState): WordHuntState {
  const todayKey = getTodayDateKey();
  const word = getDailyWordForDate(todayKey);
  if (raw && raw.dateKey === todayKey && raw.word === word && Array.isArray(raw.collectedSlots) && raw.collectedSlots.length === word.length) {
    return {
      dateKey: todayKey,
      word,
      collectedSlots: raw.collectedSlots.map(Boolean),
      completedToday: Boolean(raw.completedToday),
      streakDays: Math.max(0, Number(raw.streakDays) || 0),
      lastCompletedDate: raw.lastCompletedDate,
    };
  }
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yKey = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;
  const keepStreak = raw?.lastCompletedDate === yKey || raw?.lastCompletedDate === todayKey ? Math.max(0, Number(raw?.streakDays) || 0) : 0;
  return {
    dateKey: todayKey,
    word,
    collectedSlots: Array.from({ length: word.length }, () => false),
    completedToday: false,
    streakDays: keepStreak,
    lastCompletedDate: raw?.lastCompletedDate,
  };
}

function sanitizeConsumables(raw: unknown): ConsumableInventory {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const clampQty = (v: unknown) =>
    Math.min(MAX_CONSUMABLE_QTY, Math.max(0, Math.floor(Number(v) || 0)));
  return {
    boost_start_shield: clampQty(obj.boost_start_shield),
    boost_x2_start: clampQty(obj.boost_x2_start),
    boost_headstart_250: clampQty(obj.boost_headstart_250),
  };
}

function sanitizeArmedConsumables(raw: unknown, invRaw?: unknown): ArmedConsumables {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const inv = sanitizeConsumables(invRaw);
  return {
    boost_start_shield: Boolean(obj.boost_start_shield) && inv.boost_start_shield > 0,
    boost_x2_start: Boolean(obj.boost_x2_start) && inv.boost_x2_start > 0,
    boost_headstart_250: Boolean(obj.boost_headstart_250) && inv.boost_headstart_250 > 0,
  };
}

function sanitizeFishExclusives(raw: unknown): FishExclusiveId[] {
  if (!Array.isArray(raw)) return [];
  const valid = new Set<FishExclusiveId>([
    'title_fishing_legend',
    'fx_golden_fish_shower',
    'trail_golden_fish_bubbles',
  ]);
  return Array.from(
    new Set(raw.filter((x): x is FishExclusiveId => typeof x === 'string' && valid.has(x as FishExclusiveId)))
  );
}

function sanitizeOwnedWorlds(raw: unknown): WorldId[] {
  const set = new Set<WorldId>([DEFAULT_WORLD_ID]);
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === 'string' && isWorldId(item)) {
        set.add(item);
      }
    }
  }
  return Array.from(set);
}

function sanitizeEquippedWorld(raw: unknown, owned: WorldId[]): WorldId {
  if (typeof raw === 'string' && isWorldId(raw) && owned.includes(raw)) {
    return raw;
  }
  return DEFAULT_WORLD_ID;
}

function sanitizeEquipped(raw: unknown): EquippedGear {
  if (!raw || typeof raw !== 'object') return { skin: DEFAULT_SKIN_ID };
  const obj = raw as Record<string, unknown>;
  const out: EquippedGear = {};
  for (const cat of EQUIP_CATEGORIES) {
    const id = obj[cat];
    if (typeof id !== 'string') continue;
    if (cat === 'music') {
      const migrated = migrateTrackId(id);
      if (migrated && getShopItem(migrated)) {
        out.music = migrated;
      }
    } else if (cat === 'skin') {
      const migratedSkin = migrateOutfitToSkin(id);
      if (migratedSkin && getShopItem(migratedSkin)) {
        out.skin = migratedSkin;
      }
    } else if (getShopItem(id)) {
      out[cat] = id;
    }
  }
  if (!out.skin) {
    for (const legacyKey of ['hat', 'vest', 'glasses', 'rod']) {
      const val = obj[legacyKey];
      if (typeof val === 'string') {
        const migratedSkin = migrateOutfitToSkin(val);
        if (migratedSkin) {
          out.skin = migratedSkin;
          break;
        }
      }
    }
  }
  if (!out.skin) {
    out.skin = DEFAULT_SKIN_ID;
  }
  return out;
}

export function loadLocalProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) {
      const fresh = createGuestProfile();
      saveLocalProfile(fresh);
      return fresh;
    }
    const parsed = JSON.parse(raw) as Partial<PlayerProfile> & {
      equippedItems?: EquippedGear;
      updatedAt?: number;
    };
    const fallback = createGuestProfile();
    const legacyBest = readLegacyHighScore();
    const cleanedName =
      typeof parsed.username === 'string' && parsed.username
        ? cleanUsernameDisplay(parsed.username) || fallback.username
        : fallback.username;

    const musicState = normalizeMusicState(
      parsed.ownedItems,
      parsed.ownedTracks,
      sanitizeEquipped(parsed.equippedItems ?? parsed.equipped),
      parsed.selectedTrack,
      parsed.shuffleTracks ?? parsed.musicShuffle,
      parsed.showLyricsTicker
    );

    return {
      uid: typeof parsed.uid === 'string' && parsed.uid ? parsed.uid : fallback.uid,
      isGuest: parsed.isGuest !== false,
      email: typeof parsed.email === 'string' ? parsed.email : null,
      displayName:
        typeof parsed.displayName === 'string' && parsed.displayName
          ? parsed.displayName
          : 'לירוי אורח',
      photoURL: typeof parsed.photoURL === 'string' ? parsed.photoURL : null,
      username: cleanedName,
      usernameLower: cleanedName.toLowerCase(),
      needsUsernameSetup: Boolean(parsed.needsUsernameSetup),
      friendCode:
        typeof parsed.friendCode === 'string' && parsed.friendCode
          ? parsed.friendCode.toUpperCase()
          : fallback.friendCode,
      highScore: Math.max(
        legacyBest,
        Number.isFinite(parsed.highScore) ? Number(parsed.highScore) : 0
      ),
      bestDistance: Math.max(
        0,
        Number.isFinite(parsed.bestDistance) ? Number(parsed.bestDistance) : 0
      ),
      coinsBalance: Math.max(
        0,
        Math.floor(Number.isFinite(parsed.coinsBalance) ? Number(parsed.coinsBalance) : 0)
      ),
      xp: Math.max(0, Math.floor(Number.isFinite(parsed.xp) ? Number(parsed.xp) : 0)),
      equippedTitle: typeof parsed.equippedTitle === 'string' ? parsed.equippedTitle : undefined,
      ownedItems: musicState.ownedItems,
      equipped: musicState.equipped,
      ownedWorlds: sanitizeOwnedWorlds(parsed.ownedWorlds),
      equippedWorld: sanitizeEquippedWorld(
        parsed.equippedWorld,
        sanitizeOwnedWorlds(parsed.ownedWorlds)
      ),
      upgrades: sanitizeUpgrades(parsed.upgrades),
      dailyMissions: ensureTodayMissions(parsed.dailyMissions),
      weeklyMissions: ensureCurrentWeeklyMissions(parsed.weeklyMissions),
      claimedAchievementTiers:
        parsed.claimedAchievementTiers && typeof parsed.claimedAchievementTiers === 'object'
          ? (parsed.claimedAchievementTiers as Record<string, number>)
          : {},
      weeklyBestScore:
        parsed.weeklyKey === getIsoWeekKey()
          ? Math.max(0, Number(parsed.weeklyBestScore) || 0)
          : 0,
      weeklyKey: getIsoWeekKey(),
      dailyChallengeDate:
        typeof parsed.dailyChallengeDate === 'string' ? parsed.dailyChallengeDate : undefined,
      dailyChallengeScore:
        typeof parsed.dailyChallengeScore === 'number' ? parsed.dailyChallengeScore : undefined,
      dailyChallengeDistance:
        typeof parsed.dailyChallengeDistance === 'number' ? parsed.dailyChallengeDistance : undefined,
      dailyChallengeRewardDate:
        typeof parsed.dailyChallengeRewardDate === 'string' ? parsed.dailyChallengeRewardDate : undefined,
      stats: sanitizeCareerStats(parsed.stats),
      showGhost: parsed.showGhost !== false,
      dailyStreak:
        parsed.dailyStreak && typeof parsed.dailyStreak.lastClaimDate === 'string'
          ? {
              lastClaimDate: parsed.dailyStreak.lastClaimDate,
              streakDay: Math.min(7, Math.max(1, Number(parsed.dailyStreak.streakDay) || 1)),
            }
          : undefined,
      pendingFreeShield: Boolean(parsed.pendingFreeShield),
      musicShuffle: musicState.shuffleTracks,
      ownedTracks: musicState.ownedTracks,
      selectedTrack: musicState.selectedTrack,
      shuffleTracks: musicState.shuffleTracks,
      showLyricsTicker: musicState.showLyricsTicker,
      pendingChests: Math.max(0, Number(parsed.pendingChests) || 0),
      runsCompleted: Math.max(0, Number(parsed.runsCompleted) || 0),
      reviveTokens: Math.max(0, Number(parsed.reviveTokens) || 0),
      fishBalance:
        typeof parsed.fishBalance === 'number' && Number.isFinite(parsed.fishBalance)
          ? Math.max(0, Math.floor(parsed.fishBalance))
          : Math.max(0, sanitizeCareerStats(parsed.stats).totalFish || Number(parsed.totalFish) || 0),
      consumables: sanitizeConsumables(parsed.consumables),
      armedConsumables: sanitizeArmedConsumables(parsed.armedConsumables, parsed.consumables),
      ownedFishExclusives: sanitizeFishExclusives(parsed.ownedFishExclusives),
      hoverboards:
        typeof parsed.hoverboards === 'number' && Number.isFinite(parsed.hoverboards)
          ? Math.min(MAX_HOVERBOARDS, Math.max(0, Math.floor(parsed.hoverboards)))
          : STARTER_HOVERBOARDS,
      ownedHoverboards: sanitizeOwnedHoverboards(parsed.ownedHoverboards),
      equippedHoverboard: sanitizeEquippedHoverboard(
        parsed.equippedHoverboard,
        sanitizeOwnedHoverboards(parsed.ownedHoverboards)
      ),
      wordHuntState: ensureTodayWordHunt(parsed.wordHuntState),
      shuffleLoadout: Boolean(parsed.shuffleLoadout),
      totalHummus: Math.max(0, Number(parsed.totalHummus) || 0),
      totalFish: Math.max(0, Number(parsed.totalFish) || 0),
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
        ? Array.from(new Set(parsed.unlockedAchievements.filter((x): x is string => typeof x === 'string')))
        : [],
      friends: Array.isArray(parsed.friends)
        ? Array.from(new Set(parsed.friends.filter((x): x is string => typeof x === 'string')))
        : [],
      lastUpdated: Number.isFinite(parsed.updatedAt ?? parsed.lastUpdated)
        ? Number(parsed.updatedAt ?? parsed.lastUpdated)
        : Date.now(),
    };
  } catch {
    return createGuestProfile();
  }
}

export function saveLocalProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    localStorage.setItem(LEGACY_HIGH_SCORE_KEY, String(Math.max(0, Math.floor(profile.highScore))));
  } catch {
    // ignore storage errors
  }
}

function loadLocalCustomFriends(): FriendLeaderboardEntry[] {
  try {
    const raw = localStorage.getItem(LOCAL_FRIENDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const cleaned = (parsed as FriendLeaderboardEntry[]).filter(
      (entry) =>
        entry &&
        typeof entry.username === 'string' &&
        validateUsername(entry.username).valid
    );
    if (cleaned.length !== parsed.length) {
      saveLocalCustomFriends(cleaned);
    }
    return cleaned;
  } catch {
    return [];
  }
}

function saveLocalCustomFriends(entries: FriendLeaderboardEntry[]): void {
  try {
    localStorage.setItem(LOCAL_FRIENDS_KEY, JSON.stringify(entries));
  } catch {
    // ignore
  }
}

/**
 * Writes exact Firestore profile schema to users/{uid}:
 * username, usernameLower, highScore, bestDistance, coinsBalance, ownedItems,
 * equippedItems, friends, updatedAt (plus display metadata for leaderboard cards).
 */
export async function syncProfileToFirestore(profile: PlayerProfile): Promise<void> {
  if (profile.isGuest || !isFirebaseConfigured) return;
  try {
    const now = Date.now();
    await setDoc(
      doc(db, 'users', profile.uid),
      {
        uid: profile.uid,
        username: profile.username,
        usernameLower: profile.usernameLower,
        displayName: profile.displayName,
        photoURL: profile.photoURL,
        friendCode: profile.friendCode,
        highScore: profile.highScore,
        bestDistance: profile.bestDistance,
        coinsBalance: profile.coinsBalance,
        xp: profile.xp ?? 0,
        equippedTitle: profile.equippedTitle ?? null,
        ownedItems: profile.ownedItems,
        equippedItems: profile.equipped,
        ownedWorlds: sanitizeOwnedWorlds(profile.ownedWorlds),
        equippedWorld: profile.equippedWorld ?? DEFAULT_WORLD_ID,
        upgrades: profile.upgrades,
        dailyMissions: profile.dailyMissions,
        weeklyMissions: profile.weeklyMissions ?? null,
        claimedAchievementTiers: profile.claimedAchievementTiers ?? {},
        weeklyBestScore: profile.weeklyBestScore ?? 0,
        weeklyKey: profile.weeklyKey ?? getIsoWeekKey(),
        dailyChallengeDate: profile.dailyChallengeDate ?? null,
        dailyChallengeScore: profile.dailyChallengeScore ?? 0,
        dailyChallengeDistance: profile.dailyChallengeDistance ?? 0,
        dailyChallengeRewardDate: profile.dailyChallengeRewardDate ?? null,
        stats: profile.stats ?? sanitizeCareerStats(EMPTY_CAREER_STATS),
        showGhost: profile.showGhost !== false,
        dailyStreak: profile.dailyStreak ?? null,
        pendingFreeShield: Boolean(profile.pendingFreeShield),
        musicShuffle: Boolean(profile.shuffleTracks),
        ownedTracks: profile.ownedTracks,
        selectedTrack: profile.selectedTrack,
        shuffleTracks: Boolean(profile.shuffleTracks),
        showLyricsTicker: profile.showLyricsTicker !== false,
        pendingChests: profile.pendingChests ?? 0,
        runsCompleted: profile.runsCompleted ?? 0,
        reviveTokens: profile.reviveTokens ?? 0,
        fishBalance: Math.max(0, profile.fishBalance ?? 0),
        consumables: sanitizeConsumables(profile.consumables),
        armedConsumables: sanitizeArmedConsumables(profile.armedConsumables, profile.consumables),
        ownedFishExclusives: sanitizeFishExclusives(profile.ownedFishExclusives),
        hoverboards: Math.min(MAX_HOVERBOARDS, Math.max(0, profile.hoverboards ?? STARTER_HOVERBOARDS)),
        ownedHoverboards: sanitizeOwnedHoverboards(profile.ownedHoverboards),
        equippedHoverboard: sanitizeEquippedHoverboard(
          profile.equippedHoverboard,
          sanitizeOwnedHoverboards(profile.ownedHoverboards)
        ),
        wordHuntState: ensureTodayWordHunt(profile.wordHuntState),
        shuffleLoadout: Boolean(profile.shuffleLoadout),
        totalHummus: profile.totalHummus ?? 0,
        totalFish: profile.totalFish ?? 0,
        unlockedAchievements: profile.unlockedAchievements ?? [],
        friends: profile.friends,
        updatedAt: now,
      },
      { merge: true }
    );
  } catch {
    // Graceful offline tolerance — localStorage keeps all progress intact
  }
}

async function tryReserveUsernameSilently(uid: string, desired: string): Promise<string | null> {
  const cleaned = cleanUsernameDisplay(desired).slice(0, 16);
  const check = validateUsername(cleaned);
  if (!check.valid) return null;

  try {
    await runTransaction(db, async (tx) => {
      const ref = doc(db, 'usernames', check.usernameLower);
      const snap = await tx.get(ref);
      if (snap.exists()) {
        if (snap.data()?.uid !== uid) {
          throw new Error('TAKEN');
        }
        return;
      }
      tx.set(ref, { uid, username: check.username });
    });
    return check.username;
  } catch {
    return null;
  }
}

function mergeUpgradeLevels(a: UpgradeLevels, b: UpgradeLevels): UpgradeLevels {
  const out: UpgradeLevels = { ...a };
  for (const key of ['upg_magnet', 'upg_shield', 'upg_multiplier', 'upg_turbo', 'upg_reflex', 'upg_lucky_rod'] as UpgradeId[]) {
    const best = Math.max(a[key] ?? 0, b[key] ?? 0);
    if (best > 0) out[key] = best;
  }
  return out;
}

async function mergeSignedInUser(user: User): Promise<PlayerProfile> {
  const local = loadLocalProfile();
  const baseSuggested =
    cleanUsernameDisplay(
      (user.email?.split('@')[0] ?? user.displayName ?? `liroy_${user.uid.slice(0, 4)}`).slice(
        0,
        14
      )
    ) || `liroy_${user.uid.slice(0, 4)}`;

  const localMusic = normalizeMusicState(
    local.ownedItems,
    local.ownedTracks,
    local.equipped,
    local.selectedTrack,
    local.shuffleTracks,
    local.showLyricsTicker
  );

  let merged: PlayerProfile = {
    uid: user.uid,
    isGuest: false,
    email: user.email,
    displayName: user.displayName || local.displayName || 'שחקן לירוי',
    photoURL: user.photoURL,
    username: local.isGuest ? baseSuggested : local.username,
    usernameLower: (local.isGuest ? baseSuggested : local.username).toLowerCase(),
    needsUsernameSetup: false,
    friendCode: local.friendCode || `LR-${randomChars(4)}`,
    highScore: local.highScore,
    bestDistance: local.bestDistance,
    coinsBalance: local.coinsBalance,
    ownedItems: localMusic.ownedItems,
    equipped: localMusic.equipped,
    upgrades: { ...local.upgrades },
    dailyMissions: ensureTodayMissions(local.dailyMissions),
    dailyStreak: local.dailyStreak,
    pendingFreeShield: local.pendingFreeShield,
    musicShuffle: localMusic.shuffleTracks,
    ownedTracks: localMusic.ownedTracks,
    selectedTrack: localMusic.selectedTrack,
    shuffleTracks: localMusic.shuffleTracks,
    showLyricsTicker: localMusic.showLyricsTicker,
    pendingChests: local.pendingChests,
    runsCompleted: local.runsCompleted,
    reviveTokens: local.reviveTokens,
    totalHummus: local.totalHummus,
    totalFish: local.totalFish,
    unlockedAchievements: local.unlockedAchievements,
    friends: local.isGuest ? [] : local.friends.slice(),
    lastUpdated: Date.now(),
  };

  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const remote = snap.data() as Partial<PlayerProfile> & {
        equippedItems?: EquippedGear;
        updatedAt?: number;
      };
      const combinedOwnedRaw = [
        ...(Array.isArray(remote.ownedItems) ? remote.ownedItems : []),
        ...local.ownedItems,
      ];
      const combinedTracksRaw = [
        ...(Array.isArray(remote.ownedTracks) ? remote.ownedTracks : []),
        ...local.ownedTracks,
      ];
      const combinedEquippedRaw: EquippedGear = {
        ...sanitizeEquipped(local.equipped),
        ...sanitizeEquipped(remote.equippedItems ?? remote.equipped),
      };
      const mergedMusic = normalizeMusicState(
        combinedOwnedRaw,
        combinedTracksRaw,
        combinedEquippedRaw,
        remote.selectedTrack ?? local.selectedTrack,
        remote.shuffleTracks ?? remote.musicShuffle ?? local.shuffleTracks,
        remote.showLyricsTicker ?? local.showLyricsTicker
      );
      const unionFriends = Array.from(
        new Set([
          ...(Array.isArray(remote.friends) ? remote.friends : []),
          ...(local.isGuest ? [] : local.friends),
        ])
      );
      const chosenName =
        typeof remote.username === 'string' && remote.username
          ? cleanUsernameDisplay(remote.username)
          : baseSuggested;
      const localMissions = ensureTodayMissions(local.dailyMissions);
      const remoteMissions = ensureTodayMissions(remote.dailyMissions);
      const mergedMissions =
        remoteMissions.dateKey === localMissions.dateKey
          ? {
              dateKey: localMissions.dateKey,
              missions: localMissions.missions.map((lm, i) => {
                const rm = remoteMissions.missions[i];
                if (!rm || rm.id !== lm.id) return lm;
                return {
                  ...lm,
                  progress: Math.max(lm.progress, rm.progress),
                  claimed: lm.claimed || rm.claimed,
                };
              }),
            }
          : localMissions;

      const weekKey = getIsoWeekKey();
      const localWeekly = ensureCurrentWeeklyMissions(local.weeklyMissions);
      const remoteWeekly = ensureCurrentWeeklyMissions(remote.weeklyMissions);
      const mergedWeekly =
        remoteWeekly.weekKey === localWeekly.weekKey
          ? {
              weekKey: localWeekly.weekKey,
              missions: localWeekly.missions.map((lm, i) => {
                const rm = remoteWeekly.missions[i];
                if (!rm || rm.id !== lm.id) return lm;
                return {
                  ...lm,
                  progress: Math.max(lm.progress, rm.progress),
                  claimed: lm.claimed || rm.claimed,
                };
              }),
            }
          : localWeekly;

      const mergedClaimedTiers: Record<string, number> = {
        ...(local.claimedAchievementTiers ?? {}),
      };
      if (remote.claimedAchievementTiers && typeof remote.claimedAchievementTiers === 'object') {
        for (const [k, v] of Object.entries(remote.claimedAchievementTiers)) {
          mergedClaimedTiers[k] = Math.max(mergedClaimedTiers[k] ?? 0, Number(v) || 0);
        }
      }

      const todayKey = getTodayDateKey();
      const remoteDailyScore = remote.dailyChallengeDate === todayKey ? Number(remote.dailyChallengeScore || 0) : 0;
      const localDailyScore = local.dailyChallengeDate === todayKey ? Number(local.dailyChallengeScore || 0) : 0;
      const remoteDailyDist = remote.dailyChallengeDate === todayKey ? Number(remote.dailyChallengeDistance || 0) : 0;
      const localDailyDist = local.dailyChallengeDate === todayKey ? Number(local.dailyChallengeDistance || 0) : 0;

      merged = {
        uid: user.uid,
        isGuest: false,
        email: user.email,
        displayName: user.displayName || remote.displayName || 'שחקן לירוי',
        photoURL: user.photoURL || remote.photoURL || null,
        username: chosenName,
        usernameLower: (typeof remote.usernameLower === 'string' && remote.usernameLower
          ? remote.usernameLower
          : chosenName.toLowerCase()),
        needsUsernameSetup: !remote.usernameLower,
        friendCode:
          typeof remote.friendCode === 'string' && remote.friendCode
            ? remote.friendCode
            : merged.friendCode,
        highScore: Math.max(Number(remote.highScore || 0), local.highScore),
        bestDistance: Math.max(Number(remote.bestDistance || 0), local.bestDistance),
        coinsBalance: Math.max(Number(remote.coinsBalance || 0), local.coinsBalance),
        xp: Math.max(Number(remote.xp || 0), local.xp ?? 0),
        equippedTitle:
          (typeof remote.equippedTitle === 'string' && remote.equippedTitle) ||
          local.equippedTitle,
        ownedItems: mergedMusic.ownedItems,
        equipped: mergedMusic.equipped,
        ownedWorlds: sanitizeOwnedWorlds([
          ...(Array.isArray(remote.ownedWorlds) ? remote.ownedWorlds : []),
          ...(local.ownedWorlds ?? []),
        ]),
        equippedWorld: sanitizeEquippedWorld(
          remote.equippedWorld ?? local.equippedWorld,
          sanitizeOwnedWorlds([
            ...(Array.isArray(remote.ownedWorlds) ? remote.ownedWorlds : []),
            ...(local.ownedWorlds ?? []),
          ])
        ),
        upgrades: mergeUpgradeLevels(local.upgrades, sanitizeUpgrades(remote.upgrades)),
        dailyMissions: mergedMissions,
        weeklyMissions: mergedWeekly,
        claimedAchievementTiers: mergedClaimedTiers,
        weeklyBestScore:
          remote.weeklyKey === weekKey || local.weeklyKey === weekKey
            ? Math.max(
                remote.weeklyKey === weekKey ? Number(remote.weeklyBestScore || 0) : 0,
                local.weeklyKey === weekKey ? Number(local.weeklyBestScore || 0) : 0
              )
            : 0,
        weeklyKey: weekKey,
        dailyChallengeDate: remoteDailyScore > 0 || localDailyScore > 0 ? todayKey : undefined,
        dailyChallengeScore: Math.max(remoteDailyScore, localDailyScore) || undefined,
        dailyChallengeDistance: Math.max(remoteDailyDist, localDailyDist) || undefined,
        dailyChallengeRewardDate:
          remote.dailyChallengeRewardDate === todayKey || local.dailyChallengeRewardDate === todayKey
            ? todayKey
            : undefined,
        stats: mergeCareerStats(local.stats, remote.stats),
        showGhost: remote.showGhost !== undefined ? remote.showGhost !== false : local.showGhost !== false,
        dailyStreak: remote.dailyStreak ?? local.dailyStreak,
        pendingFreeShield: Boolean(remote.pendingFreeShield || local.pendingFreeShield),
        musicShuffle: mergedMusic.shuffleTracks,
        ownedTracks: mergedMusic.ownedTracks,
        selectedTrack: mergedMusic.selectedTrack,
        shuffleTracks: mergedMusic.shuffleTracks,
        showLyricsTicker: mergedMusic.showLyricsTicker,
        pendingChests: Math.max(Number(remote.pendingChests || 0), local.pendingChests ?? 0),
        runsCompleted: Math.max(Number(remote.runsCompleted || 0), local.runsCompleted ?? 0),
        reviveTokens: Math.max(Number(remote.reviveTokens || 0), local.reviveTokens ?? 0),
        fishBalance: (() => {
          const rFish = remote.fishBalance;
          const lFish = local.fishBalance;
          const mergedStats = mergeCareerStats(local.stats, remote.stats);
          const fallback = mergedStats.totalFish ?? 0;
          const remoteVal = typeof rFish === 'number' && Number.isFinite(rFish) ? Math.max(0, rFish) : fallback;
          const localVal = typeof lFish === 'number' && Number.isFinite(lFish) ? Math.max(0, lFish) : fallback;
          return Math.max(remoteVal, localVal);
        })(),
        consumables: (() => {
          const rC = sanitizeConsumables(remote.consumables);
          const lC = sanitizeConsumables(local.consumables);
          return {
            boost_start_shield: Math.max(rC.boost_start_shield, lC.boost_start_shield),
            boost_x2_start: Math.max(rC.boost_x2_start, lC.boost_x2_start),
            boost_headstart_250: Math.max(rC.boost_headstart_250, lC.boost_headstart_250),
          };
        })(),
        armedConsumables: sanitizeArmedConsumables(
          remote.armedConsumables ?? local.armedConsumables,
          {
            boost_start_shield: Math.max(
              sanitizeConsumables(remote.consumables).boost_start_shield,
              sanitizeConsumables(local.consumables).boost_start_shield
            ),
            boost_x2_start: Math.max(
              sanitizeConsumables(remote.consumables).boost_x2_start,
              sanitizeConsumables(local.consumables).boost_x2_start
            ),
            boost_headstart_250: Math.max(
              sanitizeConsumables(remote.consumables).boost_headstart_250,
              sanitizeConsumables(local.consumables).boost_headstart_250
            ),
          }
        ),
        ownedFishExclusives: Array.from(
          new Set<FishExclusiveId>([
            ...sanitizeFishExclusives(remote.ownedFishExclusives),
            ...sanitizeFishExclusives(local.ownedFishExclusives),
          ])
        ),
        hoverboards: Math.min(
          MAX_HOVERBOARDS,
          Math.max(
            typeof remote.hoverboards === 'number' ? remote.hoverboards : STARTER_HOVERBOARDS,
            typeof local.hoverboards === 'number' ? local.hoverboards : STARTER_HOVERBOARDS
          )
        ),
        ownedHoverboards: Array.from(
          new Set<HoverboardId>([
            ...sanitizeOwnedHoverboards(remote.ownedHoverboards),
            ...sanitizeOwnedHoverboards(local.ownedHoverboards),
          ])
        ),
        equippedHoverboard: sanitizeEquippedHoverboard(
          remote.equippedHoverboard ?? local.equippedHoverboard,
          Array.from(
            new Set<HoverboardId>([
              ...sanitizeOwnedHoverboards(remote.ownedHoverboards),
              ...sanitizeOwnedHoverboards(local.ownedHoverboards),
            ])
          )
        ),
        wordHuntState: ensureTodayWordHunt(
          (remote.wordHuntState?.completedToday ? remote.wordHuntState : undefined) ??
            local.wordHuntState ??
            remote.wordHuntState
        ),
        shuffleLoadout: Boolean(remote.shuffleLoadout ?? local.shuffleLoadout),
        totalHummus: Math.max(Number(remote.totalHummus || 0), local.totalHummus ?? 0),
        totalFish: Math.max(Number(remote.totalFish || 0), local.totalFish ?? 0),
        unlockedAchievements: Array.from(
          new Set([
            ...(Array.isArray(remote.unlockedAchievements) ? remote.unlockedAchievements : []),
            ...(local.unlockedAchievements ?? []),
          ])
        ),
        friends: unionFriends,
        lastUpdated: Date.now(),
      };
    } else {
      // First-time Google user: reserve a default handle if free, and ask them to confirm/customize!
      const reserved = await tryReserveUsernameSilently(user.uid, baseSuggested);
      if (reserved) {
        merged.username = reserved;
        merged.usernameLower = reserved.toLowerCase();
      } else {
        const fallbackUnique = `liroy_${user.uid.slice(0, 5)}`;
        merged.username = fallbackUnique;
        merged.usernameLower = fallbackUnique.toLowerCase();
        await tryReserveUsernameSilently(user.uid, fallbackUnique);
      }
      merged.needsUsernameSetup = true;
    }
    await syncProfileToFirestore(merged);
  } catch {
    // Offline fallback — keep merged local state usable
  }

  saveLocalProfile(merged);
  return merged;
}

function buildGuestFromCurrent(current: PlayerProfile): PlayerProfile {
  const guest = createGuestProfile();
  const musicState = normalizeMusicState(
    current.ownedItems,
    current.ownedTracks,
    current.equipped,
    current.selectedTrack,
    current.shuffleTracks,
    current.showLyricsTicker
  );
  guest.highScore = current.highScore;
  guest.bestDistance = current.bestDistance;
  guest.coinsBalance = current.coinsBalance;
  guest.fishBalance = current.fishBalance ?? 0;
  guest.consumables = sanitizeConsumables(current.consumables);
  guest.armedConsumables = sanitizeArmedConsumables(current.armedConsumables, current.consumables);
  guest.ownedFishExclusives = sanitizeFishExclusives(current.ownedFishExclusives);
  guest.hoverboards = current.hoverboards ?? STARTER_HOVERBOARDS;
  guest.ownedHoverboards = sanitizeOwnedHoverboards(current.ownedHoverboards);
  guest.equippedHoverboard = sanitizeEquippedHoverboard(current.equippedHoverboard, guest.ownedHoverboards);
  guest.wordHuntState = ensureTodayWordHunt(current.wordHuntState);
  guest.shuffleLoadout = Boolean(current.shuffleLoadout);
  guest.ownedItems = musicState.ownedItems;
  guest.equipped = musicState.equipped;
  guest.upgrades = { ...current.upgrades };
  guest.ownedTracks = musicState.ownedTracks;
  guest.selectedTrack = musicState.selectedTrack;
  guest.shuffleTracks = musicState.shuffleTracks;
  guest.musicShuffle = musicState.shuffleTracks;
  guest.showLyricsTicker = musicState.showLyricsTicker;
  guest.reviveTokens = current.reviveTokens;
  guest.pendingChests = current.pendingChests;
  guest.pendingFreeShield = current.pendingFreeShield;
  guest.runsCompleted = current.runsCompleted;
  guest.unlockedAchievements = current.unlockedAchievements;
  return guest;
}

export function subscribeAuthState(onProfile: (profile: PlayerProfile) => void): () => void {
  const local = loadLocalProfile();
  onProfile(local);

  if (!isFirebaseConfigured) {
    return () => undefined;
  }

  // Resolve any pending redirect sign-in result at boot
  try {
    const hadRedirect = sessionStorage.getItem(REDIRECT_PENDING_KEY) === '1';
    if (hadRedirect) {
      sessionStorage.removeItem(REDIRECT_PENDING_KEY);
    }
    void getRedirectResult(auth)
      .then((res) => {
        if (res?.user) {
          void mergeSignedInUser(res.user).then(onProfile);
        }
      })
      .catch(() => undefined);
  } catch {
    // ignore storage errors
  }

  return onAuthStateChanged(auth, (user) => {
    if (!user) {
      const current = loadLocalProfile();
      if (!current.isGuest) {
        const guest = buildGuestFromCurrent(current);
        saveLocalProfile(guest);
        onProfile(guest);
      }
      return;
    }

    void mergeSignedInUser(user).then(onProfile);
  });
}

export type SignInResult =
  | { ok: true; profile?: PlayerProfile; redirected?: boolean }
  | { ok: false; reason: 'cancelled' | 'error'; message: string };

export async function signInWithGoogle(): Promise<SignInResult> {
  const isIosStandalone =
    typeof window !== 'undefined' &&
    Boolean((window.navigator as { standalone?: boolean }).standalone);

  try {
    // Must be called synchronously from user gesture for iOS Safari / PWA popup support
    const cred = await signInWithPopup(auth, googleProvider);
    const profile = await mergeSignedInUser(cred.user);
    return { ok: true, profile };
  } catch (err: unknown) {
    const code =
      err && typeof err === 'object' && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';

    if (
      (code === 'auth/popup-blocked' || code === 'auth/popup-closed-by-user') &&
      isIosStandalone
    ) {
      return {
        ok: false,
        reason: 'error',
        message: `החלון הקופץ נחסם באפליקציית הבית באייפון. כבו זמנית את "חסימת חלונות קופצים" בהגדרות האייפון ← Safari ונסו שוב (${code}).`,
      };
    }

    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      try {
        try {
          sessionStorage.setItem(REDIRECT_PENDING_KEY, '1');
        } catch {
          // ignore
        }
        await signInWithRedirect(auth, googleProvider);
        return { ok: true, redirected: true };
      } catch {
        return {
          ok: false,
          reason: 'error',
          message: `הפנייה להתחברות Google נכשלה (${code || 'redirect-failed'}).`,
        };
      }
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return { ok: false, reason: 'cancelled', message: 'ההתחברות בוטלה.' };
    }
    if (code === 'auth/unauthorized-domain') {
      return {
        ok: false,
        reason: 'error',
        message: `הדומיין הזה עדיין לא מאושר ב-Firebase Authentication (${code}).`,
      };
    }
    const codeTag = code ? ` (${code})` : '';
    return { ok: false, reason: 'error', message: `שגיאה בהתחברות עם Google. נסו שוב.${codeTag}` };
  }
}

export async function signOutUser(current: PlayerProfile): Promise<PlayerProfile> {
  await signOut(auth).catch(() => undefined);
  const guest = buildGuestFromCurrent(current);
  saveLocalProfile(guest);
  return guest;
}

export async function updateUsername(
  profile: PlayerProfile,
  rawHandle: string
): Promise<{ ok: true; profile: PlayerProfile } | { ok: false; error: string }> {
  const check = validateUsername(rawHandle);
  if (!check.valid) {
    return { ok: false, error: check.error ?? 'שם משתמש לא תקין' };
  }

  const { username, usernameLower } = check;

  if (!profile.isGuest && isFirebaseConfigured) {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      return { ok: false, error: 'פג תוקף ההתחברות. התחברו מחדש עם Google.' };
    }
    const uid = currentUser.uid;
    const prevLower = profile.usernameLower ? profile.usernameLower.trim().toLowerCase() : '';

    try {
      await runTransaction(db, async (tx) => {
        // 1. ALL READS FIRST (Firestore requires every tx.get before any tx.set / tx.delete)
        const newRef = doc(db, 'usernames', usernameLower);
        const userRef = doc(db, 'users', uid);
        const oldRef = prevLower && prevLower !== usernameLower ? doc(db, 'usernames', prevLower) : null;

        const newSnap = await tx.get(newRef);
        const oldSnap = oldRef ? await tx.get(oldRef) : null;
        const userSnap = await tx.get(userRef);

        if (newSnap.exists() && newSnap.data()?.uid !== uid) {
          throw new Error('TAKEN');
        }

        // 2. ALL WRITES AFTER READS
        // Only execute `create` when the handle doc doesn't exist yet (never `update` usernames/{uname})
        if (!newSnap.exists()) {
          tx.set(newRef, { uid, username });
        }

        if (oldRef && oldSnap && oldSnap.exists() && oldSnap.data()?.uid === uid) {
          tx.delete(oldRef);
        }

        const now = Date.now();
        if (userSnap.exists()) {
          tx.set(
            userRef,
            {
              uid,
              username,
              usernameLower,
              updatedAt: now,
            },
            { merge: true }
          );
        } else {
          tx.set(
            userRef,
            {
              uid,
              username,
              usernameLower,
              displayName: profile.displayName,
              photoURL: profile.photoURL,
              friendCode: profile.friendCode,
              highScore: profile.highScore,
              bestDistance: profile.bestDistance,
              coinsBalance: profile.coinsBalance,
              ownedItems: profile.ownedItems,
              equippedItems: profile.equipped,
              upgrades: profile.upgrades,
              dailyMissions: profile.dailyMissions,
              ownedTracks: profile.ownedTracks,
              selectedTrack: profile.selectedTrack,
              shuffleTracks: Boolean(profile.shuffleTracks),
              musicShuffle: Boolean(profile.shuffleTracks),
              showLyricsTicker: profile.showLyricsTicker !== false,
              friends: profile.friends,
              updatedAt: now,
            },
            { merge: true }
          );
        }
      });
    } catch (err: unknown) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      const message = err instanceof Error ? err.message : String(err);

      console.error('[LiroyGame][updateUsername] Firestore error:', {
        code: code || 'unknown',
        message,
        uid,
        usernameLower,
        err,
      });

      if (message === 'TAKEN' || code === 'already-exists') {
        return { ok: false, error: 'שם המשתמש כבר תפוס. בחרו שם אחר!' };
      }
      if (code === 'permission-denied') {
        return { ok: false, error: 'אין הרשאה לעדכן בשרת. בדקו את כללי Firestore.' };
      }
      if (code === 'unauthenticated') {
        return { ok: false, error: 'פג תוקף ההתחברות. התחברו מחדש עם Google.' };
      }
      if (code === 'unavailable' || code === 'deadline-exceeded') {
        return { ok: false, error: 'אין חיבור יציב לשרת כרגע. נסו שוב בעוד רגע.' };
      }
      const devHint = import.meta.env.DEV && code ? ` (${code})` : '';
      return { ok: false, error: `לא ניתן לעדכן כרגע מול השרת. נסו שוב.${devHint}` };
    }
  }

  const updated: PlayerProfile = {
    ...profile,
    username,
    usernameLower,
    needsUsernameSetup: false,
    lastUpdated: Date.now(),
  };
  saveLocalProfile(updated);
  return { ok: true, profile: updated };
}

export function recordRunToProfile(profile: PlayerProfile, stats: RunStats): PlayerProfile {
  const nextRuns = (profile.runsCompleted ?? 0) + 1;
  const earnedChest = nextRuns % 3 === 0 ? 1 : 0;
  const weekKey = getIsoWeekKey();
  const prevWeeklyBest = profile.weeklyKey === weekKey ? profile.weeklyBestScore ?? 0 : 0;
  const nextWeeklyBest = Math.max(prevWeeklyBest, stats.score);

  const prevXp = profile.xp ?? 0;
  const totalItemsRun =
    (stats.counts?.hummus ?? 0) +
    (stats.counts?.banana ?? 0) +
    (stats.counts?.eggplant ?? 0) +
    (stats.counts?.beans ?? 0) +
    (stats.counts?.fish ?? 0);
  const runXp =
    computeRunXp(stats.distance, stats.score, totalItemsRun) +
    (stats.duelWon ? 60 : 0) +
    (stats.mode === 'daily_challenge' ? 40 : 0);
  const nextXp = prevXp + runXp;
  const prevRank = getRankInfo(prevXp);
  const nextRank = getRankInfo(nextXp);
  const rankUpBonusCoins =
    nextRank.tier > prevRank.tier ? 50 * (nextRank.tier - prevRank.tier) : 0;

  const prevCareer = sanitizeCareerStats(profile.stats ?? EMPTY_CAREER_STATS);
  const nextDeaths = { ...prevCareer.deathsByObstacle };
  if (stats.killedBy) {
    nextDeaths[stats.killedBy] = (nextDeaths[stats.killedBy] ?? 0) + 1;
  }
  const nextCareer: CareerStats = {
    totalRuns: prevCareer.totalRuns + 1,
    totalDistance: prevCareer.totalDistance + Math.max(0, stats.distance),
    totalScore: prevCareer.totalScore + Math.max(0, stats.score),
    totalCoinsEarned: prevCareer.totalCoinsEarned + Math.max(0, stats.coinsEarned),
    totalHummus: prevCareer.totalHummus + (stats.counts?.hummus ?? 0),
    totalBananas: prevCareer.totalBananas + (stats.counts?.banana ?? 0),
    totalEggplants: prevCareer.totalEggplants + (stats.counts?.eggplant ?? 0),
    totalBeans: prevCareer.totalBeans + (stats.counts?.beans ?? 0),
    totalFish: prevCareer.totalFish + (stats.counts?.fish ?? 0),
    totalNearMisses: prevCareer.totalNearMisses + (stats.nearMisses ?? 0),
    totalFever: prevCareer.totalFever + (stats.feverCount ?? 0),
    seagullsSurvived: prevCareer.seagullsSurvived + (stats.seagullsSurvived ?? 0),
    duelsPlayed: prevCareer.duelsPlayed + (stats.duelWon !== undefined ? 1 : 0),
    duelsWon: prevCareer.duelsWon + (stats.duelWon ? 1 : 0),
    dailyChallengesCompleted:
      prevCareer.dailyChallengesCompleted +
      (stats.mode === 'daily_challenge' && stats.distance >= 300 ? 1 : 0),
    weeklyChallengesCompleted: prevCareer.weeklyChallengesCompleted,
    totalRevives: prevCareer.totalRevives + (stats.revivedUsed ? 1 : 0),
    deathsByObstacle: nextDeaths,
  };

  let dailyDate = profile.dailyChallengeDate;
  let dailyScore = profile.dailyChallengeScore;
  let dailyDist = profile.dailyChallengeDistance;
  let dailyRewardDate = profile.dailyChallengeRewardDate;
  let dailyBonusCoins = 0;
  let dailyBonusXp = 0;
  if (stats.mode === 'daily_challenge') {
    const today = getTodayDateKey();
    const prevDailyScore = profile.dailyChallengeDate === today ? profile.dailyChallengeScore ?? 0 : 0;
    const prevDailyDist = profile.dailyChallengeDate === today ? profile.dailyChallengeDistance ?? 0 : 0;
    dailyDate = today;
    dailyScore = Math.max(prevDailyScore, stats.score);
    dailyDist = Math.max(prevDailyDist, stats.distance);
    if (dailyRewardDate !== today && stats.distance >= 300) {
      dailyRewardDate = today;
      dailyBonusCoins = stats.distance >= 1000 ? 100 : stats.distance >= 600 ? 75 : 50;
      dailyBonusXp = 100;
    }
  }

  const baseUpdated: PlayerProfile = {
    ...profile,
    highScore: Math.max(profile.highScore, stats.score),
    bestDistance: Math.max(profile.bestDistance, stats.distance),
    coinsBalance: Math.max(
      0,
      profile.coinsBalance + Math.max(0, stats.coinsEarned) + rankUpBonusCoins + dailyBonusCoins
    ),
    fishBalance: Math.max(
      0,
      (profile.fishBalance ?? 0) + Math.max(0, stats.fishEarned ?? stats.counts.fish)
    ),
    xp: nextXp + dailyBonusXp,
    dailyMissions: applyRunToMissions(profile.dailyMissions, stats),
    weeklyMissions: applyRunToWeeklyMissions(profile.weeklyMissions, stats),
    weeklyBestScore: nextWeeklyBest,
    weeklyKey: weekKey,
    dailyChallengeDate: dailyDate,
    dailyChallengeScore: dailyScore,
    dailyChallengeDistance: dailyDist,
    dailyChallengeRewardDate: dailyRewardDate,
    stats: nextCareer,
    runsCompleted: nextRuns,
    pendingChests: (profile.pendingChests ?? 0) + earnedChest,
    lastUpdated: Date.now(),
  };
  const { profile: updated } = evaluateAchievements(baseUpdated, stats);
  saveLocalProfile(updated);
  void syncProfileToFirestore(updated);
  return updated;
}

export function purchaseShopItem(
  profile: PlayerProfile,
  itemId: string
): { ok: true; profile: PlayerProfile } | { ok: false; error: string } {
  const item = getShopItem(itemId);
  if (!item) return { ok: false, error: 'פריט לא נמצא' };
  const slot: CosmeticSlot = item.slot ?? (item.category as CosmeticSlot);

  if (item.isDefaultFree || profile.ownedItems.includes(item.id)) {
    const ownedItems = profile.ownedItems.includes(item.id)
      ? profile.ownedItems
      : [...profile.ownedItems, item.id];
    const isMusic = slot === 'music';
    const nextTracks = isMusic
      ? (Array.from(new Set([...profile.ownedTracks, item.id as MusicTrackId])) as MusicTrackId[])
      : profile.ownedTracks;
    const updated: PlayerProfile = {
      ...profile,
      ownedItems,
      ownedTracks: nextTracks,
      selectedTrack: isMusic ? (item.id as MusicTrackId) : profile.selectedTrack,
      equipped: {
        ...profile.equipped,
        [slot]: item.id,
      },
      lastUpdated: Date.now(),
    };
    saveLocalProfile(updated);
    void syncProfileToFirestore(updated);
    return { ok: true, profile: updated };
  }
  if (item.isFishExclusive) {
    return { ok: false, error: 'פריט זה בלעדי לשוק הדגים וניתן לרכישה בדגים בלבד' };
  }
  if (profile.coinsBalance < item.price) {
    return { ok: false, error: 'אין מספיק מטבעות — רוצו לאסוף עוד!' };
  }

  const isMusic = slot === 'music';
  const nextTracks = isMusic
    ? (Array.from(new Set([...profile.ownedTracks, item.id as MusicTrackId])) as MusicTrackId[])
    : profile.ownedTracks;

  const baseUpdated: PlayerProfile = {
    ...profile,
    coinsBalance: profile.coinsBalance - item.price,
    ownedItems: [...profile.ownedItems, item.id],
    ownedTracks: nextTracks,
    selectedTrack: isMusic ? (item.id as MusicTrackId) : profile.selectedTrack,
    equipped: {
      ...profile.equipped,
      [slot]: item.id,
    },
    lastUpdated: Date.now(),
  };
  const { profile: updated } = evaluateAchievements(baseUpdated);
  saveLocalProfile(updated);
  void syncProfileToFirestore(updated);
  return { ok: true, profile: updated };
}

export function toggleEquipItem(profile: PlayerProfile, itemId: string): PlayerProfile {
  const item = getShopItem(itemId);
  if (!item) return profile;
  const isOwned = item.isDefaultFree || profile.ownedItems.includes(item.id);
  if (!isOwned) return profile;

  const slot: CosmeticSlot = item.slot ?? (item.category as CosmeticSlot);
  const nextEquipped: EquippedGear = { ...profile.equipped };
  let nextSelectedTrack = profile.selectedTrack;
  let nextOwnedTracks = profile.ownedTracks;

  if (slot === 'music') {
    const trackId = item.id as MusicTrackId;
    nextEquipped.music = trackId;
    nextSelectedTrack = trackId;
    nextOwnedTracks = Array.from(new Set([...profile.ownedTracks, trackId])) as MusicTrackId[];
  } else if (slot === 'skin') {
    nextEquipped.skin =
      nextEquipped.skin === item.id && item.id !== DEFAULT_SKIN_ID ? DEFAULT_SKIN_ID : item.id;
  } else if (nextEquipped[slot] === item.id) {
    delete nextEquipped[slot];
  } else {
    nextEquipped[slot] = item.id;
  }

  const updated: PlayerProfile = {
    ...profile,
    ownedItems: profile.ownedItems.includes(item.id)
      ? profile.ownedItems
      : [...profile.ownedItems, item.id],
    ownedTracks: nextOwnedTracks,
    selectedTrack: nextSelectedTrack,
    equipped: nextEquipped,
    lastUpdated: Date.now(),
  };
  saveLocalProfile(updated);
  void syncProfileToFirestore(updated);
  return updated;
}

export function purchaseUpgrade(
  profile: PlayerProfile,
  upgradeId: UpgradeId
): { ok: true; profile: PlayerProfile } | { ok: false; error: string } {
  const def = getUpgradeDef(upgradeId);
  if (!def) return { ok: false, error: 'שדרוג לא נמצא' };

  const currentLevel = profile.upgrades[upgradeId] ?? 0;
  if (currentLevel >= def.maxLevel) {
    return { ok: false, error: 'השדרוג כבר ברמה המקסימלית!' };
  }

  const price = getUpgradeNextPrice(upgradeId, currentLevel);
  if (price === null) {
    return { ok: false, error: 'השדרוג כבר ברמה המקסימלית!' };
  }
  if (profile.coinsBalance < price) {
    return { ok: false, error: 'אין מספיק מטבעות — רוצו לאסוף עוד!' };
  }

  const updated: PlayerProfile = {
    ...profile,
    coinsBalance: profile.coinsBalance - price,
    upgrades: {
      ...profile.upgrades,
      [upgradeId]: currentLevel + 1,
    },
    lastUpdated: Date.now(),
  };
  saveLocalProfile(updated);
  void syncProfileToFirestore(updated);
  return { ok: true, profile: updated };
}

export function claimDailyMission(
  profile: PlayerProfile,
  missionId: string
): { profile: PlayerProfile; reward: number } {
  const result = claimMissionInProfile(profile, missionId);
  if (result.reward > 0) {
    saveLocalProfile(result.profile);
    void syncProfileToFirestore(result.profile);
  }
  return result;
}

export function claimWeeklyMission(
  profile: PlayerProfile,
  missionId: string
): { profile: PlayerProfile; reward: number; xpReward: number } {
  const result = claimWeeklyMissionInProfile(profile, missionId);
  if (result.reward > 0 || result.xpGain > 0) {
    saveLocalProfile(result.profile);
    void syncProfileToFirestore(result.profile);
  }
  return { profile: result.profile, reward: result.reward, xpReward: result.xpGain };
}

export function claimAchievement(
  profile: PlayerProfile,
  achievementId: string
): { profile: PlayerProfile; coins: number; xp: number; tierLabel?: string; title?: string } {
  const result = claimAchievementTier(profile, achievementId as AchievementId);
  if (!result) {
    return { profile, coins: 0, xp: 0 };
  }
  saveLocalProfile(result.profile);
  void syncProfileToFirestore(result.profile);
  return result;
}

export function equipProfileTitle(profile: PlayerProfile, title?: string): PlayerProfile {
  const updated: PlayerProfile = {
    ...profile,
    equippedTitle: title || undefined,
    lastUpdated: Date.now(),
  };
  saveLocalProfile(updated);
  void syncProfileToFirestore(updated);
  return updated;
}

export function purchaseWorld(
  profile: PlayerProfile,
  worldId: WorldId
): { ok: true; profile: PlayerProfile } | { ok: false; error: string } {
  const def = getWorldDef(worldId);
  const owned = sanitizeOwnedWorlds(profile.ownedWorlds);
  if (owned.includes(def.id)) {
    return { ok: true, profile: equipWorld(profile, def.id) };
  }
  if (profile.coinsBalance < def.price) {
    return {
      ok: false,
      error: `חסרים ${(def.price - profile.coinsBalance).toLocaleString('he-IL')} מטבעות`,
    };
  }
  const updated: PlayerProfile = {
    ...profile,
    coinsBalance: profile.coinsBalance - def.price,
    ownedWorlds: [...owned, def.id],
    equippedWorld: def.id,
    lastUpdated: Date.now(),
  };
  saveLocalProfile(updated);
  void syncProfileToFirestore(updated);
  return { ok: true, profile: updated };
}

export function equipWorld(profile: PlayerProfile, worldId: WorldId): PlayerProfile {
  const owned = sanitizeOwnedWorlds(profile.ownedWorlds);
  const target = owned.includes(worldId) ? worldId : DEFAULT_WORLD_ID;
  const updated: PlayerProfile = {
    ...profile,
    ownedWorlds: owned,
    equippedWorld: target,
    lastUpdated: Date.now(),
  };
  saveLocalProfile(updated);
  void syncProfileToFirestore(updated);
  return updated;
}

export function toggleGhostRival(profile: PlayerProfile): PlayerProfile {
  const updated: PlayerProfile = {
    ...profile,
    showGhost: profile.showGhost === false,
    lastUpdated: Date.now(),
  };
  saveLocalProfile(updated);
  void syncProfileToFirestore(updated);
  return updated;
}

export function toggleMusicShuffle(profile: PlayerProfile): PlayerProfile {
  const next = !profile.shuffleTracks;
  const updated: PlayerProfile = {
    ...profile,
    shuffleTracks: next,
    musicShuffle: next,
    lastUpdated: Date.now(),
  };
  saveLocalProfile(updated);
  void syncProfileToFirestore(updated);
  return updated;
}

export function toggleLyricsTicker(profile: PlayerProfile): PlayerProfile {
  const updated: PlayerProfile = {
    ...profile,
    showLyricsTicker: !profile.showLyricsTicker,
    lastUpdated: Date.now(),
  };
  saveLocalProfile(updated);
  void syncProfileToFirestore(updated);
  return updated;
}

export function claimDailyStreakReward(profile: PlayerProfile) {
  const result = applyDailyRewardClaim(profile);
  if (result.claimed) {
    saveLocalProfile(result.profile);
    void syncProfileToFirestore(result.profile);
  }
  return result;
}

export function consumePendingFreeShield(profile: PlayerProfile): PlayerProfile {
  if (!profile.pendingFreeShield) return profile;
  const updated: PlayerProfile = {
    ...profile,
    pendingFreeShield: false,
    lastUpdated: Date.now(),
  };
  saveLocalProfile(updated);
  void syncProfileToFirestore(updated);
  return updated;
}

export function spendReviveCoins(profile: PlayerProfile, cost: number): PlayerProfile {
  const updated: PlayerProfile = {
    ...profile,
    coinsBalance: Math.max(0, profile.coinsBalance - cost),
    lastUpdated: Date.now(),
  };
  saveLocalProfile(updated);
  void syncProfileToFirestore(updated);
  return updated;
}

export function useReviveToken(profile: PlayerProfile): PlayerProfile {
  const current = profile.reviveTokens ?? 0;
  if (current <= 0) return profile;
  const updated: PlayerProfile = {
    ...profile,
    reviveTokens: current - 1,
    lastUpdated: Date.now(),
  };
  saveLocalProfile(updated);
  void syncProfileToFirestore(updated);
  return updated;
}

export function spendReviveFish(
  profile: PlayerProfile,
  cost = 5
): { ok: true; profile: PlayerProfile } | { ok: false; error: string } {
  const current = Math.max(0, profile.fishBalance ?? 0);
  if (current < cost) {
    return { ok: false, error: `אין מספיק דגים (נדרשים ${cost} דגים)` };
  }
  const updated: PlayerProfile = {
    ...profile,
    fishBalance: current - cost,
    lastUpdated: Date.now(),
  };
  saveLocalProfile(updated);
  void syncProfileToFirestore(updated);
  return { ok: true, profile: updated };
}

export function buyConsumableWithFish(
  profile: PlayerProfile,
  id: ConsumableId
): { ok: true; profile: PlayerProfile } | { ok: false; error: string } {
  const def = FISH_MARKET_CONSUMABLES.find((c) => c.id === id);
  if (!def) return { ok: false, error: 'בוסט לא נמצא' };
  const fish = Math.max(0, profile.fishBalance ?? 0);
  const currentQty = Math.max(0, profile.consumables?.[id] ?? 0);
  if (currentQty >= MAX_CONSUMABLE_QTY) {
    return { ok: false, error: `הגעת למקסימום במלאי (${MAX_CONSUMABLE_QTY})` };
  }
  if (fish < def.priceFish) {
    return { ok: false, error: `חסרים דגים! נדרשים ${def.priceFish} דגים` };
  }
  const nextConsumables: ConsumableInventory = {
    ...sanitizeConsumables(profile.consumables),
    [id]: Math.min(MAX_CONSUMABLE_QTY, currentQty + 1),
  };
  const updated: PlayerProfile = {
    ...profile,
    fishBalance: fish - def.priceFish,
    consumables: nextConsumables,
    lastUpdated: Date.now(),
  };
  saveLocalProfile(updated);
  void syncProfileToFirestore(updated);
  return { ok: true, profile: updated };
}

export function buyReviveTokenWithFish(
  profile: PlayerProfile
): { ok: true; profile: PlayerProfile } | { ok: false; error: string } {
  const fish = Math.max(0, profile.fishBalance ?? 0);
  const currentTokens = Math.max(0, profile.reviveTokens ?? 0);
  if (currentTokens >= MAX_CONSUMABLE_QTY) {
    return { ok: false, error: `הגעת למקסימום טוקנים במלאי (${MAX_CONSUMABLE_QTY})` };
  }
  if (fish < FISH_REVIVE_TOKEN_PRICE) {
    return { ok: false, error: `חסרים דגים! נדרשים ${FISH_REVIVE_TOKEN_PRICE} דגים` };
  }
  const updated: PlayerProfile = {
    ...profile,
    fishBalance: fish - FISH_REVIVE_TOKEN_PRICE,
    reviveTokens: Math.min(MAX_CONSUMABLE_QTY, currentTokens + 1),
    lastUpdated: Date.now(),
  };
  saveLocalProfile(updated);
  void syncProfileToFirestore(updated);
  return { ok: true, profile: updated };
}

export function toggleArmedConsumable(profile: PlayerProfile, id: ConsumableId): PlayerProfile {
  const ownedQty = Math.max(0, profile.consumables?.[id] ?? 0);
  const prevArmed = sanitizeArmedConsumables(profile.armedConsumables, profile.consumables);
  const nextArmed: ArmedConsumables = {
    ...prevArmed,
    [id]: ownedQty > 0 ? !prevArmed[id] : false,
  };
  const updated: PlayerProfile = {
    ...profile,
    armedConsumables: nextArmed,
    lastUpdated: Date.now(),
  };
  saveLocalProfile(updated);
  void syncProfileToFirestore(updated);
  return updated;
}

export function consumeArmedConsumablesForRun(
  profile: PlayerProfile,
  mode: 'normal' | 'daily_challenge' | 'duel'
): { profile: PlayerProfile; active: ArmedConsumables } {
  if (mode === 'daily_challenge') {
    return {
      profile,
      active: {
        boost_start_shield: false,
        boost_x2_start: false,
        boost_headstart_250: false,
      },
    };
  }
  const inv = sanitizeConsumables(profile.consumables);
  const armed = sanitizeArmedConsumables(profile.armedConsumables, inv);
  const active: ArmedConsumables = {
    boost_start_shield: armed.boost_start_shield && inv.boost_start_shield > 0,
    boost_x2_start: armed.boost_x2_start && inv.boost_x2_start > 0,
    boost_headstart_250: armed.boost_headstart_250 && inv.boost_headstart_250 > 0,
  };
  if (!active.boost_start_shield && !active.boost_x2_start && !active.boost_headstart_250) {
    return { profile, active };
  }
  const nextInv: ConsumableInventory = {
    boost_start_shield: active.boost_start_shield ? Math.max(0, inv.boost_start_shield - 1) : inv.boost_start_shield,
    boost_x2_start: active.boost_x2_start ? Math.max(0, inv.boost_x2_start - 1) : inv.boost_x2_start,
    boost_headstart_250: active.boost_headstart_250 ? Math.max(0, inv.boost_headstart_250 - 1) : inv.boost_headstart_250,
  };
  const nextArmed: ArmedConsumables = {
    boost_start_shield: nextInv.boost_start_shield > 0 ? armed.boost_start_shield : false,
    boost_x2_start: nextInv.boost_x2_start > 0 ? armed.boost_x2_start : false,
    boost_headstart_250: nextInv.boost_headstart_250 > 0 ? armed.boost_headstart_250 : false,
  };
  const updated: PlayerProfile = {
    ...profile,
    consumables: nextInv,
    armedConsumables: nextArmed,
    lastUpdated: Date.now(),
  };
  saveLocalProfile(updated);
  void syncProfileToFirestore(updated);
  return { profile: updated, active };
}

export function buyFishExclusive(
  profile: PlayerProfile,
  id: FishExclusiveId
): { ok: true; profile: PlayerProfile } | { ok: false; error: string } {
  const def = FISH_EXCLUSIVES.find((e) => e.id === id);
  if (!def) return { ok: false, error: 'פריט בלעדי לא נמצא' };
  const ownedExclusives = new Set<FishExclusiveId>(sanitizeFishExclusives(profile.ownedFishExclusives));
  if (ownedExclusives.has(id)) {
    return { ok: false, error: 'כבר בבעלותך!' };
  }
  const fish = Math.max(0, profile.fishBalance ?? 0);
  if (fish < def.priceFish) {
    return { ok: false, error: `חסרים דגים! נדרשים ${def.priceFish} דגים` };
  }
  ownedExclusives.add(id);

  let nextOwnedItems = [...profile.ownedItems];
  let nextEquipped = { ...profile.equipped };
  let nextEquippedTitle = profile.equippedTitle;

  if (id === 'title_fishing_legend') {
    nextEquippedTitle = FISH_TITLE_LEGEND_LABEL;
  } else if (id === 'fx_golden_fish_shower') {
    if (!nextOwnedItems.includes('fx_golden_fish_shower')) nextOwnedItems.push('fx_golden_fish_shower');
    nextEquipped = { ...nextEquipped, effect: 'fx_golden_fish_shower' };
  } else if (id === 'trail_golden_fish_bubbles') {
    if (!nextOwnedItems.includes('trail_golden_fish_bubbles')) nextOwnedItems.push('trail_golden_fish_bubbles');
    nextEquipped = { ...nextEquipped, trail: 'trail_golden_fish_bubbles' };
  }

  const updated: PlayerProfile = {
    ...profile,
    fishBalance: fish - def.priceFish,
    ownedFishExclusives: Array.from(ownedExclusives),
    ownedItems: nextOwnedItems,
    equipped: nextEquipped,
    equippedTitle: nextEquippedTitle,
    lastUpdated: Date.now(),
  };
  saveLocalProfile(updated);
  void syncProfileToFirestore(updated);
  return { ok: true, profile: updated };
}

export interface PierLootChestReward {
  kind: 'coins' | 'xp' | 'consumables' | 'jackpot';
  coins?: number;
  xp?: number;
  rankUpLabel?: string;
  consumables?: ConsumableId[];
  reviveTokens?: number;
  title: string;
  subtitle: string;
}

export function openPierLootChest(
  profile: PlayerProfile
): { ok: true; profile: PlayerProfile; reward: PierLootChestReward } | { ok: false; error: string } {
  const fish = Math.max(0, profile.fishBalance ?? 0);
  if (fish < PIER_CHEST_FISH_COST) {
    return { ok: false, error: `חסרים דגים! נדרשים ${PIER_CHEST_FISH_COST} דגים` };
  }
  const roll = Math.random();
  let nextCoins = profile.coinsBalance;
  let nextXp = profile.xp ?? 0;
  const prevRank = getRankInfo(nextXp);
  const nextConsumables = sanitizeConsumables(profile.consumables);
  let nextTokens = Math.max(0, profile.reviveTokens ?? 0);
  let reward: PierLootChestReward;

  if (roll < 0.35) {
    const coins = 140 + Math.floor(Math.random() * 121); // 140..260
    nextCoins += coins;
    reward = {
      kind: 'coins',
      coins,
      title: `שק מטבעות מהמזח! +${coins}`,
      subtitle: `${coins} מטבעות נוספו לארנק שלך`,
    };
  } else if (roll < 0.60) {
    const xp = 180 + Math.floor(Math.random() * 141); // 180..320
    nextXp += xp;
    const nextRank = getRankInfo(nextXp);
    const rankUpLabel = nextRank.tier > prevRank.tier ? `דרגה ${nextRank.tier} · ${nextRank.title}` : undefined;
    reward = {
      kind: 'xp',
      xp,
      rankUpLabel,
      title: `תגבור ניסיון! +${xp} XP`,
      subtitle: rankUpLabel ? `עלית לדרגה: ${rankUpLabel}!` : 'מד הדרגה שלך זינק קדימה',
    };
  } else if (roll < 0.85) {
    const pool: ConsumableId[] = ['boost_start_shield', 'boost_x2_start', 'boost_headstart_250'];
    const picked: ConsumableId[] = [
      pool[Math.floor(Math.random() * pool.length)],
      pool[Math.floor(Math.random() * pool.length)],
    ];
    for (const id of picked) {
      nextConsumables[id] = Math.min(MAX_CONSUMABLE_QTY, (nextConsumables[id] ?? 0) + 1);
    }
    const labels = picked.map((id) => FISH_MARKET_CONSUMABLES.find((c) => c.id === id)?.shortName ?? id);
    reward = {
      kind: 'consumables',
      consumables: picked,
      title: 'חבילת בוסטים לריצה!',
      subtitle: `קיבלת: ${labels.join(' + ')}`,
    };
  } else {
    nextTokens = Math.min(MAX_CONSUMABLE_QTY, nextTokens + 1);
    nextCoins += 150;
    reward = {
      kind: 'jackpot',
      coins: 150,
      reviveTokens: 1,
      title: 'ג׳קפוט המזח!',
      subtitle: 'טוקן הצלה 1 + 150 מטבעות נוצצים!',
    };
  }

  const updated: PlayerProfile = {
    ...profile,
    fishBalance: fish - PIER_CHEST_FISH_COST,
    coinsBalance: nextCoins,
    xp: nextXp,
    consumables: nextConsumables,
    reviveTokens: nextTokens,
    lastUpdated: Date.now(),
  };
  saveLocalProfile(updated);
  void syncProfileToFirestore(updated);
  return { ok: true, profile: updated, reward };
}

export function buyHoverboardCharge(
  profile: PlayerProfile,
  currency: 'coins' | 'fish'
): { ok: true; profile: PlayerProfile } | { ok: false; error: string } {
  const current = Math.max(0, profile.hoverboards ?? 0);
  if (current >= MAX_HOVERBOARDS) {
    return { ok: false, error: `הגעת למקסימום גלשנים במלאי (${MAX_HOVERBOARDS})` };
  }
  if (currency === 'fish') {
    const fish = Math.max(0, profile.fishBalance ?? 0);
    if (fish < HOVERBOARD_CHARGE_FISH) {
      return { ok: false, error: `חסרים דגים! נדרשים ${HOVERBOARD_CHARGE_FISH} דגים` };
    }
    const updated: PlayerProfile = {
      ...profile,
      fishBalance: fish - HOVERBOARD_CHARGE_FISH,
      hoverboards: Math.min(MAX_HOVERBOARDS, current + 1),
      lastUpdated: Date.now(),
    };
    saveLocalProfile(updated);
    void syncProfileToFirestore(updated);
    return { ok: true, profile: updated };
  }
  if (profile.coinsBalance < HOVERBOARD_CHARGE_COINS) {
    return { ok: false, error: `חסרים מטבעות! נדרשים ${HOVERBOARD_CHARGE_COINS} מטבעות` };
  }
  const updated: PlayerProfile = {
    ...profile,
    coinsBalance: profile.coinsBalance - HOVERBOARD_CHARGE_COINS,
    hoverboards: Math.min(MAX_HOVERBOARDS, current + 1),
    lastUpdated: Date.now(),
  };
  saveLocalProfile(updated);
  void syncProfileToFirestore(updated);
  return { ok: true, profile: updated };
}

export function consumeHoverboardCharge(profile: PlayerProfile): PlayerProfile {
  const current = Math.max(0, profile.hoverboards ?? 0);
  if (current <= 0) return profile;
  const updated: PlayerProfile = {
    ...profile,
    hoverboards: current - 1,
    lastUpdated: Date.now(),
  };
  saveLocalProfile(updated);
  void syncProfileToFirestore(updated);
  return updated;
}

export function buyHoverboardSkin(
  profile: PlayerProfile,
  id: HoverboardId
): { ok: true; profile: PlayerProfile } | { ok: false; error: string } {
  const def = HOVERBOARD_DEFS.find((b) => b.id === id);
  if (!def) return { ok: false, error: 'גלשן לא נמצא' };
  const owned = sanitizeOwnedHoverboards(profile.ownedHoverboards);
  if (def.isDefaultFree || owned.includes(id)) {
    const nextOwned = owned.includes(id) ? owned : [...owned, id];
    const updated: PlayerProfile = {
      ...profile,
      ownedHoverboards: nextOwned,
      equippedHoverboard: id,
      lastUpdated: Date.now(),
    };
    saveLocalProfile(updated);
    void syncProfileToFirestore(updated);
    return { ok: true, profile: updated };
  }
  if (def.priceFish && def.priceFish > 0) {
    const fish = Math.max(0, profile.fishBalance ?? 0);
    if (fish < def.priceFish) {
      return { ok: false, error: `חסרים דגים! נדרשים ${def.priceFish} דגים` };
    }
    const updated: PlayerProfile = {
      ...profile,
      fishBalance: fish - def.priceFish,
      ownedHoverboards: [...owned, id],
      equippedHoverboard: id,
      lastUpdated: Date.now(),
    };
    saveLocalProfile(updated);
    void syncProfileToFirestore(updated);
    return { ok: true, profile: updated };
  }
  const priceCoins = def.priceCoins ?? 0;
  if (profile.coinsBalance < priceCoins) {
    return { ok: false, error: `חסרים מטבעות! נדרשים ${priceCoins} מטבעות` };
  }
  const updated: PlayerProfile = {
    ...profile,
    coinsBalance: profile.coinsBalance - priceCoins,
    ownedHoverboards: [...owned, id],
    equippedHoverboard: id,
    lastUpdated: Date.now(),
  };
  saveLocalProfile(updated);
  void syncProfileToFirestore(updated);
  return { ok: true, profile: updated };
}

export function equipHoverboardSkin(profile: PlayerProfile, id: HoverboardId): PlayerProfile {
  const owned = sanitizeOwnedHoverboards(profile.ownedHoverboards);
  if (!owned.includes(id)) return profile;
  const updated: PlayerProfile = {
    ...profile,
    equippedHoverboard: id,
    lastUpdated: Date.now(),
  };
  saveLocalProfile(updated);
  void syncProfileToFirestore(updated);
  return updated;
}

export function collectWordHuntLetter(
  profile: PlayerProfile,
  slotIndex: number
): {
  profile: PlayerProfile;
  completedNow: boolean;
  reward?: { coins: number; fish: number; bonusToken: boolean; streakDays: number };
} {
  const wh = ensureTodayWordHunt(profile.wordHuntState);
  if (slotIndex < 0 || slotIndex >= wh.collectedSlots.length) {
    return { profile, completedNow: false };
  }
  const nextSlots = [...wh.collectedSlots];
  nextSlots[slotIndex] = true;
  const allCollected = nextSlots.every(Boolean);
  let completedNow = false;
  let nextStreak = wh.streakDays;
  let nextCompletedToday = wh.completedToday;
  let nextLastCompleted = wh.lastCompletedDate;
  let reward: { coins: number; fish: number; bonusToken: boolean; streakDays: number } | undefined;
  let nextCoins = profile.coinsBalance;
  let nextFish = Math.max(0, profile.fishBalance ?? 0);
  let nextTokens = Math.max(0, profile.reviveTokens ?? 0);

  if (allCollected && !wh.completedToday) {
    completedNow = true;
    nextCompletedToday = true;
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yKey = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;
    nextStreak = wh.lastCompletedDate === yKey ? wh.streakDays + 1 : 1;
    nextLastCompleted = wh.dateKey;
    const r = getWordHuntStreakReward(nextStreak);
    nextCoins += r.coins;
    nextFish += r.fish;
    if (r.bonusToken) nextTokens = Math.min(MAX_HOVERBOARDS, nextTokens + 1);
    reward = { ...r, streakDays: nextStreak };
  }

  const updated: PlayerProfile = {
    ...profile,
    coinsBalance: nextCoins,
    fishBalance: nextFish,
    reviveTokens: nextTokens,
    wordHuntState: {
      ...wh,
      collectedSlots: nextSlots,
      completedToday: nextCompletedToday,
      streakDays: nextStreak,
      lastCompletedDate: nextLastCompleted,
    },
    lastUpdated: Date.now(),
  };
  saveLocalProfile(updated);
  void syncProfileToFirestore(updated);
  return { profile: updated, completedNow, reward };
}

export function toggleShuffleLoadout(profile: PlayerProfile): PlayerProfile {
  const updated: PlayerProfile = {
    ...profile,
    shuffleLoadout: !profile.shuffleLoadout,
    lastUpdated: Date.now(),
  };
  saveLocalProfile(updated);
  void syncProfileToFirestore(updated);
  return updated;
}

export function pickShuffledLoadout(profile: PlayerProfile): PlayerProfile {
  if (!profile.shuffleLoadout) return profile;
  const pickOne = <T,>(arr: T[]): T | undefined =>
    arr.length > 0 ? arr[Math.floor(Math.random() * arr.length)] : undefined;

  const ownedSkins = profile.ownedItems.filter((id) => getShopItem(id)?.slot === 'skin');
  if (!ownedSkins.includes(DEFAULT_SKIN_ID)) ownedSkins.push(DEFAULT_SKIN_ID);
  const ownedTrails = profile.ownedItems.filter((id) => getShopItem(id)?.slot === 'trail');
  const ownedWorlds = sanitizeOwnedWorlds(profile.ownedWorlds);
  const ownedBoards = sanitizeOwnedHoverboards(profile.ownedHoverboards);

  const nextSkin = pickOne(ownedSkins) ?? profile.equipped.skin ?? DEFAULT_SKIN_ID;
  const nextTrail = ownedTrails.length > 0 ? pickOne(ownedTrails) : profile.equipped.trail;
  const nextWorld = pickOne(ownedWorlds) ?? profile.equippedWorld ?? DEFAULT_WORLD_ID;
  const nextBoard = pickOne(ownedBoards) ?? profile.equippedHoverboard ?? DEFAULT_HOVERBOARD_ID;

  const updated: PlayerProfile = {
    ...profile,
    equipped: {
      ...profile.equipped,
      skin: nextSkin,
      ...(nextTrail ? { trail: nextTrail } : {}),
    },
    equippedWorld: nextWorld,
    equippedHoverboard: nextBoard,
    lastUpdated: Date.now(),
  };
  saveLocalProfile(updated);
  return updated;
}

export function openMysteryChest(profile: PlayerProfile): {
  profile: PlayerProfile;
  reward: {
    kind: 'coins' | 'revive_token' | 'free_shield';
    amount?: number;
    title: string;
    subtitle: string;
    icon: string;
  };
} | null {
  const chests = profile.pendingChests ?? 0;
  if (chests <= 0) return null;

  const roll = Math.random();
  let reward: {
    kind: 'coins' | 'revive_token' | 'free_shield';
    amount?: number;
    title: string;
    subtitle: string;
    icon: string;
  };
  let nextCoins = profile.coinsBalance;
  let nextTokens = profile.reviveTokens ?? 0;
  let nextShield = Boolean(profile.pendingFreeShield);

  if (roll < 0.55) {
    const coins = 30 + Math.floor(Math.random() * 121); // 30-150
    nextCoins += coins;
    reward = {
      kind: 'coins',
      amount: coins,
      title: 'גשם מטבעות מהחומוס!',
      subtitle: `זכית ב-${coins} מטבעות ישר לארנק!`,
      icon: '🪙',
    };
  } else if (roll < 0.8) {
    nextTokens += 1;
    reward = {
      kind: 'revive_token',
      title: 'טוקן הזדמנות שנייה!',
      subtitle: 'השתמשו בו בהתרסקות במקום לשלם 50 מטבעות!',
      icon: '🎟️',
    };
  } else {
    nextShield = true;
    reward = {
      kind: 'free_shield',
      title: 'מגן ניגוב לפתיחה!',
      subtitle: 'תתחילו את הריצה הבאה עם מגן חומוס פעיל!',
      icon: '🥣',
    };
  }

  const updated: PlayerProfile = {
    ...profile,
    pendingChests: chests - 1,
    coinsBalance: nextCoins,
    reviveTokens: nextTokens,
    pendingFreeShield: nextShield,
    lastUpdated: Date.now(),
  };
  saveLocalProfile(updated);
  void syncProfileToFirestore(updated);
  return { profile: updated, reward };
}

export function grantDebugCoins(profile: PlayerProfile, amount: number): PlayerProfile {
  const updated: PlayerProfile = {
    ...profile,
    coinsBalance: Math.max(0, profile.coinsBalance + amount),
    lastUpdated: Date.now(),
  };
  saveLocalProfile(updated);
  void syncProfileToFirestore(updated);
  return updated;
}

export async function addFriendByQuery(
  profile: PlayerProfile,
  rawQuery: string
): Promise<{ ok: true; profile: PlayerProfile; message: string } | { ok: false; error: string }> {
  const trimmed = rawQuery.trim();
  if (!trimmed) {
    return { ok: false, error: 'הקלידו שם משתמש (@username) או קוד חבר' };
  }

  const upperCode = trimmed.toUpperCase();
  const isFriendCode = /^LR-[A-Z0-9]{4}$/.test(upperCode);
  const handleCheck = validateUsername(trimmed);
  const handleLower = handleCheck.usernameLower;

  if (!isFriendCode && !handleCheck.valid) {
    return {
      ok: false,
      error: 'הקלידו שם משתמש תקין (3–16 תווים באנגלית/מספרים) או קוד LR-XXXX',
    };
  }

  if (handleLower === profile.usernameLower || upperCode === profile.friendCode) {
    return { ok: false, error: 'אי אפשר להוסיף את עצמכם 😉' };
  }

  if (!profile.isGuest && isFirebaseConfigured) {
    try {
      let targetUid: string | null = null;
      if (/^LR-[A-Z0-9]{4}$/.test(upperCode)) {
        const q = query(collection(db, 'users'), where('friendCode', '==', upperCode), limit(1));
        const res = await getDocs(q);
        if (!res.empty) {
          targetUid = res.docs[0].id;
        }
      } else if (handleLower.length >= 3) {
        const nameSnap = await getDoc(doc(db, 'usernames', handleLower));
        if (nameSnap.exists()) {
          targetUid = String(nameSnap.data()?.uid ?? '');
        }
      }

      if (!targetUid) {
        return { ok: false, error: 'לא נמצא שחקן עם השם או הקוד הזה' };
      }
      if (profile.friends.includes(targetUid)) {
        return { ok: false, error: 'החבר כבר ברשימה שלך!' };
      }

      const updated: PlayerProfile = {
        ...profile,
        friends: [...profile.friends, targetUid],
        lastUpdated: Date.now(),
      };
      saveLocalProfile(updated);
      await syncProfileToFirestore(updated);
      return { ok: true, profile: updated, message: 'החבר נוסף לטבלה!' };
    } catch {
      return { ok: false, error: 'שגיאה בחיפוש חבר. נסו שוב מאוחר יותר.' };
    }
  }

  // Guest / offline mode: local comparison card fallback
  const existingCustom = loadLocalCustomFriends();
  const rivalMatch = SAMPLE_PIER_RIVALS.find((r) => r.username.toLowerCase() === handleLower);
  const displayHandle = cleanUsernameDisplay(trimmed) || trimmed.replace(/\s+/g, '_').slice(0, 14);
  const displayLower = displayHandle.toLowerCase();
  if (existingCustom.some((f) => f.username.toLowerCase() === displayLower) || rivalMatch) {
    return { ok: false, error: 'השחקן הזה כבר מופיע בטבלת ההשוואה שלך!' };
  }

  const pseudoScore = 180 + ((displayLower.charCodeAt(0) * 37) % 620);
  const entry: FriendLeaderboardEntry = {
    uid: `local_${displayLower}`,
    username: displayHandle,
    displayName: trimmed.replace(/^@/, ''),
    photoURL: null,
    highScore: pseudoScore,
    bestDistance: Math.round(pseudoScore * 0.48),
    equipped: { skin: 'skin_diver', trail: 'trail_cyber' },
    isCurrentUser: false,
    isSampleRival: true,
  };
  saveLocalCustomFriends([...existingCustom, entry]);
  const updated: PlayerProfile = {
    ...profile,
    friends: Array.from(new Set([...profile.friends, entry.uid])),
    lastUpdated: Date.now(),
  };
  saveLocalProfile(updated);
  return {
    ok: true,
    profile: updated,
    message: 'נוסף להשוואה מקומית! התחברו עם Google לסנכרון חברים אמיתיים בענן.',
  };
}

export async function removeFriend(
  profile: PlayerProfile,
  friendUid: string
): Promise<PlayerProfile> {
  const custom = loadLocalCustomFriends().filter((f) => f.uid !== friendUid);
  saveLocalCustomFriends(custom);
  const updated: PlayerProfile = {
    ...profile,
    friends: profile.friends.filter((id) => id !== friendUid),
    lastUpdated: Date.now(),
  };
  saveLocalProfile(updated);
  await syncProfileToFirestore(updated);
  return updated;
}

export async function fetchLeaderboard(profile: PlayerProfile): Promise<FriendLeaderboardEntry[]> {
  const weekKey = getIsoWeekKey();
  const todayKey = getTodayDateKey();

  const selfEntry: FriendLeaderboardEntry = {
    uid: profile.uid,
    username: profile.username,
    displayName: profile.displayName,
    photoURL: profile.photoURL,
    highScore: profile.highScore,
    bestDistance: profile.bestDistance,
    xp: profile.xp ?? 0,
    equippedTitle: profile.equippedTitle,
    weeklyBestScore: profile.weeklyKey === weekKey ? profile.weeklyBestScore ?? 0 : 0,
    dailyChallengeDate: profile.dailyChallengeDate,
    dailyChallengeScore:
      profile.dailyChallengeDate === todayKey ? profile.dailyChallengeScore ?? 0 : 0,
    dailyChallengeDistance:
      profile.dailyChallengeDate === todayKey ? profile.dailyChallengeDistance ?? 0 : 0,
    equipped: profile.equipped,
    isCurrentUser: true,
  };

  const entries: FriendLeaderboardEntry[] = [selfEntry];

  if (!profile.isGuest && isFirebaseConfigured) {
    for (const friendUid of profile.friends.slice(0, 25)) {
      try {
        const snap = await getDoc(doc(db, 'users', friendUid));
        if (snap.exists()) {
          const data = snap.data() as Partial<PlayerProfile> & {
            equippedItems?: EquippedGear;
          };
          entries.push({
            uid: friendUid,
            username: typeof data.username === 'string' ? data.username : 'player',
            displayName: typeof data.displayName === 'string' ? data.displayName : 'שחקן',
            photoURL: typeof data.photoURL === 'string' ? data.photoURL : null,
            highScore: Number(data.highScore || 0),
            bestDistance: Number(data.bestDistance || 0),
            xp: Number(data.xp || 0),
            equippedTitle: typeof data.equippedTitle === 'string' ? data.equippedTitle : undefined,
            weeklyBestScore: data.weeklyKey === weekKey ? Number(data.weeklyBestScore || 0) : 0,
            dailyChallengeDate:
              typeof data.dailyChallengeDate === 'string' ? data.dailyChallengeDate : undefined,
            dailyChallengeScore:
              data.dailyChallengeDate === todayKey ? Number(data.dailyChallengeScore || 0) : 0,
            dailyChallengeDistance:
              data.dailyChallengeDate === todayKey ? Number(data.dailyChallengeDistance || 0) : 0,
            equipped: sanitizeEquipped(data.equippedItems ?? data.equipped),
            isCurrentUser: false,
          });
        }
      } catch {
        // skip unreachable friend record
      }
    }
  }

  const localCustom = loadLocalCustomFriends();
  for (const c of localCustom) {
    if (!entries.some((e) => e.uid === c.uid)) {
      entries.push(c);
    }
  }

  if (entries.length < 4) {
    for (const r of SAMPLE_PIER_RIVALS) {
      if (!entries.some((e) => e.uid === r.uid)) {
        entries.push({
          ...r,
          xp: Math.round(r.highScore * 0.8),
          weeklyBestScore: Math.round(r.highScore * 0.85),
          dailyChallengeDate: todayKey,
          dailyChallengeScore: Math.round(r.highScore * 0.72),
          dailyChallengeDistance: Math.round(r.bestDistance * 0.75),
        });
      }
    }
  }

  entries.sort((a, b) => b.highScore - a.highScore || b.bestDistance - a.bestDistance);
  return entries;
}

export interface GlobalRankSummary {
  rank: number;
  totalPlayers: number;
  topPercent: number;
  isLeader: boolean;
  isGuestFallback: boolean;
  isCachedOffline: boolean;
  nextRival?: {
    username: string;
    displayName: string;
    pointsNeeded: number;
  };
  leaderGap: number;
  leaderScore: number;
  fetchedAt: number;
}

const GLOBAL_RANK_CACHE_KEY = 'liroy_global_rank_cache_v1';
const GLOBAL_RANK_CACHE_TTL_MS = 60_000;

function readCachedGlobalRank(): GlobalRankSummary | null {
  try {
    const raw = localStorage.getItem(GLOBAL_RANK_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GlobalRankSummary;
    if (typeof parsed.rank === 'number' && typeof parsed.totalPlayers === 'number') {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function writeCachedGlobalRank(summary: GlobalRankSummary): void {
  try {
    localStorage.setItem(GLOBAL_RANK_CACHE_KEY, JSON.stringify(summary));
  } catch {
    // ignore storage errors
  }
}

function buildRankSummary(
  profile: PlayerProfile,
  rows: Array<{ uid: string; username: string; displayName: string; highScore: number; bestDistance: number }>,
  isGuestFallback: boolean,
  isCachedOffline: boolean
): GlobalRankSummary {
  const map = new Map<
    string,
    { uid: string; username: string; displayName: string; highScore: number; bestDistance: number }
  >();
  for (const r of rows) {
    map.set(r.uid, r);
  }
  map.set(profile.uid, {
    uid: profile.uid,
    username: profile.username,
    displayName: profile.displayName,
    highScore: profile.highScore,
    bestDistance: profile.bestDistance,
  });

  const sorted = Array.from(map.values()).sort(
    (a, b) => b.highScore - a.highScore || b.bestDistance - a.bestDistance
  );
  const myIndex = Math.max(
    0,
    sorted.findIndex((r) => r.uid === profile.uid)
  );
  const rank = myIndex + 1;
  const totalPlayers = Math.max(1, sorted.length);
  const topPercent = Math.max(1, Math.min(100, Math.ceil((rank / totalPlayers) * 100)));
  const leader = sorted[0];
  const above = myIndex > 0 ? sorted[myIndex - 1] : undefined;

  return {
    rank,
    totalPlayers,
    topPercent,
    isLeader: rank === 1,
    isGuestFallback,
    isCachedOffline,
    nextRival: above
      ? {
          username: above.username,
          displayName: above.displayName,
          pointsNeeded: Math.max(1, above.highScore - profile.highScore + 1),
        }
      : undefined,
    leaderGap: leader ? Math.max(0, leader.highScore - profile.highScore) : 0,
    leaderScore: leader ? leader.highScore : profile.highScore,
    fetchedAt: Date.now(),
  };
}

export async function fetchGlobalAllTimeRank(profile: PlayerProfile): Promise<GlobalRankSummary> {
  const cached = readCachedGlobalRank();
  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;

  if (
    cached &&
    !cached.isGuestFallback &&
    Date.now() - cached.fetchedAt < GLOBAL_RANK_CACHE_TTL_MS &&
    cached.leaderScore >= profile.highScore
  ) {
    return cached;
  }

  if (!profile.isGuest && isFirebaseConfigured && isOnline && auth.currentUser) {
    try {
      const snap = await getDocs(query(collection(db, 'users'), limit(250)));
      const rows: Array<{
        uid: string;
        username: string;
        displayName: string;
        highScore: number;
        bestDistance: number;
      }> = [];
      snap.forEach((docSnap) => {
        const data = docSnap.data() as Partial<PlayerProfile>;
        rows.push({
          uid: docSnap.id,
          username: typeof data.username === 'string' ? data.username : 'player',
          displayName: typeof data.displayName === 'string' ? data.displayName : 'שחקן',
          highScore: Math.max(0, Number(data.highScore || 0)),
          bestDistance: Math.max(0, Number(data.bestDistance || 0)),
        });
      });
      if (rows.length > 0) {
        const summary = buildRankSummary(profile, rows, false, false);
        writeCachedGlobalRank(summary);
        return summary;
      }
    } catch {
      // Fall back gracefully to cached/local ranking on offline or network error
    }
  }

  if (cached && !isOnline) {
    return { ...cached, isCachedOffline: true };
  }

  const fallbackRows = [
    ...loadLocalCustomFriends().map((f) => ({
      uid: f.uid,
      username: f.username,
      displayName: f.displayName,
      highScore: f.highScore,
      bestDistance: f.bestDistance,
    })),
    ...SAMPLE_PIER_RIVALS.map((r) => ({
      uid: r.uid,
      username: r.username,
      displayName: r.displayName,
      highScore: r.highScore,
      bestDistance: r.bestDistance,
    })),
  ];

  return buildRankSummary(profile, fallbackRows, true, !isOnline);
}


import { DEFAULT_SKIN_ID, DEFAULT_TRACK_ID } from '../game/shopCatalog';
import { PlayerProfile, RunStats } from '../game/types';

export type AchievementId =
  | 'ach_dist_total'
  | 'ach_best_score'
  | 'ach_hummus_king'
  | 'ach_banana_lord'
  | 'ach_super_fisher'
  | 'ach_beans_turbo'
  | 'ach_eggplant_master'
  | 'ach_coin_hoarder'
  | 'ach_near_miss'
  | 'ach_fever_fanatic'
  | 'ach_skin_collector'
  | 'ach_dj_pier'
  | 'ach_seagull_survivor'
  | 'ach_duel_champ'
  | 'ach_daily_hero';

export type TierLevel = 1 | 2 | 3;

export const TIER_REWARDS: Record<TierLevel, { label: string; coins: number; xp: number }> = {
  1: { label: 'ארד', coins: 50, xp: 80 },
  2: { label: 'כסף', coins: 120, xp: 150 },
  3: { label: 'זהב', coins: 250, xp: 300 },
};

export interface AchievementDef {
  id: AchievementId;
  title: string;
  description: string;
  profileTitle: string;
  tiers: [number, number, number];
  getProgress: (profile: PlayerProfile) => number;
}

export const ACHIEVEMENTS: ReadonlyArray<AchievementDef> = [
  {
    id: 'ach_dist_total',
    title: 'רץ המזח הנצחי',
    description: 'מרחק ריצה מצטבר במטרים',
    profileTitle: 'מרתוניסט המזח',
    tiers: [2500, 10000, 30000],
    getProgress: (p) => p.stats?.totalDistance ?? p.bestDistance,
  },
  {
    id: 'ach_best_score',
    title: 'שובר שיאים',
    description: 'הניקוד הגבוה ביותר בריצה אחת',
    profileTitle: 'אלוף השיאים',
    tiers: [1200, 3500, 8000],
    getProgress: (p) => p.highScore,
  },
  {
    id: 'ach_hummus_king',
    title: 'מלך החומוס',
    description: 'צלחות חומוס שנאספו בסך הכל',
    profileTitle: 'מנגב על',
    tiers: [15, 50, 150],
    getProgress: (p) => p.stats?.totalHummus ?? p.totalHummus ?? 0,
  },
  {
    id: 'ach_banana_lord',
    title: 'טורף הבננות',
    description: 'בננות שנאספו בסך הכל',
    profileTitle: 'בננה בביס אחד',
    tiers: [60, 220, 600],
    getProgress: (p) => p.stats?.totalBananas ?? 0,
  },
  {
    id: 'ach_super_fisher',
    title: 'צייד הדגים',
    description: 'דגים שנתפסו באוויר בסך הכל',
    profileTitle: 'דייג אגדי',
    tiers: [15, 50, 140],
    getProgress: (p) => p.stats?.totalFish ?? p.totalFish ?? 0,
  },
  {
    id: 'ach_beans_turbo',
    title: 'מנוע השעועית',
    description: 'פחיות שעועית שנאספו',
    profileTitle: 'טייס סילון',
    tiers: [12, 40, 100],
    getProgress: (p) => p.stats?.totalBeans ?? 0,
  },
  {
    id: 'ach_eggplant_master',
    title: 'מאסטר החציל',
    description: 'חצילים שנאספו בסך הכל',
    profileTitle: 'שף החצילים',
    tiers: [15, 45, 120],
    getProgress: (p) => p.stats?.totalEggplants ?? 0,
  },
  {
    id: 'ach_coin_hoarder',
    title: 'צייד המטבעות',
    description: 'מטבעות שנצברו לאורך הקריירה',
    profileTitle: 'איל הון',
    tiers: [300, 1200, 3500],
    getProgress: (p) => p.stats?.totalCoinsEarned ?? p.coinsBalance,
  },
  {
    id: 'ach_near_miss',
    title: 'עצבי ברזל',
    description: 'התחמקויות כמעט-פגיעה ממכשולים',
    profileTitle: 'נינג׳ה המזח',
    tiers: [15, 60, 180],
    getProgress: (p) => p.stats?.totalNearMisses ?? 0,
  },
  {
    id: 'ach_fever_fanatic',
    title: 'חום החומוס',
    description: 'הפעלות של טירוף חומוס (Fever)',
    profileTitle: 'בוער על המסלול',
    tiers: [5, 20, 50],
    getProgress: (p) => p.stats?.totalFever ?? 0,
  },
  {
    id: 'ach_skin_collector',
    title: 'ארון הסגנונות',
    description: 'חליפות לירוי מלאות שנרכשו',
    profileTitle: 'סטייליסט הנמל',
    tiers: [1, 3, 5],
    getProgress: (p) =>
      p.ownedItems.filter((id) => id.startsWith('skin_') && id !== DEFAULT_SKIN_ID).length,
  },
  {
    id: 'ach_dj_pier',
    title: 'תקליטן המזח',
    description: 'שירים שנפתחו בחנות המוזיקה',
    profileTitle: 'דיג׳יי לירוי',
    tiers: [1, 2, 4],
    getProgress: (p) => p.ownedTracks.filter((id) => id !== DEFAULT_TRACK_ID).length,
  },
  {
    id: 'ach_seagull_survivor',
    title: 'מגרש השחפים',
    description: 'מתקפות שחף ששרדתם בהצלחה',
    profileTitle: 'אימת השחפים',
    tiers: [1, 5, 15],
    getProgress: (p) => p.stats?.seagullsSurvived ?? 0,
  },
  {
    id: 'ach_duel_champ',
    title: 'מנצח דו-קרב',
    description: 'ניצחונות בדו-קרב מול יריבים',
    profileTitle: 'אלוף הדו-קרב',
    tiers: [1, 5, 15],
    getProgress: (p) => p.stats?.duelsWon ?? 0,
  },
  {
    id: 'ach_daily_hero',
    title: 'אלוף האתגר היומי',
    description: 'השלמות של האתגר היומי המשותף',
    profileTitle: 'מומחה היומי',
    tiers: [1, 5, 14],
    getProgress: (p) => p.stats?.dailyChallengesCompleted ?? 0,
  },
];

export function getClaimedTier(profile: PlayerProfile, id: AchievementId): number {
  return profile.claimedAchievementTiers?.[id] ?? 0;
}

export function getUnlockedProfileTitles(profile: PlayerProfile): string[] {
  const titles: string[] = [];
  for (const ach of ACHIEVEMENTS) {
    if (getClaimedTier(profile, ach.id) >= 1) {
      titles.push(ach.profileTitle);
    }
  }
  if (profile.ownedFishExclusives?.includes('title_fishing_legend')) {
    titles.push('אגדת החכה');
  }
  return titles;
}

export function hasClaimableAchievement(profile: PlayerProfile): boolean {
  return ACHIEVEMENTS.some((ach) => {
    const claimed = getClaimedTier(profile, ach.id);
    if (claimed >= 3) return false;
    return ach.getProgress(profile) >= ach.tiers[claimed];
  });
}

export function claimAchievementTier(
  profile: PlayerProfile,
  id: AchievementId
): { profile: PlayerProfile; coins: number; xp: number; tierLabel: string; title: string } | null {
  const def = ACHIEVEMENTS.find((a) => a.id === id);
  if (!def) return null;
  const claimed = getClaimedTier(profile, id);
  if (claimed >= 3) return null;
  const nextTier = (claimed + 1) as TierLevel;
  const target = def.tiers[claimed];
  if (def.getProgress(profile) < target) return null;

  const reward = TIER_REWARDS[nextTier];
  const nextTiers = {
    ...(profile.claimedAchievementTiers ?? {}),
    [id]: nextTier,
  };
  const unlocked = new Set(profile.unlockedAchievements ?? []);
  unlocked.add(id);

  return {
    coins: reward.coins,
    xp: reward.xp,
    tierLabel: reward.label,
    title: def.title,
    profile: {
      ...profile,
      coinsBalance: profile.coinsBalance + reward.coins,
      xp: (profile.xp ?? 0) + reward.xp,
      claimedAchievementTiers: nextTiers,
      unlockedAchievements: Array.from(unlocked),
      lastUpdated: Date.now(),
    },
  };
}

export function evaluateAchievements(
  profile: PlayerProfile,
  stats?: RunStats
): {
  profile: PlayerProfile;
  newlyUnlocked: Array<{ id: AchievementId; title: string; tierLabel: string; rewardCoins: number }>;
} {
  const nextTotalHummus = (profile.totalHummus ?? 0) + (stats ? stats.counts.hummus : 0);
  const nextTotalFish = (profile.totalFish ?? 0) + (stats ? stats.counts.fish : 0);

  const candidateProfile: PlayerProfile = {
    ...profile,
    totalHummus: nextTotalHummus,
    totalFish: nextTotalFish,
  };

  const newlyUnlocked: Array<{
    id: AchievementId;
    title: string;
    tierLabel: string;
    rewardCoins: number;
  }> = [];

  for (const def of ACHIEVEMENTS) {
    const claimed = getClaimedTier(candidateProfile, def.id);
    if (claimed < 3 && def.getProgress(candidateProfile) >= def.tiers[claimed]) {
      const nextTier = (claimed + 1) as TierLevel;
      newlyUnlocked.push({
        id: def.id,
        title: def.title,
        tierLabel: TIER_REWARDS[nextTier].label,
        rewardCoins: TIER_REWARDS[nextTier].coins,
      });
    }
  }

  return {
    newlyUnlocked,
    profile: candidateProfile,
  };
}

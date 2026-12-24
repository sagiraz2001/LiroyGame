import { DEFAULT_TRACK_ID } from '../game/shopCatalog';
import { PlayerProfile, RunStats } from '../game/types';

export type AchievementId =
  | 'ach_hummus_king'
  | 'ach_super_fisher'
  | 'ach_1000m'
  | 'ach_shop_collector';

export interface AchievementDef {
  id: AchievementId;
  title: string;
  description: string;
  icon: string;
  rewardCoins: number;
}

export const ACHIEVEMENTS: ReadonlyArray<AchievementDef> = [
  {
    id: 'ach_hummus_king',
    title: 'מלך החומוס',
    description: 'אספו 15 צלחות חומוס בסך הכל',
    icon: '🥣',
    rewardCoins: 40,
  },
  {
    id: 'ach_super_fisher',
    title: 'דייג על',
    description: 'תפסו 15 דגים באוויר בסך הכל',
    icon: '🐟',
    rewardCoins: 50,
  },
  {
    id: 'ach_1000m',
    title: '1,000 מטר',
    description: 'הגיעו למרחק 1,000 מ׳ בריצה אחת',
    icon: '🏁',
    rewardCoins: 75,
  },
  {
    id: 'ach_shop_collector',
    title: 'אספן חנות',
    description: 'רכשו 4 פריטים בחנות של לירוי',
    icon: '🛍️',
    rewardCoins: 45,
  },
];

export function evaluateAchievements(
  profile: PlayerProfile,
  stats?: RunStats
): { profile: PlayerProfile; newlyUnlocked: AchievementDef[] } {
  const prevTotalHummus = profile.totalHummus ?? 0;
  const prevTotalFish = profile.totalFish ?? 0;
  const nextTotalHummus = prevTotalHummus + (stats ? stats.counts.hummus : 0);
  const nextTotalFish = prevTotalFish + (stats ? stats.counts.fish : 0);

  const unlocked = new Set(profile.unlockedAchievements ?? []);
  const newlyUnlocked: AchievementDef[] = [];

  // Count purchased items (excluding the default free music track)
  const purchasedCount = profile.ownedItems.filter((id) => id !== DEFAULT_TRACK_ID).length;
  const bestDist = Math.max(profile.bestDistance, stats?.distance ?? 0);

  const checks: Record<AchievementId, boolean> = {
    ach_hummus_king: nextTotalHummus >= 15,
    ach_super_fisher: nextTotalFish >= 15,
    ach_1000m: bestDist >= 1000,
    ach_shop_collector: purchasedCount >= 4,
  };

  let bonusCoins = 0;
  for (const def of ACHIEVEMENTS) {
    if (!unlocked.has(def.id) && checks[def.id]) {
      unlocked.add(def.id);
      newlyUnlocked.push(def);
      bonusCoins += def.rewardCoins;
    }
  }

  return {
    newlyUnlocked,
    profile: {
      ...profile,
      coinsBalance: profile.coinsBalance + bonusCoins,
      totalHummus: nextTotalHummus,
      totalFish: nextTotalFish,
      unlockedAchievements: Array.from(unlocked),
    },
  };
}

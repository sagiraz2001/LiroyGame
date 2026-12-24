import { PlayerProfile } from '../game/types';
import { getLocalDateKey } from './missionsService';

export interface DailyRewardTier {
  day: number;
  coins: number;
  freeShield?: boolean;
  label: string;
}

export const DAILY_REWARD_TIERS: ReadonlyArray<DailyRewardTier> = [
  { day: 1, coins: 20, label: '+20 🪙' },
  { day: 2, coins: 35, label: '+35 🪙' },
  { day: 3, coins: 50, freeShield: true, label: '+50 🪙 + מגן!' },
  { day: 4, coins: 65, label: '+65 🪙' },
  { day: 5, coins: 80, label: '+80 🪙' },
  { day: 6, coins: 100, label: '+100 🪙' },
  { day: 7, coins: 150, freeShield: true, label: '+150 🪙 + מגן!' },
];

function getYesterdayKey(now = new Date()): string {
  const prev = new Date(now);
  prev.setDate(prev.getDate() - 1);
  return getLocalDateKey(prev);
}

export function canClaimDailyReward(profile: PlayerProfile): boolean {
  const today = getLocalDateKey();
  return profile.dailyStreak?.lastClaimDate !== today;
}

export function getNextStreakDay(profile: PlayerProfile): number {
  const today = getLocalDateKey();
  const yesterday = getYesterdayKey();
  const streak = profile.dailyStreak;
  if (!streak || !streak.lastClaimDate) return 1;
  if (streak.lastClaimDate === today) return Math.min(7, Math.max(1, streak.streakDay));
  if (streak.lastClaimDate === yesterday) {
    return (streak.streakDay % 7) + 1;
  }
  return 1;
}

export function applyDailyRewardClaim(profile: PlayerProfile): {
  profile: PlayerProfile;
  claimed: DailyRewardTier | null;
} {
  if (!canClaimDailyReward(profile)) {
    return { profile, claimed: null };
  }
  const today = getLocalDateKey();
  const day = getNextStreakDay(profile);
  const tier = DAILY_REWARD_TIERS[day - 1] ?? DAILY_REWARD_TIERS[0];

  return {
    claimed: tier,
    profile: {
      ...profile,
      coinsBalance: profile.coinsBalance + tier.coins,
      pendingFreeShield: Boolean(profile.pendingFreeShield || tier.freeShield),
      dailyStreak: {
        lastClaimDate: today,
        streakDay: day,
      },
      lastUpdated: Date.now(),
    },
  };
}

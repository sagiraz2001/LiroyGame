export interface RankTier {
  tier: number;
  title: string;
  minXp: number;
  badgeColor: string;
  rewardCoins: number;
}

export const RANK_TIERS: readonly RankTier[] = [
  { tier: 1, title: 'טירון מזח', minXp: 0, badgeColor: '#94A3B8', rewardCoins: 0 },
  { tier: 2, title: 'דייג מתחיל', minXp: 250, badgeColor: '#00D4FF', rewardCoins: 35 },
  { tier: 3, title: 'מנגב חובב', minXp: 650, badgeColor: '#00D4FF', rewardCoins: 50 },
  { tier: 4, title: 'רץ החוף', minXp: 1200, badgeColor: '#22C55E', rewardCoins: 70 },
  { tier: 5, title: 'צייד דגים', minXp: 2000, badgeColor: '#FFB800', rewardCoins: 90 },
  { tier: 6, title: 'מאסטר שעועית', minXp: 3100, badgeColor: '#FFB800', rewardCoins: 120 },
  { tier: 7, title: 'אלוף הטיילת', minXp: 4500, badgeColor: '#FF8A00', rewardCoins: 150 },
  { tier: 8, title: 'אייקון החומוס', minXp: 6300, badgeColor: '#FF8A00', rewardCoins: 190 },
  { tier: 9, title: 'אגדת המזח', minXp: 8500, badgeColor: '#FF3B5C', rewardCoins: 240 },
  { tier: 10, title: 'מלך הלירוי', minXp: 11500, badgeColor: '#FFB800', rewardCoins: 350 },
] as const;

export interface RankInfo {
  tier: number;
  title: string;
  xp: number;
  currentMinXp: number;
  nextXp: number | null;
  progressRatio: number;
  badgeColor: string;
}

export function getRankInfo(xpRaw = 0): RankInfo {
  const xp = Math.max(0, Math.floor(xpRaw));
  let current = RANK_TIERS[0];
  let next: RankTier | null = RANK_TIERS[1];

  for (let i = 0; i < RANK_TIERS.length; i++) {
    if (xp >= RANK_TIERS[i].minXp) {
      current = RANK_TIERS[i];
      next = RANK_TIERS[i + 1] ?? null;
    } else {
      break;
    }
  }

  const progressRatio = next
    ? Math.min(1, Math.max(0, (xp - current.minXp) / Math.max(1, next.minXp - current.minXp)))
    : 1;

  return {
    tier: current.tier,
    title: current.title,
    xp,
    currentMinXp: current.minXp,
    nextXp: next ? next.minXp : null,
    progressRatio,
    badgeColor: current.badgeColor,
  };
}

export function computeRunXp(distance: number, score: number, itemsCount: number): number {
  return Math.max(10, Math.round(distance * 0.25 + score * 0.03 + itemsCount * 1.5));
}

export interface LeagueTier {
  id: string;
  name: string;
  minScore: number;
  color: string;
}

export const LEAGUE_TIERS: readonly LeagueTier[] = [
  { id: 'bronze', name: 'ליגת ארד', minScore: 0, color: '#CD7F32' },
  { id: 'silver', name: 'ליגת כסף', minScore: 450, color: '#CBD5E1' },
  { id: 'gold', name: 'ליגת זהב', minScore: 1000, color: '#FFB800' },
  { id: 'platinum', name: 'ליגת פלטינה', minScore: 2200, color: '#00D4FF' },
  { id: 'liroy', name: 'ליגת לירוי', minScore: 4000, color: '#FF3B5C' },
] as const;

export function getLeagueForScore(weeklyScore: number): LeagueTier {
  let league = LEAGUE_TIERS[0];
  for (const tier of LEAGUE_TIERS) {
    if (weeklyScore >= tier.minScore) {
      league = tier;
    }
  }
  return league;
}

export function getIsoWeekKey(date = new Date()): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function getTimeUntilWeeklyReset(): string {
  const now = new Date();
  const day = now.getDay(); // 0=Sun..6=Sat
  const daysUntilMonday = (8 - day) % 7 || 7;
  const reset = new Date(now);
  reset.setDate(now.getDate() + daysUntilMonday);
  reset.setHours(0, 0, 0, 0);
  const diffMs = Math.max(0, reset.getTime() - now.getTime());
  const days = Math.floor(diffMs / 86400000);
  const hours = Math.floor((diffMs % 86400000) / 3600000);
  if (days > 0) return `${days} י׳ ${hours} ש׳`;
  const mins = Math.floor((diffMs % 3600000) / 60000);
  return `${hours} ש׳ ${mins} ד׳`;
}

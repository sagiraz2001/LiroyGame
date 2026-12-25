import {
  DailyMission,
  DailyMissionKind,
  DailyMissionsState,
  PlayerProfile,
  RunStats,
  WeeklyMission,
  WeeklyMissionKind,
  WeeklyMissionsState,
} from '../game/types';
import { getIsoWeekKey } from './rankService';

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

interface MissionTemplate {
  kind: DailyMissionKind;
  title: string;
  target: number;
  rewardCoins: number;
  rewardXp: number;
}

const MISSION_POOL: MissionTemplate[] = [
  {
    kind: 'collect_hummus_run',
    title: 'אספו 4 צלחות חומוס בריצה אחת',
    target: 4,
    rewardCoins: 60,
    rewardXp: 70,
  },
  {
    kind: 'jump_obstacles',
    title: 'קפצו מעל 10 מכשולים',
    target: 10,
    rewardCoins: 45,
    rewardXp: 55,
  },
  {
    kind: 'reach_distance',
    title: 'הגיעו למרחק 500 מ׳ בריצה',
    target: 500,
    rewardCoins: 75,
    rewardXp: 90,
  },
  {
    kind: 'collect_coins',
    title: 'אספו 35 מטבעות היום',
    target: 35,
    rewardCoins: 50,
    rewardXp: 60,
  },
  {
    kind: 'catch_fish',
    title: 'תפסו 5 דגים באוויר',
    target: 5,
    rewardCoins: 65,
    rewardXp: 75,
  },
  {
    kind: 'near_misses',
    title: 'בצעו 5 כמעט-פגיעות',
    target: 5,
    rewardCoins: 55,
    rewardXp: 65,
  },
];

interface WeeklyTemplate {
  kind: WeeklyMissionKind;
  title: string;
  target: number;
  rewardCoins: number;
  rewardXp: number;
}

const WEEKLY_POOL: WeeklyTemplate[] = [
  {
    kind: 'weekly_distance',
    title: 'עברו 4,500 מטר במצטבר השבוע',
    target: 4500,
    rewardCoins: 220,
    rewardXp: 240,
  },
  {
    kind: 'weekly_fish',
    title: 'תפסו 20 דגים באוויר השבוע',
    target: 20,
    rewardCoins: 180,
    rewardXp: 200,
  },
  {
    kind: 'weekly_fever',
    title: 'הפעילו טירוף חומוס 6 פעמים השבוע',
    target: 6,
    rewardCoins: 200,
    rewardXp: 220,
  },
  {
    kind: 'weekly_coins',
    title: 'אספו 250 מטבעות השבוע',
    target: 250,
    rewardCoins: 160,
    rewardXp: 180,
  },
];

function hashString(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) >>> 0;
  }
  return h;
}

export function createDailyMissionsForDate(dateKey = getLocalDateKey()): DailyMissionsState {
  const seed = hashString(dateKey);
  const picked: MissionTemplate[] = [];
  const used = new Set<number>();

  for (let i = 0; i < 3; i++) {
    let idx = (seed + i * 2) % MISSION_POOL.length;
    while (used.has(idx)) {
      idx = (idx + 1) % MISSION_POOL.length;
    }
    used.add(idx);
    picked.push(MISSION_POOL[idx]);
  }

  const missions: DailyMission[] = picked.map((tpl, i) => ({
    id: `${dateKey}_${tpl.kind}_${i}`,
    kind: tpl.kind,
    title: tpl.title,
    target: tpl.target,
    progress: 0,
    rewardCoins: tpl.rewardCoins,
    rewardXp: tpl.rewardXp,
    claimed: false,
  }));

  return { dateKey, missions };
}

export function createWeeklyMissionsForWeek(weekKey = getIsoWeekKey()): WeeklyMissionsState {
  const seed = hashString(weekKey);
  const picked: WeeklyTemplate[] = [];
  const used = new Set<number>();

  for (let i = 0; i < 3; i++) {
    let idx = (seed + i) % WEEKLY_POOL.length;
    while (used.has(idx)) {
      idx = (idx + 1) % WEEKLY_POOL.length;
    }
    used.add(idx);
    picked.push(WEEKLY_POOL[idx]);
  }

  const missions: WeeklyMission[] = picked.map((tpl, i) => ({
    id: `${weekKey}_${tpl.kind}_${i}`,
    kind: tpl.kind,
    title: tpl.title,
    target: tpl.target,
    progress: 0,
    rewardCoins: tpl.rewardCoins,
    rewardXp: tpl.rewardXp,
    claimed: false,
  }));

  return { weekKey, missions };
}

export function ensureTodayMissions(state?: DailyMissionsState): DailyMissionsState {
  const today = getLocalDateKey();
  if (!state || state.dateKey !== today || !Array.isArray(state.missions) || state.missions.length === 0) {
    return createDailyMissionsForDate(today);
  }
  return state;
}

export function ensureCurrentWeeklyMissions(state?: WeeklyMissionsState): WeeklyMissionsState {
  const weekKey = getIsoWeekKey();
  if (!state || state.weekKey !== weekKey || !Array.isArray(state.missions) || state.missions.length === 0) {
    return createWeeklyMissionsForWeek(weekKey);
  }
  return state;
}

export function applyRunToMissions(
  currentState: DailyMissionsState | undefined,
  stats: RunStats
): DailyMissionsState {
  const state = ensureTodayMissions(currentState);
  const updatedMissions = state.missions.map((m) => {
    if (m.claimed) return m;
    let nextProgress = m.progress;
    switch (m.kind) {
      case 'collect_hummus_run':
        nextProgress = Math.max(m.progress, stats.counts.hummus);
        break;
      case 'jump_obstacles':
        nextProgress = Math.min(m.target, m.progress + stats.obstaclesJumped);
        break;
      case 'reach_distance':
        nextProgress = Math.max(m.progress, stats.distance);
        break;
      case 'collect_coins':
        nextProgress = Math.min(m.target, m.progress + stats.coinsEarned);
        break;
      case 'catch_fish':
        nextProgress = Math.min(m.target, m.progress + stats.counts.fish);
        break;
      case 'near_misses':
        nextProgress = Math.min(m.target, m.progress + (stats.nearMisses ?? 0));
        break;
    }
    return {
      ...m,
      progress: Math.min(m.target, nextProgress),
    };
  });

  return { dateKey: state.dateKey, missions: updatedMissions };
}

export function applyRunToWeeklyMissions(
  currentState: WeeklyMissionsState | undefined,
  stats: RunStats
): WeeklyMissionsState {
  const state = ensureCurrentWeeklyMissions(currentState);
  const updatedMissions = state.missions.map((m) => {
    if (m.claimed) return m;
    let nextProgress = m.progress;
    switch (m.kind) {
      case 'weekly_distance':
        nextProgress = Math.min(m.target, m.progress + stats.distance);
        break;
      case 'weekly_fish':
        nextProgress = Math.min(m.target, m.progress + stats.counts.fish);
        break;
      case 'weekly_fever':
        nextProgress = Math.min(m.target, m.progress + (stats.feverCount ?? 0));
        break;
      case 'weekly_coins':
        nextProgress = Math.min(m.target, m.progress + stats.coinsEarned);
        break;
    }
    return {
      ...m,
      progress: Math.min(m.target, nextProgress),
    };
  });

  return { weekKey: state.weekKey, missions: updatedMissions };
}

export function hasClaimableMission(
  dailyState?: DailyMissionsState,
  weeklyState?: WeeklyMissionsState
): boolean {
  const daily = ensureTodayMissions(dailyState);
  const weekly = ensureCurrentWeeklyMissions(weeklyState);
  return (
    daily.missions.some((m) => !m.claimed && m.progress >= m.target) ||
    weekly.missions.some((m) => !m.claimed && m.progress >= m.target)
  );
}

export function claimMissionInProfile(
  profile: PlayerProfile,
  missionId: string
): { profile: PlayerProfile; reward: number; xpGain: number } {
  const current = ensureTodayMissions(profile.dailyMissions);
  let reward = 0;
  let xpGain = 0;
  const nextMissions = current.missions.map((m) => {
    if (m.id === missionId && !m.claimed && m.progress >= m.target) {
      reward = m.rewardCoins;
      xpGain = m.rewardXp ?? 60;
      return { ...m, claimed: true };
    }
    return m;
  });

  if (reward === 0) {
    return { profile: { ...profile, dailyMissions: current }, reward: 0, xpGain: 0 };
  }

  return {
    reward,
    xpGain,
    profile: {
      ...profile,
      coinsBalance: profile.coinsBalance + reward,
      xp: (profile.xp ?? 0) + xpGain,
      dailyMissions: {
        dateKey: current.dateKey,
        missions: nextMissions,
      },
      lastUpdated: Date.now(),
    },
  };
}

export function claimWeeklyMissionInProfile(
  profile: PlayerProfile,
  missionId: string
): { profile: PlayerProfile; reward: number; xpGain: number } {
  const current = ensureCurrentWeeklyMissions(profile.weeklyMissions);
  let reward = 0;
  let xpGain = 0;
  const nextMissions = current.missions.map((m) => {
    if (m.id === missionId && !m.claimed && m.progress >= m.target) {
      reward = m.rewardCoins;
      xpGain = m.rewardXp;
      return { ...m, claimed: true };
    }
    return m;
  });

  if (reward === 0) {
    return { profile: { ...profile, weeklyMissions: current }, reward: 0, xpGain: 0 };
  }

  const nextStats = profile.stats
    ? {
        ...profile.stats,
        weeklyChallengesCompleted: profile.stats.weeklyChallengesCompleted + 1,
      }
    : undefined;

  return {
    reward,
    xpGain,
    profile: {
      ...profile,
      coinsBalance: profile.coinsBalance + reward,
      xp: (profile.xp ?? 0) + xpGain,
      weeklyMissions: {
        weekKey: current.weekKey,
        missions: nextMissions,
      },
      ...(nextStats ? { stats: nextStats } : {}),
      lastUpdated: Date.now(),
    },
  };
}

export function getClosestMissionHint(profile: PlayerProfile): string | null {
  const daily = ensureTodayMissions(profile.dailyMissions).missions;
  const weekly = ensureCurrentWeeklyMissions(profile.weeklyMissions).missions;
  const all = [...daily, ...weekly].filter((m) => !m.claimed);
  if (all.length === 0) return null;

  const ready = all.find((m) => m.progress >= m.target);
  if (ready) {
    return `מוכן לאיסוף: ${ready.title} (+${ready.rewardCoins} מטבעות)`;
  }

  all.sort((a, b) => b.progress / Math.max(1, b.target) - a.progress / Math.max(1, a.target));
  const best = all[0];
  const remaining = Math.max(1, best.target - best.progress);
  return `כמעט שם! ${best.progress}/${best.target} (${best.title}) — עוד ${remaining} לפרס`;
}

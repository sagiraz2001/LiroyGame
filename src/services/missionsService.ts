import { DailyMission, DailyMissionKind, DailyMissionsState, PlayerProfile, RunStats } from '../game/types';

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
  icon: string;
}

const MISSION_POOL: MissionTemplate[] = [
  {
    kind: 'collect_hummus_run',
    title: 'אספו 3 צלחות חומוס בריצה אחת',
    target: 3,
    rewardCoins: 35,
    icon: '🥣',
  },
  {
    kind: 'jump_obstacles',
    title: 'קפצו מעל 8 מכשולים',
    target: 8,
    rewardCoins: 30,
    icon: '🦘',
  },
  {
    kind: 'reach_distance',
    title: 'הגיעו למרחק 350 מ׳ בריצה',
    target: 350,
    rewardCoins: 45,
    icon: '🏁',
  },
  {
    kind: 'collect_coins',
    title: 'אספו 25 מטבעות היום',
    target: 25,
    rewardCoins: 35,
    icon: '🪙',
  },
  {
    kind: 'catch_fish',
    title: 'תפסו 4 דגים באוויר',
    target: 4,
    rewardCoins: 40,
    icon: '🐟',
  },
];

function hashDateKey(dateKey: string): number {
  let h = 0;
  for (let i = 0; i < dateKey.length; i++) {
    h = (h * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  return h;
}

export function createDailyMissionsForDate(dateKey = getLocalDateKey()): DailyMissionsState {
  const seed = hashDateKey(dateKey);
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
    claimed: false,
  }));

  return {
    dateKey,
    missions,
  };
}

export function ensureTodayMissions(state?: DailyMissionsState): DailyMissionsState {
  const today = getLocalDateKey();
  if (!state || state.dateKey !== today || !Array.isArray(state.missions) || state.missions.length === 0) {
    return createDailyMissionsForDate(today);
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
    }
    return {
      ...m,
      progress: Math.min(m.target, nextProgress),
    };
  });

  return {
    dateKey: state.dateKey,
    missions: updatedMissions,
  };
}

export function hasClaimableMission(state?: DailyMissionsState): boolean {
  const current = ensureTodayMissions(state);
  return current.missions.some((m) => !m.claimed && m.progress >= m.target);
}

export function claimMissionInProfile(
  profile: PlayerProfile,
  missionId: string
): { profile: PlayerProfile; reward: number } {
  const current = ensureTodayMissions(profile.dailyMissions);
  let reward = 0;
  const nextMissions = current.missions.map((m) => {
    if (m.id === missionId && !m.claimed && m.progress >= m.target) {
      reward = m.rewardCoins;
      return { ...m, claimed: true };
    }
    return m;
  });

  if (reward === 0) {
    return { profile: { ...profile, dailyMissions: current }, reward: 0 };
  }

  return {
    reward,
    profile: {
      ...profile,
      coinsBalance: profile.coinsBalance + reward,
      dailyMissions: {
        dateKey: current.dateKey,
        missions: nextMissions,
      },
      lastUpdated: Date.now(),
    },
  };
}

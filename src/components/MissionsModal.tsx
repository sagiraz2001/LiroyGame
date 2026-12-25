import { useState } from 'react';
import {
  DailyMissionKind,
  PlayerProfile,
  WeeklyMissionKind,
} from '../game/types';
import {
  ACHIEVEMENTS,
  getClaimedTier,
  TIER_REWARDS,
  TierLevel,
} from '../services/achievementsService';
import {
  ensureCurrentWeeklyMissions,
  ensureTodayMissions,
} from '../services/missionsService';
import { getTimeUntilWeeklyReset } from '../services/rankService';
import { CheckIcon, CrownIcon, FlameIcon, SparkleIcon, TargetIcon, TrophyIcon } from './Icons';

interface MissionsModalProps {
  profile: PlayerProfile;
  onClaimMission: (missionId: string) => void;
  onClaimWeeklyMission?: (missionId: string) => void;
  onClaimAchievement?: (achievementId: string) => void;
  onClose: () => void;
}

const DAILY_TAG: Record<DailyMissionKind, string> = {
  collect_hummus_run: 'חומוס',
  jump_obstacles: 'קפיצות',
  reach_distance: 'מרחק',
  collect_coins: 'מטבעות',
  catch_fish: 'דיג',
  near_misses: 'ריפלקס',
};

const WEEKLY_TAG: Record<WeeklyMissionKind, string> = {
  weekly_distance: 'מרתון',
  weekly_fish: 'דיג',
  weekly_fever: 'טירוף',
  weekly_coins: 'מטבעות',
};

export function MissionsModal({
  profile,
  onClaimMission,
  onClaimWeeklyMission,
  onClaimAchievement,
  onClose,
}: MissionsModalProps) {
  const [tab, setTab] = useState<'daily' | 'weekly' | 'achievements'>('daily');
  const daily = ensureTodayMissions(profile.dailyMissions);
  const weekly = ensureCurrentWeeklyMissions(profile.weeklyMissions);

  const claimableDaily = daily.missions.filter((m) => m.progress >= m.target && !m.claimed).length;
  const claimableWeekly = weekly.missions.filter((m) => m.progress >= m.target && !m.claimed).length;
  const claimableAchievements = ACHIEVEMENTS.filter((a) => {
    const claimed = getClaimedTier(profile, a.id);
    return claimed < 3 && a.getProgress(profile) >= a.tiers[claimed];
  }).length;

  return (
    <div className="modal-backdrop" dir="rtl" onClick={onClose}>
      <div
        className="modal-card missions-modal arcade-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <h2>
              <span className="inline-icon">
                <TargetIcon size={20} color="#00D4FF" />
              </span>
              משימות והישגים
            </h2>
            <p className="modal-sub">השלימו יעדים יומיים, שבועיים ותגים לצבירת מטבעות ו-XP</p>
          </div>
          <button type="button" className="icon-close-btn" onClick={onClose} aria-label="סגור">
            ✕
          </button>
        </div>

        <div className="missions-tabs" role="tablist">
          <button
            type="button"
            className={`shop-tab ${tab === 'daily' ? 'active' : ''}`}
            onClick={() => setTab('daily')}
          >
            <TargetIcon size={15} />
            <span>יומיות</span>
            {claimableDaily > 0 && <span className="tab-badge-dot" />}
          </button>
          <button
            type="button"
            className={`shop-tab ${tab === 'weekly' ? 'active' : ''}`}
            onClick={() => setTab('weekly')}
          >
            <FlameIcon size={15} />
            <span>שבועיות</span>
            {claimableWeekly > 0 && <span className="tab-badge-dot" />}
          </button>
          <button
            type="button"
            className={`shop-tab ${tab === 'achievements' ? 'active' : ''}`}
            onClick={() => setTab('achievements')}
          >
            <TrophyIcon size={15} />
            <span>הישגים (15)</span>
            {claimableAchievements > 0 && <span className="tab-badge-dot" />}
          </button>
        </div>

        {tab === 'daily' && (
          <div className="missions-list">
            {daily.missions.map((m) => {
              const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
              const done = m.progress >= m.target;
              return (
                <div key={m.id} className={`mission-card ${done ? 'done' : ''} ${m.claimed ? 'claimed' : ''}`}>
                  <div className="mission-icon-badge">{DAILY_TAG[m.kind]}</div>
                  <div className="mission-info">
                    <div className="mission-title">{m.title}</div>
                    <div className="mission-bar-wrap">
                      <div className="mission-bar-fill" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="mission-progress-text tabular-nums">
                      {Math.min(m.progress, m.target).toLocaleString()} / {m.target.toLocaleString()}
                      {m.rewardXp ? ` · +${m.rewardXp} XP` : ''}
                    </div>
                  </div>
                  <div className="mission-action">
                    {m.claimed ? (
                      <span className="mission-claimed-badge">
                        <CheckIcon size={14} /> נאסף
                      </span>
                    ) : done ? (
                      <button
                        type="button"
                        className="primary-btn small"
                        onClick={() => onClaimMission(m.id)}
                      >
                        אסוף +{m.rewardCoins}
                      </button>
                    ) : (
                      <span className="mission-reward-pill tabular-nums">+{m.rewardCoins} מטבעות</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'weekly' && (
          <div className="missions-list">
            <div className="weekly-reset-banner">
              <SparkleIcon size={15} color="#00D4FF" />
              <span>אתגרים שבועיים מתאפסים בעוד: {getTimeUntilWeeklyReset()}</span>
            </div>
            {weekly.missions.map((m) => {
              const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
              const done = m.progress >= m.target;
              return (
                <div key={m.id} className={`mission-card ${done ? 'done' : ''} ${m.claimed ? 'claimed' : ''}`}>
                  <div className="mission-icon-badge aqua">{WEEKLY_TAG[m.kind]}</div>
                  <div className="mission-info">
                    <div className="mission-title">{m.title}</div>
                    <div className="mission-bar-wrap">
                      <div className="mission-bar-fill aqua" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="mission-progress-text tabular-nums">
                      {Math.min(m.progress, m.target).toLocaleString()} / {m.target.toLocaleString()} · +{m.rewardXp} XP
                    </div>
                  </div>
                  <div className="mission-action">
                    {m.claimed ? (
                      <span className="mission-claimed-badge">
                        <CheckIcon size={14} /> נאסף
                      </span>
                    ) : done ? (
                      <button
                        type="button"
                        className="primary-btn small"
                        onClick={() => onClaimWeeklyMission?.(m.id)}
                      >
                        אסוף +{m.rewardCoins}
                      </button>
                    ) : (
                      <span className="mission-reward-pill tabular-nums">+{m.rewardCoins} מטבעות</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'achievements' && (
          <div className="achievements-grid">
            {ACHIEVEMENTS.map((a) => {
              const claimed = getClaimedTier(profile, a.id);
              const progress = a.getProgress(profile);
              const isMaxed = claimed >= 3;
              const nextTier = Math.min(3, claimed + 1) as TierLevel;
              const target = a.tiers[nextTier - 1];
              const pct = isMaxed ? 100 : Math.min(100, Math.round((progress / target) * 100));
              const canClaim = !isMaxed && progress >= target;
              const reward = TIER_REWARDS[nextTier];

              return (
                <div
                  key={a.id}
                  className={`achievement-card ${isMaxed ? 'unlocked' : canClaim ? 'claimable' : ''}`}
                >
                  <div className="ach-header-row">
                    <div className="ach-tier-pips" aria-label={`דרגה ${claimed} מתוך 3`}>
                      {[1, 2, 3].map((lvl) => (
                        <span
                          key={lvl}
                          className={`ach-pip ${claimed >= lvl ? `tier-${lvl}` : ''}`}
                        />
                      ))}
                    </div>
                    <div className="ach-title-wrap">
                      <div className="ach-title">{a.title}</div>
                      <div className="ach-desc">{a.description}</div>
                    </div>
                  </div>

                  <div className="mission-bar-wrap">
                    <div className="mission-bar-fill" style={{ width: `${pct}%` }} />
                  </div>

                  <div className="ach-footer-row">
                    <span className="ach-progress-num tabular-nums">
                      {isMaxed
                        ? 'הושלם במלואו (זהב)'
                        : `${Math.min(progress, target).toLocaleString()} / ${target.toLocaleString()} · ${reward.label}`}
                    </span>
                    {canClaim ? (
                      <button
                        type="button"
                        className="primary-btn small"
                        onClick={() => onClaimAchievement?.(a.id)}
                      >
                        קבל +{reward.coins}
                      </button>
                    ) : isMaxed ? (
                      <span className="ach-title-unlocked">
                        <CrownIcon size={13} color="#FFB800" /> תואר: {a.profileTitle}
                      </span>
                    ) : (
                      <span className="ach-reward tabular-nums">
                        +{reward.coins} · +{reward.xp} XP
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

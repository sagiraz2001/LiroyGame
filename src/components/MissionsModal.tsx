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
import { ensureTodayWordHunt } from '../services/profileService';
import { getWordHuntStreakReward } from '../game/shopCatalog';
import { getTimeUntilWeeklyReset } from '../services/rankService';
import { CheckIcon, CrownIcon, FlameIcon, SparkleIcon, TargetIcon, TrophyIcon } from './Icons';
import { useModalMotionClass } from './AnimatedModal';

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

function missionSortRank(done: boolean, claimed: boolean): number {
  if (done && !claimed) return 0; // Unclaimed completed -> top
  if (!done && !claimed) return 1; // In progress -> middle
  return 2; // Already claimed -> bottom
}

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

  const sortedDaily = [...daily.missions].sort((a, b) => {
    const ra = missionSortRank(a.progress >= a.target, a.claimed);
    const rb = missionSortRank(b.progress >= b.target, b.claimed);
    return ra - rb;
  });

  const sortedWeekly = [...weekly.missions].sort((a, b) => {
    const ra = missionSortRank(a.progress >= a.target, a.claimed);
    const rb = missionSortRank(b.progress >= b.target, b.claimed);
    return ra - rb;
  });

  const sortedAchievements = [...ACHIEVEMENTS].sort((a, b) => {
    const claimedA = getClaimedTier(profile, a.id);
    const claimedB = getClaimedTier(profile, b.id);
    const maxedA = claimedA >= 3;
    const maxedB = claimedB >= 3;
    const readyA = !maxedA && a.getProgress(profile) >= a.tiers[claimedA];
    const readyB = !maxedB && b.getProgress(profile) >= b.tiers[claimedB];
    return missionSortRank(readyA, maxedA) - missionSortRank(readyB, maxedB);
  });

  const motionClass = useModalMotionClass();
  return (
    <div className={`modal-backdrop ${motionClass}`} dir="rtl" onClick={onClose}>
      <div
        className="modal-card missions-modal arcade-modal"
        id="missions-modal"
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
            id="missions-tab-daily"
            className={`shop-tab ${tab === 'daily' ? 'active' : ''}`}
            onClick={() => setTab('daily')}
          >
            <TargetIcon size={15} />
            <span>יומיות</span>
            {claimableDaily > 0 && (
              <span className="tab-count-badge tabular-nums" aria-label={`${claimableDaily} פרסים לאיסוף`}>
                {claimableDaily}
              </span>
            )}
          </button>
          <button
            type="button"
            id="missions-tab-weekly"
            className={`shop-tab ${tab === 'weekly' ? 'active' : ''}`}
            onClick={() => setTab('weekly')}
          >
            <FlameIcon size={15} />
            <span>שבועיות</span>
            {claimableWeekly > 0 && (
              <span className="tab-count-badge tabular-nums" aria-label={`${claimableWeekly} פרסים לאיסוף`}>
                {claimableWeekly}
              </span>
            )}
          </button>
          <button
            type="button"
            id="missions-tab-achievements"
            className={`shop-tab ${tab === 'achievements' ? 'active' : ''}`}
            onClick={() => setTab('achievements')}
          >
            <TrophyIcon size={15} />
            <span>הישגים (15)</span>
            {claimableAchievements > 0 && (
              <span className="tab-count-badge tabular-nums" aria-label={`${claimableAchievements} הישגים לאיסוף`}>
                {claimableAchievements}
              </span>
            )}
          </button>
        </div>

        {tab === 'daily' && (() => {
          const wordHunt = ensureTodayWordHunt(profile.wordHuntState);
          const nextReward = getWordHuntStreakReward(wordHunt.completedToday ? wordHunt.streakDays : wordHunt.streakDays + 1);
          const letters = Array.from(wordHunt.word);
          return (
            <div className="missions-list">
              <div className={`mission-card ${wordHunt.completedToday ? 'claimed' : 'in-progress'}`} id="missions-word-hunt-card">
                <div className={`mission-icon-badge ${wordHunt.completedToday ? 'gold' : ''}`}>מילת היום</div>
                <div className="mission-body">
                  <div className="mission-title">
                    ציד המילה היומית {wordHunt.streakDays > 0 ? `· רצף ${wordHunt.streakDays} ימים` : ''}
                  </div>
                  <div className="word-hunt-slots-row" dir="rtl">
                    {letters.map((ch, idx) => {
                      const got = Boolean(wordHunt.collectedSlots[idx]);
                      return (
                        <span key={idx} className={`word-hunt-slot-chip ${got ? 'collected' : ''}`}>
                          {ch}
                        </span>
                      );
                    })}
                  </div>
                  <div className="mission-meta-row">
                    <span>
                      {wordHunt.completedToday
                        ? 'הושלם היום!'
                        : `פרס: +${nextReward.coins} מטבעות${nextReward.fish > 0 ? ` +${nextReward.fish} דגים` : ''}`}
                    </span>
                  </div>
                </div>
              </div>
              {sortedDaily.map((m) => {
              const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
              const done = m.progress >= m.target;
              const isReady = done && !m.claimed;
              const stateClass = m.claimed
                ? 'claimed'
                : isReady
                  ? 'ready-to-claim done'
                  : 'in-progress';
              return (
                <div key={m.id} className={`mission-card ${stateClass}`} data-mission-state={m.claimed ? 'claimed' : isReady ? 'ready' : 'progress'}>
                  <div className={`mission-icon-badge ${isReady ? 'gold' : ''}`}>{DAILY_TAG[m.kind]}</div>
                  <div className="mission-info">
                    <div className="mission-title-row">
                      <div className="mission-title">{m.title}</div>
                      {isReady && (
                        <span className="mission-completed-chip">
                          <CheckIcon size={12} color="#0B0F17" />
                          <span>הושלם!</span>
                        </span>
                      )}
                    </div>
                    <div className="mission-bar-wrap">
                      <div
                        className={`mission-bar-fill ${isReady ? 'gold' : ''}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="mission-progress-text tabular-nums">
                      <span dir="ltr">
                        {Math.min(m.progress, m.target).toLocaleString()} / {m.target.toLocaleString()}
                      </span>
                      {m.rewardXp ? (
                        <span dir="ltr" className="mission-xp-inline">
                          +{m.rewardXp} XP
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <div className="mission-action">
                    {m.claimed ? (
                      <span className="mission-claimed-badge">
                        <CheckIcon size={13} /> נאסף ✓
                      </span>
                    ) : isReady ? (
                      <button
                        type="button"
                        className="mission-claim-cta"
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
          );
        })()}

        {tab === 'weekly' && (
          <div className="missions-list">
            <div className="weekly-reset-banner">
              <SparkleIcon size={15} color="#00D4FF" />
              <span>אתגרים שבועיים מתאפסים בעוד: {getTimeUntilWeeklyReset()}</span>
            </div>
            {sortedWeekly.map((m) => {
              const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
              const done = m.progress >= m.target;
              const isReady = done && !m.claimed;
              const stateClass = m.claimed
                ? 'claimed'
                : isReady
                  ? 'ready-to-claim done'
                  : 'in-progress';
              return (
                <div key={m.id} className={`mission-card ${stateClass}`} data-mission-state={m.claimed ? 'claimed' : isReady ? 'ready' : 'progress'}>
                  <div className={`mission-icon-badge ${isReady ? 'gold' : 'aqua'}`}>
                    {WEEKLY_TAG[m.kind]}
                  </div>
                  <div className="mission-info">
                    <div className="mission-title-row">
                      <div className="mission-title">{m.title}</div>
                      {isReady && (
                        <span className="mission-completed-chip">
                          <CheckIcon size={12} color="#0B0F17" />
                          <span>הושלם!</span>
                        </span>
                      )}
                    </div>
                    <div className="mission-bar-wrap">
                      <div
                        className={`mission-bar-fill ${isReady ? 'gold' : 'aqua'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="mission-progress-text tabular-nums">
                      <span dir="ltr">
                        {Math.min(m.progress, m.target).toLocaleString()} / {m.target.toLocaleString()}
                      </span>
                      <span dir="ltr" className="mission-xp-inline">
                        +{m.rewardXp} XP
                      </span>
                    </div>
                  </div>
                  <div className="mission-action">
                    {m.claimed ? (
                      <span className="mission-claimed-badge">
                        <CheckIcon size={13} /> נאסף ✓
                      </span>
                    ) : isReady ? (
                      <button
                        type="button"
                        className="mission-claim-cta"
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
            {sortedAchievements.map((a) => {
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
                  className={`achievement-card ${isMaxed ? 'unlocked claimed' : canClaim ? 'claimable ready-to-claim' : 'in-progress'}`}
                  data-mission-state={isMaxed ? 'claimed' : canClaim ? 'ready' : 'progress'}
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
                      <div className="mission-title-row">
                        <div className="ach-title">{a.title}</div>
                        {canClaim && (
                          <span className="mission-completed-chip">
                            <CheckIcon size={12} color="#0B0F17" />
                            <span>הושלם!</span>
                          </span>
                        )}
                      </div>
                      <div className="ach-desc">{a.description}</div>
                    </div>
                  </div>

                  <div className="mission-bar-wrap">
                    <div
                      className={`mission-bar-fill ${canClaim ? 'gold' : ''}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="ach-footer-row">
                    <span className="ach-progress-num tabular-nums">
                      {isMaxed ? (
                        'נאסף ✓ · הושלם (זהב)'
                      ) : (
                        <>
                          <span dir="ltr">
                            {Math.min(progress, target).toLocaleString()} / {target.toLocaleString()}
                          </span>
                          {' · '}
                          {reward.label}
                        </>
                      )}
                    </span>
                    {canClaim ? (
                      <button
                        type="button"
                        className="mission-claim-cta"
                        onClick={() => onClaimAchievement?.(a.id)}
                      >
                        אסוף +{reward.coins}
                      </button>
                    ) : isMaxed ? (
                      <span className="ach-title-unlocked">
                        <CrownIcon size={13} color="#FFB800" /> תואר: {a.profileTitle}
                      </span>
                    ) : (
                      <span className="mission-reward-pill tabular-nums">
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

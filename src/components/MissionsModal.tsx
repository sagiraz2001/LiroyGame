import { useState } from 'react';
import { DailyMissionKind, PlayerProfile } from '../game/types';
import { ACHIEVEMENTS } from '../services/achievementsService';
import { ensureTodayMissions } from '../services/missionsService';

const MISSION_ICONS: Record<DailyMissionKind, string> = {
  collect_hummus_run: '🥣',
  jump_obstacles: '🦘',
  reach_distance: '🏁',
  collect_coins: '🪙',
  catch_fish: '🐟',
};

interface MissionsModalProps {
  profile: PlayerProfile;
  coinDataUrl: string;
  onClaimMission: (missionId: string) => number;
  onClose: () => void;
}

export function MissionsModal({ profile, coinDataUrl, onClaimMission, onClose }: MissionsModalProps) {
  const [notice, setNotice] = useState<string | null>(null);
  const [tab, setTab] = useState<'missions' | 'achievements'>('missions');
  const state = ensureTodayMissions(profile.dailyMissions);
  const unlockedSet = new Set(profile.unlockedAchievements ?? []);

  const handleClaim = (missionId: string, title: string) => {
    const reward = onClaimMission(missionId);
    if (reward > 0) {
      setNotice(`אספת +${reward} מטבעות על "${title}"! 🎉`);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="משימות והישגים">
      <div className="modal-card wide" id="missions-modal">
        <div className="modal-header-row">
          <h2 className="modal-title">🎯 משימות והישגים</h2>
          <button
            type="button"
            id="close-missions-btn"
            className="close-btn"
            onClick={onClose}
            aria-label="סגור משימות"
          >
            ✕
          </button>
        </div>

        <div className="shop-tabs" role="tablist" aria-label="משימות והישגים">
          <button
            type="button"
            role="tab"
            id="missions-tab-daily"
            aria-selected={tab === 'missions'}
            className={`shop-tab ${tab === 'missions' ? 'active' : ''}`}
            onClick={() => setTab('missions')}
          >
            <span>🎯</span>
            <span>משימות יומיות</span>
          </button>
          <button
            type="button"
            role="tab"
            id="missions-tab-achievements"
            aria-selected={tab === 'achievements'}
            className={`shop-tab ${tab === 'achievements' ? 'active' : ''}`}
            onClick={() => setTab('achievements')}
          >
            <span>🏅</span>
            <span>הישגים ({unlockedSet.size}/{ACHIEVEMENTS.length})</span>
          </button>
        </div>

        {notice && <div className="status-banner success">{notice}</div>}

        {tab === 'missions' ? (
          <>
            <p className="modal-subtitle">
              השלימו את המשימות של היום ({state.dateKey}) ואספו מטבעות בונוס לחנות!
            </p>
            <div className="missions-list">
              {state.missions.map((m) => {
                const ratio = Math.min(1, m.progress / Math.max(1, m.target));
                const completed = m.progress >= m.target;
                return (
                  <div
                    key={m.id}
                    id={`mission-${m.kind}`}
                    className={`mission-card ${m.claimed ? 'claimed' : completed ? 'ready' : ''}`}
                  >
                    <div className="mission-icon-badge" aria-hidden="true">
                      {MISSION_ICONS[m.kind] ?? '🎯'}
                    </div>
                    <div className="mission-info">
                      <div className="mission-title">{m.title}</div>
                      <div className="mission-progress-row">
                        <div className="mission-progress-track">
                          <div className="mission-progress-fill" style={{ width: `${ratio * 100}%` }} />
                        </div>
                        <span className="mission-progress-text">
                          {Math.min(m.progress, m.target)}/{m.target}
                        </span>
                      </div>
                    </div>
                    {m.claimed ? (
                      <span className="mission-done-pill">נאסף ✓</span>
                    ) : completed ? (
                      <button
                        type="button"
                        id={`claim-${m.kind}`}
                        className="shop-action-btn equip"
                        onClick={() => handleClaim(m.id, m.title)}
                      >
                        <span>אסוף</span>
                        <img src={coinDataUrl} alt="" style={{ width: 15, height: 15 }} />
                        <span>+{m.rewardCoins}</span>
                      </button>
                    ) : (
                      <div className="mission-reward-pill">
                        <img src={coinDataUrl} alt="" style={{ width: 14, height: 14 }} />
                        <span>+{m.rewardCoins}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <>
            <p className="modal-subtitle">
              השלימו אבני דרך מיוחדות כדי לפתוח תגי כבוד ובונוס מטבעות חד-פעמי!
            </p>
            <div className="missions-list">
              {ACHIEVEMENTS.map((ach) => {
                const isUnlocked = unlockedSet.has(ach.id);
                return (
                  <div
                    key={ach.id}
                    id={`ach-${ach.id}`}
                    className={`mission-card ${isUnlocked ? 'ready' : ''}`}
                  >
                    <div className="mission-icon-badge" aria-hidden="true">
                      {ach.icon}
                    </div>
                    <div className="mission-info">
                      <div className="mission-title">{ach.title}</div>
                      <div className="shop-item-desc">{ach.description}</div>
                    </div>
                    {isUnlocked ? (
                      <span className="mission-done-pill">הושג ✓</span>
                    ) : (
                      <div className="mission-reward-pill">
                        <img src={coinDataUrl} alt="" style={{ width: 14, height: 14 }} />
                        <span>+{ach.rewardCoins}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { FriendLeaderboardEntry, PlayerProfile } from '../game/types';
import { fetchLeaderboard, getTodayDateKey } from '../services/profileService';
import { CalendarIcon, CheckIcon, CrownIcon, FlameIcon, PlayIcon, TrophyIcon } from './Icons';
import { useModalMotionClass } from './AnimatedModal';

interface DailyChallengeModalProps {
  profile: PlayerProfile;
  coinDataUrl: string;
  onStartRun: () => void;
  onClose: () => void;
}

const DAILY_TIERS = [
  { id: 'bronze', label: 'ארד', distance: 300, coins: 50, xp: 100, color: '#CD7F32' },
  { id: 'silver', label: 'כסף', distance: 600, coins: 75, xp: 100, color: '#CBD5E1' },
  { id: 'gold', label: 'זהב', distance: 1000, coins: 100, xp: 100, color: '#FFB800' },
] as const;

function getCountdownToMidnight(): string {
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  const diffSec = Math.max(0, Math.floor((midnight.getTime() - now.getTime()) / 1000));
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function DailyChallengeModal({
  profile,
  coinDataUrl,
  onStartRun,
  onClose,
}: DailyChallengeModalProps) {
  const todayKey = getTodayDateKey();
  const [countdown, setCountdown] = useState<string>(() => getCountdownToMidnight());
  const [entries, setEntries] = useState<FriendLeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const id = window.setInterval(() => {
      setCountdown(getCountdownToMidnight());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void fetchLeaderboard(profile)
      .then((rows) => {
        if (!active) return;
        const sorted = [...rows]
          .filter((r) => r.dailyChallengeDate === todayKey && (r.dailyChallengeScore ?? 0) > 0)
          .sort(
            (a, b) =>
              (b.dailyChallengeScore ?? 0) - (a.dailyChallengeScore ?? 0) ||
              (b.dailyChallengeDistance ?? 0) - (a.dailyChallengeDistance ?? 0)
          );
        setEntries(sorted.slice(0, 8));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [profile, todayKey]);

  const playedToday =
    profile.dailyChallengeDate === todayKey &&
    ((profile.dailyChallengeScore ?? 0) > 0 || (profile.dailyChallengeDistance ?? 0) > 0);
  const myTodayScore = playedToday ? profile.dailyChallengeScore ?? 0 : 0;
  const myTodayDist = playedToday ? profile.dailyChallengeDistance ?? 0 : 0;
  const motionClass = useModalMotionClass();
  const rewardClaimedToday = profile.dailyChallengeRewardDate === todayKey;

  return (
    <div
      className={`modal-backdrop ${motionClass}`}
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="האתגר היומי"
      onClick={onClose}
    >
      <div
        className="modal-card arcade-modal daily-challenge-modal"
        id="daily-challenge-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <h2 className="modal-title">
              <CalendarIcon size={20} color="#00D4FF" />
              <span>האתגר היומי</span>
            </h2>
            <p className="modal-sub">
              מסלול זהה לכולם היום · <span dir="ltr" className="tabular-nums">{todayKey}</span>
            </p>
          </div>
          <button
            type="button"
            id="close-daily-challenge-btn"
            className="icon-close-btn"
            onClick={onClose}
            aria-label="סגור"
          >
            ✕
          </button>
        </div>

        <div className="dc-meta-strip">
          <div className="dc-countdown-pill">
            <FlameIcon size={15} color="#FFB800" />
            <span>איפוס בעוד</span>
            <strong className="tabular-nums" dir="ltr" id="dc-countdown">
              {countdown}
            </strong>
          </div>

          <div className="dc-my-best-pill">
            {playedToday ? (
              <span className="tabular-nums">
                השיא שלך היום: <strong>{myTodayScore.toLocaleString('he-IL')}</strong> ·{' '}
                {myTodayDist.toLocaleString('he-IL')} מ׳
              </span>
            ) : (
              <span>טרם רצת באתגר של היום</span>
            )}
          </div>
        </div>

        <div
          id="dc-fairness-note"
          style={{
            fontSize: '0.74rem',
            fontWeight: 700,
            color: '#94A3B8',
            background: 'rgba(0, 212, 255, 0.08)',
            border: '1px solid rgba(0, 212, 255, 0.22)',
            borderRadius: 10,
            padding: '6px 10px',
            textAlign: 'center',
            marginBottom: 8,
          }}
        >
          בוסטים חד-פעמיים מושבתים באתגר היומי לשמירה על הגינות
        </div>

        <div className="dc-tiers-section">
          <div className="dc-section-head">
            <span>יעדי מדליות ופרסים</span>
            {rewardClaimedToday && (
              <span className="dc-claimed-pill">
                <CheckIcon size={13} /> בונוס יומי התקבל
              </span>
            )}
          </div>
          <div className="dc-tiers-grid">
            {DAILY_TIERS.map((tier) => {
              const reached = myTodayDist >= tier.distance;
              return (
                <div
                  key={tier.id}
                  className={`dc-tier-card ${reached ? 'reached' : ''}`}
                  style={{ '--tier-accent': tier.color } as React.CSSProperties}
                >
                  <div className="dc-tier-top">
                    <CrownIcon size={16} color={tier.color} />
                    <strong style={{ color: tier.color }}>{tier.label}</strong>
                    {reached && (
                      <span className="dc-tier-check" aria-label="הושג">
                        <CheckIcon size={12} color="#0B0F17" />
                      </span>
                    )}
                  </div>
                  <div className="dc-tier-dist tabular-nums">
                    {tier.distance.toLocaleString('he-IL')} מ׳
                  </div>
                  <div className="dc-tier-reward tabular-nums">
                    <img src={coinDataUrl} alt="" style={{ width: 13, height: 13 }} />
                    <span>+{tier.coins}</span>
                    <span className="dc-tier-xp" dir="ltr">
                      +{tier.xp} XP
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="dc-leaderboard-section">
          <div className="dc-section-head">
            <span className="dc-lb-title">
              <TrophyIcon size={15} color="#FFB800" />
              טבלת האתגר היומי
            </span>
            <span className="dc-lb-sub">מדורג לפי ניקוד היום</span>
          </div>

          <div className="dc-lb-list">
            {loading ? (
              <div className="empty-state">טוען דירוג יומי...</div>
            ) : entries.length === 0 ? (
              <div className="empty-state">היו הראשונים לקבוע תוצאה היום!</div>
            ) : (
              entries.map((entry, idx) => (
                <div
                  key={entry.uid}
                  className={`dc-lb-row ${entry.isCurrentUser ? 'me' : ''}`}
                >
                  <div className="dc-lb-right">
                    <span className={`lb-rank-badge rank-${idx < 3 ? idx + 1 : 'other'} tabular-nums`}>
                      {idx + 1}
                    </span>
                    <div className="dc-lb-ident">
                      <span className="dc-lb-name">
                        {entry.displayName}
                        {entry.isCurrentUser && <span className="lb-badge me">אתם</span>}
                        {entry.isSampleRival && <span className="lb-badge bot">יריב</span>}
                      </span>
                      <span className="dc-lb-handle" dir="ltr">
                        @{entry.username}
                      </span>
                    </div>
                  </div>
                  <div className="dc-lb-scores tabular-nums">
                    <strong>{(entry.dailyChallengeScore ?? 0).toLocaleString('he-IL')}</strong>
                    <span>{(entry.dailyChallengeDistance ?? 0).toLocaleString('he-IL')} מ׳</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <button
          type="button"
          id="daily-challenge-start-cta"
          className="btn-primary dc-start-cta"
          onClick={onStartRun}
        >
          <PlayIcon size={18} />
          <span>התחל אתגר יומי</span>
        </button>
      </div>
    </div>
  );
}

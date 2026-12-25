import { FormEvent, useEffect, useState } from 'react';
import { DuelTarget, FriendLeaderboardEntry, PlayerProfile } from '../game/types';
import { useModalMotionClass } from './AnimatedModal';
import {
  addFriendByQuery,
  fetchLeaderboard,
  getTodayDateKey,
  removeFriend,
} from '../services/profileService';
import {
  getLeagueForScore,
  getTimeUntilWeeklyReset,
  LEAGUE_TIERS,
} from '../services/rankService';
import { CalendarIcon, CrownIcon, FlameIcon, SwordsIcon, TrophyIcon, UsersIcon } from './Icons';

interface FriendsModalProps {
  profile: PlayerProfile;
  onProfileUpdated: (profile: PlayerProfile) => void;
  onStartDuel?: (target: DuelTarget) => void;
  onStartDailyChallenge?: () => void;
  onClose: () => void;
}

type LeaderboardTab = 'alltime' | 'weekly' | 'daily';

export function FriendsModal({
  profile,
  onProfileUpdated,
  onStartDuel,
  onStartDailyChallenge,
  onClose,
}: FriendsModalProps) {
  const [tab, setTab] = useState<LeaderboardTab>('alltime');
  const [entries, setEntries] = useState<FriendLeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [queryText, setQueryText] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadBoard = async () => {
    setLoading(true);
    try {
      const data = await fetchLeaderboard(profile);
      setEntries(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadBoard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile.uid, profile.highScore, profile.weeklyBestScore, profile.dailyChallengeScore, profile.friends.length]);

  const handleAddFriend = async (e: FormEvent) => {
    e.preventDefault();
    if (!queryText.trim() || submitting) return;
    setSubmitting(true);
    setFeedback(null);
    const result = await addFriendByQuery(profile, queryText);
    setSubmitting(false);
    if (result.ok) {
      onProfileUpdated(result.profile);
      setQueryText('');
      setFeedback({ kind: 'ok', text: result.message });
    } else {
      setFeedback({ kind: 'err', text: result.error });
    }
  };

  const handleRemove = async (uid: string) => {
    const next = await removeFriend(profile, uid);
    onProfileUpdated(next);
  };

  const myWeeklyScore = profile.weeklyBestScore ?? 0;
  const myLeague = getLeagueForScore(myWeeklyScore);
  const todayKey = getTodayDateKey();

  const sortedEntries = [...entries].sort((a, b) => {
    if (tab === 'weekly') {
      return (b.weeklyBestScore ?? 0) - (a.weeklyBestScore ?? 0) || b.highScore - a.highScore;
    }
    if (tab === 'daily') {
      const aScore = a.dailyChallengeDate === todayKey ? a.dailyChallengeScore ?? 0 : 0;
      const bScore = b.dailyChallengeDate === todayKey ? b.dailyChallengeScore ?? 0 : 0;
      return bScore - aScore || (b.dailyChallengeDistance ?? 0) - (a.dailyChallengeDistance ?? 0);
    }
    return b.highScore - a.highScore || b.bestDistance - a.bestDistance;
  });

  const friendRows = sortedEntries.filter((e) => !e.isSampleRival);
  const rivalRows = sortedEntries.filter((e) => e.isSampleRival);

  const renderCard = (entry: FriendLeaderboardEntry, rank: number) => {
    const scoreVal =
      tab === 'weekly'
        ? entry.weeklyBestScore ?? 0
        : tab === 'daily'
          ? entry.dailyChallengeDate === todayKey
            ? entry.dailyChallengeScore ?? 0
            : 0
          : entry.highScore;
    const distVal =
      tab === 'daily'
        ? entry.dailyChallengeDate === todayKey
          ? entry.dailyChallengeDistance ?? 0
          : 0
        : entry.bestDistance;
    const league = tab === 'weekly' ? getLeagueForScore(entry.weeklyBestScore ?? 0) : null;

    return (
      <div
        key={entry.uid}
        className={`lb-card ${entry.isCurrentUser ? 'me' : ''} ${entry.isSampleRival ? 'bot' : ''}`}
      >
        <div className="lb-card-right">
          <div className={`lb-rank-badge rank-${rank <= 3 ? rank : 'other'} tabular-nums`}>
            {rank}
          </div>
          <div className="lb-avatar-wrap">
            {entry.photoURL ? (
              <img src={entry.photoURL} alt={entry.displayName} className="lb-avatar" />
            ) : (
              <div className="lb-avatar-fallback">{entry.displayName.slice(0, 1)}</div>
            )}
          </div>
          <div className="lb-identity">
            <div className="lb-name-row">
              <span className="lb-display">{entry.displayName}</span>
              {entry.isCurrentUser && <span className="lb-badge me">אתם</span>}
              {entry.isSampleRival && <span className="lb-badge bot">יריב</span>}
              {entry.equippedTitle && (
                <span className="lb-badge title">{entry.equippedTitle}</span>
              )}
              {league && (
                <span
                  className="lb-badge league"
                  style={{ borderColor: league.color, color: league.color }}
                >
                  {league.name}
                </span>
              )}
            </div>
            <div className="lb-handle-row">
              <span className="lb-handle" dir="ltr">
                @{entry.username}
              </span>
            </div>
          </div>
        </div>

        <div className="lb-card-left">
          <div className="lb-score-block">
            <div className="lb-score-val tabular-nums">{scoreVal.toLocaleString()}</div>
            <div className="lb-dist-val tabular-nums">{distVal.toLocaleString()} מ׳</div>
          </div>
          {!entry.isCurrentUser && onStartDuel && (
            <button
              type="button"
              className="duel-btn"
              onClick={() => {
                onStartDuel({
                  uid: entry.uid,
                  username: entry.username,
                  displayName: entry.displayName,
                  targetScore: Math.max(120, scoreVal),
                  targetDistance: Math.max(100, distVal),
                });
                onClose();
              }}
              title="אתגר לדו-קרב"
            >
              <SwordsIcon size={14} />
              <span>דו-קרב</span>
            </button>
          )}
          {!entry.isCurrentUser && !entry.isSampleRival && (
            <button
              type="button"
              className="lb-remove-btn"
              onClick={() => void handleRemove(entry.uid)}
              title="הסר מהרשימה"
            >
              ✕
            </button>
          )}
        </div>
      </div>
    );
  };

  const motionClass = useModalMotionClass();
  return (
    <div className={`modal-backdrop ${motionClass}`} dir="rtl" onClick={onClose}>
      <div
        className="modal-card friends-modal arcade-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <h2>
              <span className="inline-icon">
                <TrophyIcon size={20} color="#FFB800" />
              </span>
              תחרויות וחברים
            </h2>
            <p className="modal-sub">
              הקוד שלך: <strong className="code-pill" dir="ltr">{profile.friendCode}</strong>
              {profile.isGuest && ' · התחברו עם Google לסנכרון חברים אמיתיים'}
            </p>
          </div>
          <button type="button" className="icon-close-btn" onClick={onClose} aria-label="סגור">
            ✕
          </button>
        </div>

        <div className="missions-tabs" role="tablist">
          <button
            type="button"
            className={`shop-tab ${tab === 'alltime' ? 'active' : ''}`}
            onClick={() => setTab('alltime')}
          >
            <UsersIcon size={15} />
            <span>שיאים וחברים</span>
          </button>
          <button
            type="button"
            className={`shop-tab ${tab === 'weekly' ? 'active' : ''}`}
            onClick={() => setTab('weekly')}
          >
            <CrownIcon size={15} />
            <span>טורניר שבועי</span>
          </button>
          <button
            type="button"
            className={`shop-tab ${tab === 'daily' ? 'active' : ''}`}
            onClick={() => setTab('daily')}
          >
            <CalendarIcon size={15} />
            <span>האתגר היומי</span>
          </button>
        </div>

        {tab === 'weekly' && (
          <div className="league-banner-card">
            <div className="league-banner-top">
              <div>
                <div className="league-label">הליגה שלך השבוע</div>
                <div className="league-title" style={{ color: myLeague.color }}>
                  {myLeague.name}
                </div>
              </div>
              <div className="league-meta">
                <div className="league-score tabular-nums">
                  שיא שבועי: {myWeeklyScore.toLocaleString()}
                </div>
                <div className="league-timer">מתאפס בעוד {getTimeUntilWeeklyReset()}</div>
              </div>
            </div>
            <div className="league-tiers-strip">
              {LEAGUE_TIERS.map((tier) => (
                <div
                  key={tier.id}
                  className={`league-pip ${myLeague.id === tier.id ? 'active' : ''}`}
                  style={{ borderColor: tier.color }}
                >
                  <span className="league-pip-name" style={{ color: tier.color }}>
                    {tier.name.replace('ליגת ', '')}
                  </span>
                  <span className="league-pip-min tabular-nums">{tier.minScore}+</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'daily' && (
          <div className="daily-challenge-banner">
            <div>
              <div className="daily-banner-title">
                <FlameIcon size={16} color="#FFB800" />
                <span>מסלול זהה לכולם · {todayKey}</span>
              </div>
              <p className="daily-banner-sub">
                ארד 300מ׳ (+50🪙) · כסף 600מ׳ (+75🪙) · זהב 1,000מ׳ (+100🪙)
              </p>
            </div>
            {onStartDailyChallenge && (
              <button
                type="button"
                className="primary-btn small"
                onClick={() => {
                  onStartDailyChallenge();
                  onClose();
                }}
              >
                שחק אתגר יומי
              </button>
            )}
          </div>
        )}

        <form className="friend-add-form" onSubmit={(e) => void handleAddFriend(e)}>
          <input
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="הקלידו @username או קוד LR-XXXX"
            className="text-input dark-input"
          />
          <button type="submit" className="primary-btn small" disabled={submitting}>
            {submitting ? 'מחפש...' : 'הוסף חבר'}
          </button>
        </form>

        {feedback && (
          <div className={`feedback-banner ${feedback.kind}`}>{feedback.text}</div>
        )}

        <div className="leaderboard-list">
          {loading ? (
            <div className="empty-state">טוען טבלת שיאים...</div>
          ) : (
            <>
              <div className="lb-section-label">הדירוג שלך והחברים</div>
              {friendRows.map((entry) => {
                const overallRank = sortedEntries.findIndex((e) => e.uid === entry.uid) + 1;
                return renderCard(entry, overallRank);
              })}

              {rivalRows.length > 0 && (
                <>
                  <div className="lb-section-label">יריבי המזח (לדו-קרב והשוואה)</div>
                  {rivalRows.map((entry) => {
                    const overallRank = sortedEntries.findIndex((e) => e.uid === entry.uid) + 1;
                    return renderCard(entry, overallRank);
                  })}
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

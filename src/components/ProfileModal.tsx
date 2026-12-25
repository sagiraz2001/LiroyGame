import { FormEvent, useEffect, useState } from 'react';
import { DeathHazardKind, PlayerProfile } from '../game/types';
import { useModalMotionClass } from './AnimatedModal';
import { ACHIEVEMENTS, getUnlockedProfileTitles } from '../services/achievementsService';
import {
  cleanUsernameDisplay,
  equipProfileTitle,
  fetchGlobalAllTimeRank,
  GlobalRankSummary,
  updateUsername,
  validateUsername,
} from '../services/profileService';
import { getRankInfo } from '../services/rankService';
import {
  ChartIcon,
  CheckIcon,
  CopyIcon,
  CrownIcon,
  GoogleGIcon,
  LockIcon,
  LogoutIcon,
  TrophyIcon,
  UserIcon,
} from './Icons';

interface ProfileModalProps {
  profile: PlayerProfile;
  equippedSkinDataUrl?: string | null;
  authNotice?: string | null;
  onProfileUpdated: (profile: PlayerProfile) => void;
  onSignInGoogle: () => void;
  onSignOut: () => void;
  onClose: () => void;
}

const HAZARD_LABELS: Record<DeathHazardKind, string> = {
  low: 'מכשול נמוך (קפיצה)',
  high: 'מכשול עילי (החלקה)',
  full: 'חסימה מלאה (מעבר נתיב)',
  seagull: 'השחף הגנב',
};

export function ProfileModal({
  profile,
  equippedSkinDataUrl,
  authNotice,
  onProfileUpdated,
  onSignInGoogle,
  onSignOut,
  onClose,
}: ProfileModalProps) {
  const [tab, setTab] = useState<'profile' | 'stats'>('profile');
  const [username, setUsername] = useState(profile.username);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [message, setMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [globalRank, setGlobalRank] = useState<GlobalRankSummary | null>(null);
  const [rankLoading, setRankLoading] = useState(false);

  const rank = getRankInfo(profile.xp ?? 0);
  const unlockedTitles = getUnlockedProfileTitles(profile);
  const lockedTitleSamples = ACHIEVEMENTS.filter(
    (a) => !unlockedTitles.includes(a.profileTitle)
  ).slice(0, 3);

  useEffect(() => {
    if (tab !== 'stats') return;
    let active = true;
    setRankLoading(true);
    void fetchGlobalAllTimeRank(profile)
      .then((res) => {
        if (active) setGlobalRank(res);
      })
      .finally(() => {
        if (active) setRankLoading(false);
      });
    return () => {
      active = false;
    };
  }, [tab, profile]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = cleanUsernameDisplay(username);
    const check = validateUsername(cleaned);
    if (!check.valid) {
      setMessage({ kind: 'err', text: check.error ?? 'שם משתמש לא תקין' });
      return;
    }
    setSaving(true);
    setMessage(null);
    const res = await updateUsername(profile, cleaned);
    setSaving(false);
    if (res.ok) {
      onProfileUpdated(res.profile);
      setUsername(res.profile.username);
      setMessage({ kind: 'ok', text: 'שם המשתמש עודכן בהצלחה!' });
    } else {
      setMessage({ kind: 'err', text: res.error });
    }
  };

  const handleCopyFriendCode = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(profile.friendCode);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleEquipTitle = (title?: string) => {
    const next = equipProfileTitle(profile, title);
    onProfileUpdated(next);
  };

  const stats = profile.stats;
  const totalRuns = stats?.totalRuns ?? profile.runsCompleted ?? 0;
  const totalDist = stats?.totalDistance ?? profile.bestDistance;
  const avgDist = totalRuns > 0 ? Math.round(totalDist / totalRuns) : 0;

  let nemesisKind: DeathHazardKind | null = null;
  let nemesisCount = 0;
  if (stats?.deathsByObstacle) {
    (Object.keys(stats.deathsByObstacle) as DeathHazardKind[]).forEach((k) => {
      const c = stats.deathsByObstacle[k] ?? 0;
      if (c > nemesisCount) {
        nemesisCount = c;
        nemesisKind = k;
      }
    });
  }

  const motionClass = useModalMotionClass();
  const avatarSrc = profile.photoURL || equippedSkinDataUrl;
  const xpPct = Math.max(4, Math.min(100, Math.round(rank.progressRatio * 100)));

  return (
    <div className={`modal-backdrop ${motionClass}`} dir="rtl" role="dialog" aria-modal="true" aria-label="הפרופיל שלי" onClick={onClose}>
      <div
        className="modal-card profile-modal arcade-modal"
        id="profile-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header profile-clean-header">
          <div className="profile-header-title-wrap">
            <h2 className="modal-title">
              <UserIcon size={20} color="#00D4FF" />
              <span>הפרופיל שלי</span>
            </h2>
            <span className={`profile-sync-badge ${profile.isGuest ? 'guest' : 'synced'}`}>
              <span className="sync-dot" aria-hidden="true" />
              <span>{profile.isGuest ? 'מצב אורח' : 'מסונכרן לענן'}</span>
            </span>
          </div>
          {!profile.needsUsernameSetup && (
            <button
              type="button"
              id="close-profile-btn"
              className="icon-close-btn"
              onClick={onClose}
              aria-label="סגור"
            >
              ✕
            </button>
          )}
        </div>

        <div className="profile-segment-tabs" role="tablist">
          <button
            type="button"
            id="profile-tab-main"
            role="tab"
            aria-selected={tab === 'profile'}
            className={`profile-seg-tab ${tab === 'profile' ? 'active' : ''}`}
            onClick={() => setTab('profile')}
          >
            <UserIcon size={15} />
            <span>פרופיל ודרגה</span>
          </button>
          <button
            type="button"
            id="profile-tab-stats"
            role="tab"
            aria-selected={tab === 'stats'}
            className={`profile-seg-tab ${tab === 'stats' ? 'active' : ''}`}
            onClick={() => setTab('stats')}
          >
            <ChartIcon size={15} />
            <span>סטטיסטיקות</span>
          </button>
        </div>

        {tab === 'profile' ? (
          <div className="profile-scroll-body">
            {/* Hero Identity Card */}
            <div className="profile-hero-card">
              <div className="profile-hero-top">
                <div className="profile-avatar-wrap">
                  <div className="profile-avatar-ring-v2" style={{ borderColor: rank.badgeColor }}>
                    {avatarSrc ? (
                      <img
                        src={avatarSrc}
                        alt={profile.displayName}
                        className={`profile-avatar-v2 ${profile.photoURL ? '' : 'skin-portrait'}`}
                      />
                    ) : (
                      <div className="profile-avatar-placeholder-v2">
                        {profile.displayName.slice(0, 1)}
                      </div>
                    )}
                  </div>
                  <span
                    className="profile-rank-corner-badge tabular-nums"
                    style={{ backgroundColor: rank.badgeColor }}
                    title={`דרגה ${rank.tier}`}
                  >
                    {rank.tier}
                  </span>
                </div>

                <div className="profile-hero-ident">
                  <div className="profile-display-name-v2">{profile.displayName}</div>
                  <div className="profile-handle-line">
                    <span className="profile-handle-pill" dir="ltr">
                      @{profile.username}
                    </span>
                    {profile.equippedTitle && (
                      <span className="profile-title-pill">
                        <CrownIcon size={14} color="#FFB800" />
                        <span>{profile.equippedTitle}</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Separate Friend Code Bar with 1-tap Copy */}
              <div className="profile-friend-code-bar">
                <div className="friend-code-meta">
                  <span className="friend-code-lbl">קוד חבר להזמנה</span>
                  <strong className="friend-code-val tabular-nums" dir="ltr">
                    {profile.friendCode}
                  </strong>
                </div>
                <button
                  type="button"
                  id="copy-friend-code-btn"
                  className={`copy-code-btn ${copied ? 'copied' : ''}`}
                  onClick={() => void handleCopyFriendCode()}
                >
                  {copied ? (
                    <>
                      <CheckIcon size={14} />
                      <span>הועתק ✓</span>
                    </>
                  ) : (
                    <>
                      <CopyIcon size={14} />
                      <span>העתק</span>
                    </>
                  )}
                </button>
              </div>

              {/* Fixed Career Rank & XP Bar */}
              <div className="profile-xp-box">
                <div className="profile-xp-head">
                  <span className="profile-rank-title" style={{ color: rank.badgeColor }}>
                    דרגה {rank.tier} · {rank.title}
                  </span>
                  <span className="profile-xp-ratio tabular-nums" dir="ltr" id="profile-xp-ratio">
                    {rank.nextXp
                      ? `${rank.xp.toLocaleString('en-US')} / ${rank.nextXp.toLocaleString('en-US')} XP`
                      : `${rank.xp.toLocaleString('en-US')} XP (MAX)`}
                  </span>
                </div>
                <div className="profile-xp-track" role="progressbar" aria-valuenow={xpPct} aria-valuemin={0} aria-valuemax={100}>
                  <div className="profile-xp-fill" style={{ width: `${xpPct}%` }} />
                </div>
              </div>
            </div>

            {/* Uniform Profile Title Selector Grid */}
            <div className="profile-section-card">
              <div className="profile-section-title">תואר פרופיל פעיל</div>
              <div className="profile-titles-grid">
                <button
                  type="button"
                  className={`profile-title-chip ${!profile.equippedTitle ? 'selected' : ''}`}
                  onClick={() => handleEquipTitle(undefined)}
                >
                  <span>ללא תואר</span>
                </button>
                {unlockedTitles.map((t) => (
                  <button
                    key={t}
                    type="button"
                    className={`profile-title-chip ${profile.equippedTitle === t ? 'selected' : ''}`}
                    onClick={() => handleEquipTitle(t)}
                  >
                    <CrownIcon size={13} color={profile.equippedTitle === t ? '#0B0F17' : '#FFB800'} />
                    <span>{t}</span>
                  </button>
                ))}
                {lockedTitleSamples.map((ach) => (
                  <button
                    key={ach.id}
                    type="button"
                    disabled
                    className="profile-title-chip locked"
                    title={`ייפתח בהשלמת הישג זהב: ${ach.title}`}
                  >
                    <LockIcon size={12} />
                    <span>{ach.profileTitle}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Unified Username Input Group */}
            <form className="profile-section-card username-form-v2" onSubmit={(e) => void handleSave(e)}>
              <label className="profile-section-title" htmlFor="username-input">
                שם משתמש ציבורי
              </label>
              <div className="username-group-v2">
                <div className="username-field-wrap" dir="ltr">
                  <span className="username-at-prefix" aria-hidden="true">
                    @
                  </span>
                  <input
                    id="username-input"
                    type="text"
                    dir="ltr"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    maxLength={16}
                    placeholder="leroy_king"
                    className="username-input-v2"
                  />
                </div>
                <button type="submit" id="save-username-btn" className="username-save-btn" disabled={saving}>
                  {saving ? 'שומר...' : 'שמור'}
                </button>
              </div>
              <p className="username-helper-v2" id="username-helper-text">
                <span dir="ltr">3–16</span> תווים: אותיות באנגלית, מספרים או קו תחתון (_)
              </p>
            </form>

            {authNotice && <div className="feedback-banner err">{authNotice}</div>}
            {message && <div className={`feedback-banner ${message.kind}`}>{message.text}</div>}

            <div className="profile-actions-row">
              {profile.isGuest ? (
                <button
                  type="button"
                  id="profile-google-signin-btn"
                  className="google-btn full-width"
                  onClick={onSignInGoogle}
                >
                  <GoogleGIcon size={18} />
                  <span>התחבר עם Google</span>
                </button>
              ) : (
                <button
                  type="button"
                  id="profile-logout-btn"
                  className="profile-logout-ghost-btn"
                  onClick={onSignOut}
                >
                  <LogoutIcon size={16} />
                  <span>התנתק מחשבון Google</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="career-stats-panel">
            {/* Global All-Time Rank Hero Card */}
            <div
              className={`global-rank-hero-card ${globalRank?.isLeader ? 'leader' : ''}`}
              id="global-rank-card"
            >
              <div className="global-rank-top">
                <div className="global-rank-icon-box">
                  {globalRank?.isLeader ? (
                    <CrownIcon size={24} color="#FFB800" />
                  ) : (
                    <TrophyIcon size={24} color="#00D4FF" />
                  )}
                </div>
                <div className="global-rank-main">
                  <div className="global-rank-eyebrow">דירוג כללי עולמי (שיא כל הזמנים)</div>
                  {rankLoading && !globalRank ? (
                    <div className="global-rank-value">מחשב דירוג...</div>
                  ) : globalRank ? (
                    <div className="global-rank-value tabular-nums" id="global-rank-position">
                      מקום <span dir="ltr">#{globalRank.rank.toLocaleString('en-US')}</span> מתוך{' '}
                      {globalRank.totalPlayers.toLocaleString('he-IL')} שחקנים
                    </div>
                  ) : (
                    <div className="global-rank-value">לא זמין כרגע</div>
                  )}
                </div>
                {globalRank && (
                  <span className="global-rank-pct-badge tabular-nums" dir="ltr">
                    Top {globalRank.topPercent}%
                  </span>
                )}
              </div>

              {globalRank && (
                <div className="global-rank-sub">
                  {globalRank.isLeader ? (
                    <span className="global-rank-leader-msg">
                      אתה במקום ה-1! מלך המזח הבלתי מעורער
                    </span>
                  ) : (
                    <div className="global-rank-gaps tabular-nums">
                      {globalRank.nextRival && (
                        <span>
                          עוד <strong>{globalRank.nextRival.pointsNeeded.toLocaleString('he-IL')}</strong> נק׳ לעקוף את{' '}
                          <span dir="ltr">@{globalRank.nextRival.username}</span>
                        </span>
                      )}
                      {globalRank.leaderGap > 0 && (
                        <span>
                          פער ממקום #1: <strong>{globalRank.leaderGap.toLocaleString('he-IL')}</strong> נק׳
                        </span>
                      )}
                    </div>
                  )}

                  {globalRank.isGuestFallback && (
                    <div className="global-rank-note">
                      דירוג מקומי משוער · התחברו עם Google להשתתפות בדירוג העולמי החי
                    </div>
                  )}
                  {globalRank.isCachedOffline && !globalRank.isGuestFallback && (
                    <div className="global-rank-note">מוצג דירוג שמור אחרון (מצב אוף-ליין)</div>
                  )}
                </div>
              )}
            </div>

            <div className="stats-kpi-grid">
              <div className="stat-box">
                <div className="stat-val tabular-nums">{totalRuns.toLocaleString('he-IL')}</div>
                <div className="stat-lbl">ריצות</div>
              </div>
              <div className="stat-box">
                <div className="stat-val tabular-nums">{(totalDist / 1000).toFixed(2)} ק״מ</div>
                <div className="stat-lbl">סה״כ מרחק ({totalDist.toLocaleString('he-IL')} מ׳)</div>
              </div>
              <div className="stat-box">
                <div className="stat-val tabular-nums">{avgDist.toLocaleString('he-IL')} מ׳</div>
                <div className="stat-lbl">ממוצע לריצה</div>
              </div>
              <div className="stat-box">
                <div className="stat-val tabular-nums">{profile.highScore.toLocaleString('he-IL')}</div>
                <div className="stat-lbl">שיא ניקוד</div>
              </div>
            </div>

            {nemesisKind && nemesisCount > 0 && (
              <div className="nemesis-card">
                <span className="nemesis-label">המכשול שהכי מפיל אותך</span>
                <strong className="nemesis-value">
                  {HAZARD_LABELS[nemesisKind]} · {nemesisCount} פעמים
                </strong>
              </div>
            )}

            <div className="career-detail-grid">
              <div className="career-row">
                <span>קערות חומוס שנוגבו</span>
                <strong className="tabular-nums">{(stats?.totalHummus ?? profile.totalHummus ?? 0).toLocaleString('he-IL')}</strong>
              </div>
              <div className="career-row">
                <span>בננות שנאכלו</span>
                <strong className="tabular-nums">{(stats?.totalBananas ?? 0).toLocaleString('he-IL')}</strong>
              </div>
              <div className="career-row">
                <span>דגים שנתפסו באוויר</span>
                <strong className="tabular-nums">{(stats?.totalFish ?? profile.totalFish ?? 0).toLocaleString('he-IL')}</strong>
              </div>
              <div className="career-row">
                <span>חצילים</span>
                <strong className="tabular-nums">{(stats?.totalEggplants ?? 0).toLocaleString('he-IL')}</strong>
              </div>
              <div className="career-row">
                <span>פחיות שעועית</span>
                <strong className="tabular-nums">{(stats?.totalBeans ?? 0).toLocaleString('he-IL')}</strong>
              </div>
              <div className="career-row">
                <span>מטבעות שנאספו בקריירה</span>
                <strong className="tabular-nums">{(stats?.totalCoinsEarned ?? 0).toLocaleString('he-IL')}</strong>
              </div>
              <div className="career-row">
                <span>התחמקויות ברגע האחרון</span>
                <strong className="tabular-nums">{(stats?.totalNearMisses ?? 0).toLocaleString('he-IL')}</strong>
              </div>
              <div className="career-row">
                <span>מצבי טירוף חומוס</span>
                <strong className="tabular-nums">{(stats?.totalFever ?? 0).toLocaleString('he-IL')}</strong>
              </div>
              <div className="career-row">
                <span>מתקפות שחף ששרדת</span>
                <strong className="tabular-nums">{(stats?.seagullsSurvived ?? 0).toLocaleString('he-IL')}</strong>
              </div>
              <div className="career-row">
                <span>דו-קרב (נצחונות / משחקים)</span>
                <strong className="tabular-nums">
                  {(stats?.duelsWon ?? 0).toLocaleString('he-IL')} / {(stats?.duelsPlayed ?? 0).toLocaleString('he-IL')}
                </strong>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

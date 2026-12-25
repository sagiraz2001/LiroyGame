import { FormEvent, useState } from 'react';
import { DeathHazardKind, PlayerProfile } from '../game/types';
import { getUnlockedProfileTitles } from '../services/achievementsService';
import {
  cleanUsernameDisplay,
  equipProfileTitle,
  updateUsername,
  validateUsername,
} from '../services/profileService';
import { getRankInfo } from '../services/rankService';
import { ChartIcon, CrownIcon, GoogleGIcon, UserIcon } from './Icons';

interface ProfileModalProps {
  profile: PlayerProfile;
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
  authNotice,
  onProfileUpdated,
  onSignInGoogle,
  onSignOut,
  onClose,
}: ProfileModalProps) {
  const [tab, setTab] = useState<'profile' | 'stats'>('profile');
  const [username, setUsername] = useState(profile.username);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const rank = getRankInfo(profile.xp ?? 0);
  const unlockedTitles = getUnlockedProfileTitles(profile);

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

  return (
    <div className="modal-backdrop" dir="rtl" onClick={onClose}>
      <div
        className="modal-card profile-modal arcade-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <h2>
              <span className="inline-icon">
                <UserIcon size={20} color="#00D4FF" />
              </span>
              הפרופיל של לירוי
            </h2>
            <p className="modal-sub">
              {profile.isGuest
                ? 'חשבון אורח מקומי — התחברו עם Google לשמירה בענן'
                : 'מחובר עם Google · כל השיאים והפריטים מסונכרנים'}
            </p>
          </div>
          {!profile.needsUsernameSetup && (
            <button type="button" className="icon-close-btn" onClick={onClose} aria-label="סגור">
              ✕
            </button>
          )}
        </div>

        <div className="missions-tabs" role="tablist">
          <button
            type="button"
            className={`shop-tab ${tab === 'profile' ? 'active' : ''}`}
            onClick={() => setTab('profile')}
          >
            <UserIcon size={15} />
            <span>פרופיל ודרגה</span>
          </button>
          <button
            type="button"
            className={`shop-tab ${tab === 'stats' ? 'active' : ''}`}
            onClick={() => setTab('stats')}
          >
            <ChartIcon size={15} />
            <span>סטטיסטיקות</span>
          </button>
        </div>

        {tab === 'profile' ? (
          <>
            <div className="profile-identity-card">
              <div className="profile-avatar-ring">
                {profile.photoURL ? (
                  <img src={profile.photoURL} alt={profile.displayName} className="profile-avatar" />
                ) : (
                  <div className="profile-avatar-placeholder">{profile.displayName.slice(0, 1)}</div>
                )}
              </div>
              <div className="profile-display-name">{profile.displayName}</div>
              <div className="profile-handle-row">
                <span className="profile-handle-badge" dir="ltr">
                  @{profile.username}
                </span>
                {profile.equippedTitle && (
                  <span className="profile-title-badge">
                    <CrownIcon size={12} color="#FFB800" />
                    {profile.equippedTitle}
                  </span>
                )}
                <span className="code-pill" dir="ltr">
                  {profile.friendCode}
                </span>
              </div>

              <div className="rank-progress-box">
                <div className="rank-progress-head">
                  <span className="rank-tier-label" style={{ color: rank.badgeColor }}>
                    דרגה {rank.tier} · {rank.title}
                  </span>
                  <span className="rank-xp-label tabular-nums">
                    {rank.xp.toLocaleString()} {rank.nextXp ? `/ ${rank.nextXp.toLocaleString()} XP` : 'XP (מקס׳)'}
                  </span>
                </div>
                <div className="mission-bar-wrap">
                  <div
                    className="mission-bar-fill aqua"
                    style={{ width: `${Math.round(rank.progressRatio * 100)}%` }}
                  />
                </div>
              </div>
            </div>

            {unlockedTitles.length > 0 && (
              <div className="profile-titles-section">
                <div className="input-label">תואר פרופיל פעיל</div>
                <div className="titles-chip-row">
                  <button
                    type="button"
                    className={`title-chip ${!profile.equippedTitle ? 'active' : ''}`}
                    onClick={() => handleEquipTitle(undefined)}
                  >
                    ללא תואר
                  </button>
                  {unlockedTitles.map((t) => (
                    <button
                      key={t}
                      type="button"
                      className={`title-chip ${profile.equippedTitle === t ? 'active' : ''}`}
                      onClick={() => handleEquipTitle(t)}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <form className="username-form" onSubmit={(e) => void handleSave(e)}>
              <label className="input-label" htmlFor="username-input">
                שם משתמש ציבורי (@handle)
              </label>
              <div className="username-input-row">
                <input
                  id="username-input"
                  type="text"
                  dir="ltr"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  maxLength={16}
                  placeholder="leroy_king"
                  className="text-input dark-input"
                />
                <button type="submit" className="primary-btn small" disabled={saving}>
                  {saving ? 'שומר...' : 'שמור שם'}
                </button>
              </div>
              <p className="input-hint">3–16 תווים: אותיות באנגלית, מספרים או קו תחתון (_)</p>
            </form>

            {authNotice && <div className="feedback-banner err">{authNotice}</div>}
            {message && <div className={`feedback-banner ${message.kind}`}>{message.text}</div>}

            <div className="profile-actions-row">
              {profile.isGuest ? (
                <button
                  type="button"
                  className="google-btn full-width"
                  onClick={onSignInGoogle}
                >
                  <GoogleGIcon size={18} />
                  <span>התחבר עם Google</span>
                </button>
              ) : (
                <button type="button" className="danger-outline-btn full-width" onClick={onSignOut}>
                  התנתק מחשבון Google
                </button>
              )}
            </div>
          </>
        ) : (
          <div className="career-stats-panel">
            <div className="stats-kpi-grid">
              <div className="stat-box">
                <div className="stat-val tabular-nums">{totalRuns.toLocaleString()}</div>
                <div className="stat-lbl">ריצות</div>
              </div>
              <div className="stat-box">
                <div className="stat-val tabular-nums">{(totalDist / 1000).toFixed(2)} ק״מ</div>
                <div className="stat-lbl">סה״כ מרחק ({totalDist.toLocaleString()}מ׳)</div>
              </div>
              <div className="stat-box">
                <div className="stat-val tabular-nums">{avgDist.toLocaleString()} מ׳</div>
                <div className="stat-lbl">ממוצע לריצה</div>
              </div>
              <div className="stat-box">
                <div className="stat-val tabular-nums">{profile.highScore.toLocaleString()}</div>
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
                <strong className="tabular-nums">{(stats?.totalHummus ?? profile.totalHummus ?? 0).toLocaleString()}</strong>
              </div>
              <div className="career-row">
                <span>בננות שנאכלו</span>
                <strong className="tabular-nums">{(stats?.totalBananas ?? 0).toLocaleString()}</strong>
              </div>
              <div className="career-row">
                <span>דגים שנתפסו באוויר</span>
                <strong className="tabular-nums">{(stats?.totalFish ?? profile.totalFish ?? 0).toLocaleString()}</strong>
              </div>
              <div className="career-row">
                <span>חצילים</span>
                <strong className="tabular-nums">{(stats?.totalEggplants ?? 0).toLocaleString()}</strong>
              </div>
              <div className="career-row">
                <span>פחיות שעועית</span>
                <strong className="tabular-nums">{(stats?.totalBeans ?? 0).toLocaleString()}</strong>
              </div>
              <div className="career-row">
                <span>מטבעות שנאספו בקריירה</span>
                <strong className="tabular-nums">{(stats?.totalCoinsEarned ?? 0).toLocaleString()}</strong>
              </div>
              <div className="career-row">
                <span>התחמקויות ברגע האחרון</span>
                <strong className="tabular-nums">{(stats?.totalNearMisses ?? 0).toLocaleString()}</strong>
              </div>
              <div className="career-row">
                <span>מצבי טירוף חומוס</span>
                <strong className="tabular-nums">{(stats?.totalFever ?? 0).toLocaleString()}</strong>
              </div>
              <div className="career-row">
                <span>מתקפות שחף ששרדת</span>
                <strong className="tabular-nums">{(stats?.seagullsSurvived ?? 0).toLocaleString()}</strong>
              </div>
              <div className="career-row">
                <span>דו-קרב (נצחונות / משחקים)</span>
                <strong className="tabular-nums">
                  {(stats?.duelsWon ?? 0).toLocaleString()} / {(stats?.duelsPlayed ?? 0).toLocaleString()}
                </strong>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

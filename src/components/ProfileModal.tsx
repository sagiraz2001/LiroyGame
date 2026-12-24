import { FormEvent, useEffect, useState } from 'react';
import { PlayerProfile } from '../game/types';
import { updateUsername } from '../services/profileService';
import { GoogleGIcon } from './Icons';

interface ProfileModalProps {
  profile: PlayerProfile;
  authNotice: string | null;
  onProfileChange: (profile: PlayerProfile) => void;
  onGoogleSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onClose: () => void;
}

export function ProfileModal({
  profile,
  authNotice,
  onProfileChange,
  onGoogleSignIn,
  onSignOut,
  onClose,
}: ProfileModalProps) {
  const [handleInput, setHandleInput] = useState(profile.username);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    setHandleInput(profile.username);
  }, [profile.username]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    const res = await updateUsername(profile, handleInput);
    setSaving(false);
    if (res.ok) {
      onProfileChange(res.profile);
      setHandleInput(res.profile.username);
      setFeedback({
        kind: 'success',
        text: `שם המשתמש נשמר: @${res.profile.username}!`,
      });
    } else {
      setFeedback({ kind: 'error', text: res.error });
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="פרופיל והתחברות">
      <div className="modal-card" id="profile-modal">
        <div className="modal-header-row">
          <h2 className="modal-title">👤 הפרופיל של לירוי</h2>
          <button
            type="button"
            id="close-profile-btn"
            className="close-btn"
            onClick={onClose}
            aria-label="סגור פרופיל"
          >
            ✕
          </button>
        </div>

        {profile.needsUsernameSetup && (
          <div className="status-banner info" id="first-login-banner">
            ברוך הבא! בחרו שם משתמש ייחודי שיוצג לחברים בלוח השיאים 🎉
          </div>
        )}

        <div className="profile-hero">
          <div className="profile-avatar-ring">
            <div className="profile-avatar-circle">
              {profile.photoURL ? (
                <img src={profile.photoURL} alt="" />
              ) : (
                (profile.username[0] ?? 'ל').toUpperCase()
              )}
            </div>
          </div>
          <div className="profile-identity-title">{profile.displayName}</div>
          <div className="profile-identity-handle">
            <span dir="ltr" className="bidi-handle">
              @{profile.username}
            </span>
          </div>
          <div className="profile-identity-sub">
            {profile.isGuest
              ? 'שמור מקומית · התחבר עם Google לסנכרון ענן'
              : `☁️ מחובר לענן (${profile.email ?? 'Firebase'})`}
          </div>
        </div>

        <div className="stats-row" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
          <div className="stat-box">
            <span className="stat-label">שיא</span>
            <span className="stat-value">{profile.highScore.toLocaleString('he-IL')}</span>
          </div>
          <div className="stat-box">
            <span className="stat-label">מרחק שיא</span>
            <span className="stat-value">{profile.bestDistance} מ׳</span>
          </div>
          <div className="stat-box coins">
            <span className="stat-label">מטבעות</span>
            <span className="stat-value">{profile.coinsBalance}</span>
          </div>
        </div>

        <form onSubmit={handleSave} className="profile-username-form">
          <label htmlFor="username-input" className="profile-field-label">
            שם משתמש ציבורי (אנגלית/מספרים, <bdi dir="ltr">3–16</bdi> תווים):
          </label>
          <div className="profile-form">
            <input
              id="username-input"
              type="text"
              className="profile-input"
              value={handleInput}
              onChange={(e) => setHandleInput(e.target.value)}
              placeholder="LiroyKing"
              dir="ltr"
              autoCapitalize="none"
              autoCorrect="off"
            />
            <button
              type="submit"
              id="save-username-btn"
              className="btn-dock accent-sky compact-btn"
              disabled={saving}
            >
              {saving ? 'שומר...' : 'שמור'}
            </button>
          </div>
        </form>

        {feedback && <div className={`status-banner ${feedback.kind}`}>{feedback.text}</div>}
        {authNotice && <div className="status-banner info">{authNotice}</div>}

        <div className="modal-actions" style={{ marginTop: 4 }}>
          {profile.isGuest ? (
            <button
              type="button"
              id="profile-google-btn"
              className="btn-google"
              style={{ width: '100%' }}
              onClick={() => void onGoogleSignIn()}
            >
              <GoogleGIcon />
              <span>התחבר עם Google וסנכרן לענן</span>
            </button>
          ) : (
            <button
              type="button"
              id="profile-signout-btn"
              className="btn-danger-soft"
              onClick={() => void onSignOut()}
            >
              התנתק מחשבון Google
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

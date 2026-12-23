import { FormEvent, useState } from 'react';
import { PlayerProfile } from '../game/types';
import { isFirebaseConfigured } from '../services/firebase';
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

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    const res = await updateUsername(profile, handleInput);
    setSaving(false);
    if (res.ok) {
      onProfileChange(res.profile);
      setHandleInput(res.profile.username);
      setFeedback({ kind: 'success', text: `שם המשתמש עודכן ל-@${res.profile.username}!` });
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

        <div className="profile-hero">
          <div className="profile-avatar-lg">
            {profile.photoURL ? (
              <img src={profile.photoURL} alt="" />
            ) : (
              (profile.username[0] ?? 'ל').toUpperCase()
            )}
          </div>
          <div style={{ fontWeight: 900, fontSize: '1.05rem', color: 'var(--ink-navy)' }}>
            {profile.displayName}
          </div>
          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#0369a1' }}>
            {profile.isGuest ? 'מצב אורח (שמור מקומית במכשיר)' : profile.email ?? 'מחובר ל-Google Cloud'}
          </div>
        </div>

        <div className="stats-row" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
          <div className="stat-box">
            <span className="stat-label">שיא</span>
            <span className="stat-value">{profile.highScore.toLocaleString('he-IL')}</span>
          </div>
          <div className="stat-box">
            <span className="stat-label">מרחק שיא</span>
            <span className="stat-value">{profile.bestDistance}m</span>
          </div>
          <div className="stat-box coins">
            <span className="stat-label">מטבעות</span>
            <span className="stat-value">{profile.coinsBalance}</span>
          </div>
        </div>

        <form onSubmit={handleSave} style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <label htmlFor="username-input" className="profile-field-label">
            שם משתמש ציבורי (אנגלית/מספרים, <bdi dir="ltr">3–16</bdi> תווים):
          </label>
          <div style={{ display: 'flex', gap: 6 }}>
            <input
              id="username-input"
              type="text"
              className="text-input"
              value={handleInput}
              onChange={(e) => setHandleInput(e.target.value)}
              placeholder="liroy_king"
              style={{ direction: 'ltr' }}
              autoCapitalize="none"
              autoCorrect="off"
            />
            <button type="submit" id="save-username-btn" className="btn-dock accent-sky" disabled={saving}>
              {saving ? 'שומר...' : 'שמור'}
            </button>
          </div>
        </form>

        {feedback && <div className={`status-banner ${feedback.kind}`}>{feedback.text}</div>}
        {authNotice && <div className="status-banner info">{authNotice}</div>}

        {!isFirebaseConfigured && (
          <div className="status-banner info">
            הערה: חיבור Firebase (Google + Firestore) יופעל אוטומטית ברגע שיוגדרו משתני הסביבה{' '}
            <code dir="ltr" style={{ fontWeight: 900, direction: 'ltr', unicodeBidi: 'isolate' }}>
              VITE_FIREBASE_*
            </code>
            . בינתיים הכל נשמר מקומית בצורה חלקה!
          </div>
        )}

        <div className="modal-actions" style={{ marginTop: 2 }}>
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

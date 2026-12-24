import { PlayerProfile } from '../game/types';
import { GoogleGIcon, MusicOffIcon, MusicOnIcon, PlayIcon, SoundOffIcon, SoundOnIcon } from './Icons';

interface StartScreenProps {
  coinDataUrl: string;
  profile: PlayerProfile;
  muted: boolean;
  musicMuted: boolean;
  hasClaimableMissions: boolean;
  canClaimDaily: boolean;
  pendingChests: number;
  showInstallHint: boolean;
  installHintText: string;
  onTriggerInstall: () => void;
  onDismissInstallHint: () => void;
  onStart: () => void;
  onReplayTutorial: () => void;
  onOpenShop: () => void;
  onOpenFriends: () => void;
  onOpenMissions: () => void;
  onOpenDailyReward: () => void;
  onOpenChest: () => void;
  onOpenProfile: () => void;
  onGoogleSignIn: () => Promise<void>;
  onToggleMute: () => void;
  onToggleMusicMute: () => void;
}

export function StartScreen({
  coinDataUrl,
  profile,
  muted,
  musicMuted,
  hasClaimableMissions,
  canClaimDaily,
  pendingChests,
  showInstallHint,
  installHintText,
  onTriggerInstall,
  onDismissInstallHint,
  onStart,
  onReplayTutorial,
  onOpenShop,
  onOpenFriends,
  onOpenMissions,
  onOpenDailyReward,
  onOpenChest,
  onOpenProfile,
  onGoogleSignIn,
  onToggleMute,
  onToggleMusicMute,
}: StartScreenProps) {
  const hasRewardReady = pendingChests > 0 || canClaimDaily;

  return (
    <section className="start-screen live-stage" aria-label="מסך פתיחה">
      <div className="start-top-cluster">
        <div className="start-topbar">
          <div className="start-topbar-start">
            <button
              type="button"
              id="open-profile-btn"
              className="profile-chip"
              onClick={onOpenProfile}
              aria-label="פרופיל ושם משתמש"
            >
              <span className="profile-chip-avatar">
                {profile.photoURL ? (
                  <img src={profile.photoURL} alt="" />
                ) : (
                  (profile.username[0] ?? 'ל').toUpperCase()
                )}
              </span>
              {!profile.isGuest && (
                <span className="profile-cloud-dot" aria-hidden="true">
                  ☁️
                </span>
              )}
              <span className="profile-chip-label" dir="ltr">
                @{profile.username}
              </span>
            </button>

            {profile.isGuest && (
              <button
                type="button"
                id="start-google-btn"
                className="google-mini-pill"
                onClick={() => void onGoogleSignIn()}
                aria-label="התחבר עם Google"
              >
                <GoogleGIcon />
                <span>התחבר</span>
              </button>
            )}
          </div>

          <div className="start-topbar-end">
            <button
              type="button"
              id="start-wallet-btn"
              className="glass-pill wallet-pill"
              onClick={onOpenShop}
              aria-label={`יתרת מטבעות: ${profile.coinsBalance}`}
            >
              <img src={coinDataUrl} alt="" draggable={false} />
              <span>{profile.coinsBalance.toLocaleString('he-IL')}</span>
            </button>

            <button
              type="button"
              id="replay-tutorial-btn"
              className="icon-btn"
              onClick={onReplayTutorial}
              aria-label="הפעל הדרכה"
              title="הפעל הדרכה"
            >
              <span style={{ fontWeight: 900, fontSize: '0.95rem' }}>?</span>
            </button>

            <button
              type="button"
              id="start-music-btn"
              className={`icon-btn ${musicMuted ? 'muted' : ''}`}
              onClick={onToggleMusicMute}
              aria-label={musicMuted ? 'הפעל מוזיקה' : 'השתק מוזיקה'}
              title={musicMuted ? 'הפעל מוזיקה' : 'השתק מוזיקה'}
            >
              {musicMuted ? <MusicOffIcon /> : <MusicOnIcon />}
            </button>

            <button
              type="button"
              id="start-mute-btn"
              className={`icon-btn ${muted ? 'muted' : ''}`}
              onClick={onToggleMute}
              aria-label={muted ? 'הפעל צליל' : 'השתק צליל'}
              title={muted ? 'הפעל צליל' : 'השתק צליל'}
            >
              {muted ? <SoundOffIcon /> : <SoundOnIcon />}
            </button>
          </div>
        </div>

        {showInstallHint && (
          <div className="pwa-install-banner" id="pwa-install-banner" role="region" aria-label="התקן כאפליקציה">
            <button
              type="button"
              id="pwa-install-action-btn"
              className="pwa-install-main"
              onClick={onTriggerInstall}
            >
              <span>📲</span>
              <span>התקן כאפליקציה: {installHintText}</span>
            </button>
            <button
              type="button"
              id="pwa-install-dismiss-btn"
              className="pwa-install-close"
              onClick={onDismissInstallHint}
              aria-label="הסתר הצעת התקנה"
            >
              ✕
            </button>
          </div>
        )}

        <div className="hero-title-banner">
          <h1 className="game-title">לירוי ראן: מרוץ החומוס והדגים</h1>
          <div className="highscore-inline-chip" id="start-highscore">
            🏆 שיא: {profile.highScore.toLocaleString('he-IL')} · {profile.bestDistance} מ׳
          </div>
        </div>
      </div>

      {/* Bottom Thumb-Friendly Action Zone leaving live pier & Leroy unobstructed in the center */}
      <div className="start-bottom-zone">
        <button
          type="button"
          id="start-run-btn"
          className="btn-primary start-cta"
          onClick={onStart}
        >
          <PlayIcon />
          <span>התחל ריצה</span>
        </button>

        <div className="start-dock four-col">
          <button
            type="button"
            id="open-shop-btn"
            className="btn-dock accent-gold"
            onClick={onOpenShop}
          >
            <span aria-hidden="true">🛍️</span>
            <span>חנות</span>
          </button>

          <button
            type="button"
            id="open-missions-btn"
            className="btn-dock accent-violet"
            onClick={onOpenMissions}
          >
            <span aria-hidden="true">🎯</span>
            <span>משימות</span>
            {hasClaimableMissions && <span className="dock-notify-dot" aria-label="יש פרס לאיסוף" />}
          </button>

          <button
            type="button"
            id="open-friends-btn"
            className="btn-dock accent-sky"
            onClick={onOpenFriends}
          >
            <span aria-hidden="true">🏆</span>
            <span>חברים</span>
          </button>

          <button
            type="button"
            id={pendingChests > 0 ? 'open-chest-btn' : 'open-daily-btn'}
            className={`btn-dock ${pendingChests > 0 ? 'accent-gold' : 'accent-sky'}`}
            onClick={pendingChests > 0 ? onOpenChest : onOpenDailyReward}
          >
            <span aria-hidden="true">{pendingChests > 0 ? '🧰' : '🎁'}</span>
            <span>{pendingChests > 0 ? `תיבה (${pendingChests})` : 'יומי'}</span>
            {hasRewardReady && <span className="dock-notify-dot" />}
          </button>
        </div>

        <div className="controls-strip" aria-hidden="true">
          <span>📱 החלקה לצדדים • קפיצה • החלקה למטה</span>
          <span className="controls-desktop-only">•</span>
          <span className="controls-desktop-only">⌨️ חצים / WASD / רווח</span>
        </div>
      </div>
    </section>
  );
}

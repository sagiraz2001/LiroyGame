import { useState } from 'react';
import { COLLECTIBLE_META, COLLECTIBLE_ORDER, CollectibleKind, PlayerProfile } from '../game/types';
import { GoogleGIcon, MusicOffIcon, MusicOnIcon, PlayIcon, SoundOffIcon, SoundOnIcon } from './Icons';

interface StartScreenProps {
  splashUrl: string;
  coinDataUrl: string;
  itemDataUrls: Record<CollectibleKind, string>;
  profile: PlayerProfile;
  muted: boolean;
  musicMuted: boolean;
  hasClaimableMissions: boolean;
  showInstallHint: boolean;
  installHintText: string;
  onTriggerInstall: () => void;
  onDismissInstallHint: () => void;
  onStart: () => void;
  onOpenShop: () => void;
  onOpenFriends: () => void;
  onOpenMissions: () => void;
  onOpenProfile: () => void;
  onGoogleSignIn: () => Promise<void>;
  onToggleMute: () => void;
  onToggleMusicMute: () => void;
}

export function StartScreen({
  splashUrl,
  coinDataUrl,
  itemDataUrls,
  profile,
  muted,
  musicMuted,
  hasClaimableMissions,
  showInstallHint,
  installHintText,
  onTriggerInstall,
  onDismissInstallHint,
  onStart,
  onOpenShop,
  onOpenFriends,
  onOpenMissions,
  onOpenProfile,
  onGoogleSignIn,
  onToggleMute,
  onToggleMusicMute,
}: StartScreenProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <section className="start-screen" aria-label="מסך פתיחה">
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

      <div className="start-main">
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

        <div className="splash-wrap">
          <div className="splash-frame">
            {!imgError ? (
              <img
                src={splashUrl}
                alt="לירוי בסירת דייג עם חומוס, בננות, שעועית ודג חציל"
                className="splash-img"
                width={310}
                height={213}
                onError={() => setImgError(true)}
              />
            ) : (
              <div className="splash-fallback">
                <span style={{ fontSize: '2.4rem' }} aria-hidden="true">
                  🎣
                </span>
                <span>לירוי ראן!</span>
              </div>
            )}
          </div>
          <div className="highscore-float-chip" id="start-highscore">
            🏆 שיא: {profile.highScore.toLocaleString('he-IL')}
          </div>
        </div>

        <div className="game-title-wrap">
          <h1 className="game-title">לירוי ראן: מרוץ החומוס והדגים</h1>
          <p className="game-subtitle">קופצים, מחליקים, מנגבים מכשולים ומפעילים טירוף חומוס!</p>
        </div>

        <div className="start-cta-group">
          <button
            type="button"
            id="start-run-btn"
            className="btn-primary start-cta"
            onClick={onStart}
          >
            <PlayIcon />
            <span>התחל לרוץ!</span>
          </button>

          <div className="start-dock three-col">
            <button
              type="button"
              id="open-shop-btn"
              className="btn-dock accent-gold"
              onClick={onOpenShop}
            >
              <span aria-hidden="true">🛍️</span>
              <span>החנות</span>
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
          </div>
        </div>

        <div className="legend-card" aria-label="מקרא פריטים">
          <div className="legend-grid">
            {COLLECTIBLE_ORDER.map((kind) => {
              const meta = COLLECTIBLE_META[kind];
              return (
                <div key={kind} className="legend-item">
                  <img
                    src={itemDataUrls[kind]}
                    alt={meta.label}
                    className="legend-icon"
                    draggable={false}
                  />
                  <span className="legend-name">{meta.label}</span>
                  <span className="legend-desc">{meta.shortDesc}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="controls-strip" aria-hidden="true">
        <span>📱 החלקה לצדדים • קפיצה • החלקה למטה</span>
        <span className="controls-desktop-only">•</span>
        <span className="controls-desktop-only">⌨️ חצים / WASD / רווח</span>
      </div>
    </section>
  );
}

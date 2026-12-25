import { FISH_MARKET_CONSUMABLES } from '../game/shopCatalog';
import { ConsumableId, PlayerProfile } from '../game/types';
import { getRankInfo } from '../services/rankService';
import { useModalMotionClass } from './AnimatedModal';
import {
  BagIcon,
  BoltIcon,
  CalendarIcon,
  ChestIcon,
  CrownIcon,
  FishIcon,
  FlameIcon,
  GiftIcon,
  GoogleGIcon,
  MusicOffIcon,
  MusicOnIcon,
  PlayIcon,
  RotatePhoneIcon,
  ShieldIcon,
  SoundOffIcon,
  SoundOnIcon,
  TargetIcon,
  TrophyIcon,
} from './Icons';

interface StartScreenProps {
  coinDataUrl: string;
  profile: PlayerProfile;
  muted: boolean;
  musicMuted: boolean;
  isLandscape: boolean;
  isOffline?: boolean;
  hasClaimableMissions: boolean;
  claimableMissionsCount?: number;
  canClaimDaily: boolean;
  pendingChests: number;
  showInstallHint: boolean;
  installHintText: string;
  onTriggerInstall: () => void;
  onDismissInstallHint: () => void;
  onStart: () => void;
  onStartDailyChallenge?: () => void;
  onReplayTutorial: () => void;
  onToggleOrientation: () => void;
  onOpenShop: () => void;
  onOpenFriends: () => void;
  onOpenMissions: () => void;
  onOpenDailyReward: () => void;
  onOpenChest: () => void;
  onOpenProfile: () => void;
  onGoogleSignIn: () => Promise<void>;
  onToggleMute: () => void;
  onToggleMusicMute: () => void;
  onToggleArmConsumable?: (id: ConsumableId) => void;
}

export function StartScreen({
  coinDataUrl,
  profile,
  muted,
  musicMuted,
  isLandscape,
  isOffline = false,
  hasClaimableMissions,
  claimableMissionsCount = 0,
  canClaimDaily,
  pendingChests,
  showInstallHint,
  installHintText,
  onTriggerInstall,
  onDismissInstallHint,
  onStart,
  onStartDailyChallenge,
  onReplayTutorial,
  onToggleOrientation,
  onOpenShop,
  onOpenFriends,
  onOpenMissions,
  onOpenDailyReward,
  onOpenChest,
  onOpenProfile,
  onGoogleSignIn,
  onToggleMute,
  onToggleMusicMute,
  onToggleArmConsumable,
}: StartScreenProps) {
  const motionClass = useModalMotionClass();
  const hasRewardReady = pendingChests > 0 || canClaimDaily;

  return (
    <section className={`start-screen live-stage ${motionClass === 'is-exiting' ? 'is-leaving' : ''}`} aria-label="מסך פתיחה">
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
              <span className="tabular-nums">{profile.coinsBalance.toLocaleString('he-IL')}</span>
            </button>

            <button
              type="button"
              id="start-fish-btn"
              className="glass-pill fish-wallet-pill"
              onClick={onOpenShop}
              aria-label={`יתרת דגים: ${profile.fishBalance ?? 0}`}
              style={{
                borderColor: 'rgba(0, 212, 255, 0.42)',
                color: '#7DD3FC',
                gap: 5,
              }}
            >
              <FishIcon size={15} color="#00D4FF" />
              <span className="tabular-nums">{(profile.fishBalance ?? 0).toLocaleString('he-IL')}</span>
            </button>

            <button
              type="button"
              id="toggle-orientation-btn"
              className={`icon-btn ${isLandscape ? 'active-accent' : ''}`}
              onClick={onToggleOrientation}
              aria-label={isLandscape ? 'מצב אורך' : 'מצב רוחב'}
              title={isLandscape ? 'סובב לאורך' : 'סובב לרוחב'}
            >
              <RotatePhoneIcon />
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

        {isOffline && (
          <div className="offline-pill" role="status">
            מצב אוף-ליין — הנתונים יסתנכרנו בחיבור הבא
          </div>
        )}

        <div className="hero-title-banner">
          <div className="hero-title-row">
            <h1 className="game-title">לירוי ראן</h1>
            <span className="hero-subtitle">מרוץ החומוס והדגים</span>
          </div>
          <div className="hero-chips-row">
            <div className="highscore-inline-chip" id="start-highscore">
              <TrophyIcon size={17} color="#FFB800" />
              <span className="tabular-nums">
                שיא: {profile.highScore.toLocaleString('he-IL')} · {profile.bestDistance} מ׳
              </span>
            </div>
            {(() => {
              const rank = getRankInfo(profile.xp ?? 0);
              const pct = Math.round(rank.progressRatio * 100);
              return (
                <button
                  type="button"
                  id="start-rank-chip"
                  className="rank-inline-chip"
                  onClick={onOpenProfile}
                  style={{ borderColor: rank.badgeColor }}
                >
                  <span className="rank-chip-top">
                    <CrownIcon size={15} color={rank.badgeColor} />
                    <span>
                      דרגה {rank.tier} · {rank.title}
                    </span>
                  </span>
                  <span className="rank-chip-xp-track" aria-hidden="true">
                    <span className="rank-chip-xp-fill" style={{ width: `${pct}%` }} />
                  </span>
                </button>
              );
            })()}
          </div>
        </div>
      </div>

      {/* Bottom Thumb-Friendly Action Zone leaving live pier & Leroy unobstructed in the center */}
      <div className="start-bottom-zone">
        {(() => {
          const ownedBoosts = FISH_MARKET_CONSUMABLES.filter(
            (b) => (profile.consumables?.[b.id] ?? 0) > 0
          );
          if (ownedBoosts.length === 0) return null;
          return (
            <div
              className="start-preruns-strip"
              id="start-preruns-strip"
              role="group"
              aria-label="בוסטים לריצה הבאה"
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'center',
                gap: 6,
                marginBottom: 8,
              }}
            >
              {ownedBoosts.map((b) => {
                const qty = profile.consumables?.[b.id] ?? 0;
                const armed = Boolean(profile.armedConsumables?.[b.id]);
                const icon =
                  b.id === 'boost_start_shield' ? (
                    <ShieldIcon size={13} color={armed ? '#0B0F17' : b.accentColor} />
                  ) : b.id === 'boost_x2_start' ? (
                    <FlameIcon size={13} color={armed ? '#0B0F17' : b.accentColor} />
                  ) : (
                    <BoltIcon size={13} color={armed ? '#0B0F17' : b.accentColor} />
                  );
                return (
                  <button
                    key={b.id}
                    type="button"
                    id={`arm-${b.id}`}
                    className={`prerun-chip ${armed ? 'armed' : ''}`}
                    onClick={() => onToggleArmConsumable?.(b.id)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: '5px 10px',
                      borderRadius: 999,
                      border: `1.5px solid ${armed ? b.accentColor : 'rgba(148,163,184,0.32)'}`,
                      background: armed ? b.accentColor : 'rgba(11, 15, 23, 0.84)',
                      color: armed ? '#0B0F17' : '#E2E8F0',
                      fontFamily: 'var(--font-main)',
                      fontSize: '0.73rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                    }}
                  >
                    {icon}
                    <span>{b.shortName}</span>
                    <span className="tabular-nums" dir="ltr" style={{ opacity: 0.85 }}>
                      x{qty}
                    </span>
                  </button>
                );
              })}
            </div>
          );
        })()}
        <div className="start-cta-row">
          <button
            type="button"
            id="start-run-btn"
            className="btn-primary start-cta"
            onClick={onStart}
          >
            <PlayIcon />
            <span>התחל ריצה</span>
          </button>

          {onStartDailyChallenge && (
            <button
              type="button"
              id="start-daily-challenge-btn"
              className="btn-daily-challenge"
              onClick={onStartDailyChallenge}
              title="אתגר יומי — מסלול זהה לכולם!"
            >
              <CalendarIcon size={17} color="#00D4FF" />
              <span>אתגר יומי</span>
            </button>
          )}
        </div>

        <div className="start-dock four-col">
          <button
            type="button"
            id="open-shop-btn"
            className="btn-dock accent-gold"
            onClick={onOpenShop}
          >
            <BagIcon />
            <span>חנות</span>
          </button>

          <button
            type="button"
            id="open-missions-btn"
            className="btn-dock accent-sky"
            onClick={onOpenMissions}
          >
            <TargetIcon />
            <span>משימות</span>
            {claimableMissionsCount > 0 ? (
              <span
                className="dock-notify-count tabular-nums"
                id="missions-claim-count"
                aria-label={`${claimableMissionsCount} פרסים לאיסוף`}
              >
                {claimableMissionsCount > 9 ? '9+' : claimableMissionsCount}
              </span>
            ) : (
              hasClaimableMissions && <span className="dock-notify-dot" aria-label="יש פרס לאיסוף" />
            )}
          </button>

          <button
            type="button"
            id="open-friends-btn"
            className="btn-dock accent-sky"
            onClick={onOpenFriends}
          >
            <TrophyIcon />
            <span>תחרויות</span>
          </button>

          <button
            type="button"
            id={pendingChests > 0 ? 'open-chest-btn' : 'open-daily-btn'}
            className={`btn-dock ${pendingChests > 0 ? 'accent-gold' : 'accent-sky'}`}
            onClick={pendingChests > 0 ? onOpenChest : onOpenDailyReward}
          >
            {pendingChests > 0 ? <ChestIcon /> : <GiftIcon />}
            <span>{pendingChests > 0 ? `תיבה (${pendingChests})` : 'יומי'}</span>
            {hasRewardReady && <span className="dock-notify-dot" />}
          </button>
        </div>

        <div className="controls-strip" aria-hidden="true">
          <span>החלקה לצדדים • קפיצה • החלקה למטה</span>
          <span className="controls-desktop-only">•</span>
          <span className="controls-desktop-only">חצים / WASD / רווח</span>
        </div>
      </div>
    </section>
  );
}

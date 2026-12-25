import { useEffect, useState } from 'react';
import { GameAssets } from '../game/assets';
import { SHOP_ITEMS } from '../game/shopCatalog';
import { COLLECTIBLE_META, COLLECTIBLE_ORDER, CollectibleKind, PlayerProfile, RunStats } from '../game/types';
import { getClosestMissionHint } from '../services/missionsService';
import { buildDuelWhatsAppHref } from '../utils/duelLink';
import { generateRecordCardPng, shareOrDownloadRecordCard } from '../utils/recordCard';
import { AnimatedPresence, useModalMotionClass } from './AnimatedModal';
import { ChartIcon, FishIcon, GoogleGIcon, WhatsAppIcon } from './Icons';

interface GameOverModalProps {
  stats: RunStats;
  profile: PlayerProfile;
  assets?: GameAssets;
  itemDataUrls: Record<CollectibleKind, string>;
  onReplay: () => void;
  onOpenShop: () => void;
  onOpenFriends: () => void;
  onOpenChest: () => void;
  onGoogleSignIn: () => Promise<void>;
  onHome: () => void;
}

const CONFETTI_COLORS = ['#facc15', '#22d3ee', '#f97316', '#a855f7', '#22c55e', '#ef4444'];

const CONFETTI_PIECES = Array.from({ length: 28 }, (_, i) => ({
  id: i,
  left: `${(i * 3.7) % 100}%`,
  color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
  delay: `${(i * 0.14) % 2.4}s`,
  duration: `${2.2 + (i % 5) * 0.42}s`,
}));

export function GameOverModal({
  stats,
  profile,
  assets,
  itemDataUrls,
  onReplay,
  onOpenShop,
  onOpenFriends,
  onOpenChest,
  onGoogleSignIn,
  onHome,
}: GameOverModalProps) {
  const [animScore, setAnimScore] = useState(0);
  const [animDist, setAnimDist] = useState(0);
  const [animCoins, setAnimCoins] = useState(0);
  const [cardBusy, setCardBusy] = useState(false);
  const [cardPreviewUrl, setCardPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    const start = performance.now();
    const duration = 520;
    let rafId = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setAnimScore(Math.round(stats.score * eased));
      setAnimDist(Math.round(stats.distance * eased));
      setAnimCoins(Math.round(stats.coinsEarned * eased));
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      }
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [stats.score, stats.distance, stats.coinsEarned]);

  const headline = stats.isNewHighScore
    ? 'וואו! שיא חדש על המזח!'
    : stats.distance >= 250
      ? 'איזו ריצה מטורפת!'
      : 'אוי, נשפך החומוס!';

  // Next Goal Progress Bar: cheapest locked Shop item or Music track
  const nextLocked = SHOP_ITEMS.filter(
    (item) => !item.isDefaultFree && !profile.ownedItems.includes(item.id) && item.price > 0
  ).sort((a, b) => a.price - b.price)[0];

  const goalPct = nextLocked
    ? Math.min(100, Math.round((profile.coinsBalance / nextLocked.price) * 100))
    : 100;
  const coinsNeeded = nextLocked ? Math.max(0, nextLocked.price - profile.coinsBalance) : 0;

  const shareText = `🏆 עשיתי ${stats.score.toLocaleString('he-IL')} נקודות (${stats.distance} מ׳) ב-"לירוי ראן: מרוץ החומוס והדגים"! חושבים שתצליחו לעבור אותי? בואו לרוץ:\nhttps://liroygame.razzsagi2001.workers.dev`;

  const motionClass = useModalMotionClass();
  return (
    <div className={`modal-backdrop ${motionClass}`} role="dialog" aria-modal="true" aria-label="סיום משחק">
      {stats.isNewHighScore && (
        <div className="confetti-layer" aria-hidden="true">
          {CONFETTI_PIECES.map((c) => (
            <span
              key={c.id}
              className="confetti-piece"
              style={{
                left: c.left,
                backgroundColor: c.color,
                animationDelay: c.delay,
                animationDuration: c.duration,
              }}
            />
          ))}
        </div>
      )}

      <div className="modal-card wide gameover-stagger" id="gameover-modal">
        {stats.isNewHighScore && (
          <div className="new-record-badge" id="new-record-badge">
            <span>שיא חדש!</span>
          </div>
        )}

        {stats.duelWon !== undefined && (
          <div className={`duel-result-pill ${stats.duelWon ? 'won' : 'lost'}`}>
            {stats.duelWon
              ? `ניצחת בדו-קרב מול ${stats.duelTargetName ?? 'היריב'}! (+60 XP)`
              : `הפסד בדו-קרב מול ${stats.duelTargetName ?? 'היריב'}`}
          </div>
        )}

        <h2 className="modal-title">{headline}</h2>
        <p className="modal-subtitle">
          {stats.obstaclesSmashed > 0
            ? `ניגבת ורמסת ${stats.obstaclesSmashed} מכשולים בדרך!`
            : 'בפעם הבאה נקפוץ גבוה יותר ונתפוס עוד דגים!'}
        </p>

        <div className="gameover-layout">
          <div className="gameover-main-col">
            <div className="stats-row">
              <div className="stat-box">
                <span className="stat-label">ניקוד סופי</span>
                <span className="stat-value tabular-nums" id="final-score">
                  {animScore.toLocaleString('he-IL')}
                </span>
              </div>
              <div className="stat-box">
                <span className="stat-label">מרחק</span>
                <span className="stat-value tabular-nums" id="final-distance" style={{ whiteSpace: 'nowrap', fontSize: '0.95rem' }}>
                  {animDist} מ׳
                </span>
              </div>
              <div className="stat-box">
                <span className="stat-label">שיא</span>
                <span className="stat-value tabular-nums" id="final-highscore">
                  {stats.highScore.toLocaleString('he-IL')}
                </span>
              </div>
              <div className="stat-box coins">
                <span className="stat-label">מטבעות</span>
                <span className="stat-value tabular-nums" id="final-coins" dir="ltr">
                  +{animCoins}
                </span>
              </div>
            </div>

            <div
              className="gameover-fish-pill"
              id="final-fish"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                margin: '6px auto 4px',
                padding: '5px 12px',
                borderRadius: 999,
                background: 'rgba(0, 212, 255, 0.12)',
                border: '1px solid rgba(0, 212, 255, 0.35)',
                color: '#7DD3FC',
                fontSize: '0.82rem',
                fontWeight: 800,
              }}
            >
              <FishIcon size={15} color="#00D4FF" />
              <span className="tabular-nums">+{stats.fishEarned ?? stats.counts.fish} דגים נאספו בריצה</span>
            </div>

            {(() => {
              const hint = getClosestMissionHint(profile);
              if (!hint) return null;
              return (
                <div className="mission-nudge-card">
                  <span>יעד קרוב: {hint}</span>
                </div>
              );
            })()}

            {nextLocked && (
              <button type="button" className="next-goal-card" id="next-goal-card" onClick={onOpenShop}>
                <div className="next-goal-head">
                  <span>
                    {nextLocked.badgeEmoji}{' '}
                    {coinsNeeded === 0
                      ? `אפשר לפתוח עכשיו: ${nextLocked.name}!`
                      : `עוד ${coinsNeeded} מטבעות לפתיחת ${nextLocked.name}`}
                  </span>
                  <span className="next-goal-pct">{goalPct}%</span>
                </div>
                <div className="next-goal-track">
                  <div className="next-goal-fill" style={{ width: `${goalPct}%` }} />
                </div>
              </button>
            )}

            {(profile.pendingChests ?? 0) > 0 && (
              <button
                type="button"
                id="gameover-chest-btn"
                className="btn-dock accent-gold"
                style={{ width: '100%', marginBottom: 10 }}
                onClick={onOpenChest}
              >
                <span>🧰</span>
                <span>יש לך קופסת חומוס לפתיחה! ({profile.pendingChests})</span>
              </button>
            )}

            <div className="summary-section" aria-label="סיכום איסופים">
              <div className="summary-heading">מה לירוי אסף בריצה הזאת:</div>
              <div className="summary-grid">
                {COLLECTIBLE_ORDER.map((kind) => (
                  <div key={kind} className="summary-item" id={`summary-${kind}`}>
                    <img src={itemDataUrls[kind]} alt={COLLECTIBLE_META[kind].label} draggable={false} />
                    <span className="summary-item-count">{stats.counts[kind]}</span>
                    <span className="summary-item-name">{COLLECTIBLE_META[kind].label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="modal-actions gameover-actions-col">
            <button type="button" id="play-again-btn" className="btn-primary" onClick={onReplay}>
              <span>שחק שוב!</span>
            </button>

            <a
              id="whatsapp-share-btn"
              className="btn-whatsapp"
              href={buildDuelWhatsAppHref(profile.username, stats.score, stats.distance)}
              target="_blank"
              rel="noopener noreferrer"
            >
              <WhatsAppIcon />
              <span>אתגר חבר בוואטסאפ</span>
            </a>

            {assets && (
              <button
                type="button"
                id="share-record-card-btn"
                className="btn-secondary"
                disabled={cardBusy}
                onClick={async () => {
                  setCardBusy(true);
                  try {
                    const { blob, dataUrl } = await generateRecordCardPng({
                      assets,
                      profile,
                      stats,
                    });
                    const res = await shareOrDownloadRecordCard(blob, dataUrl, shareText);
                    if (res === 'downloaded') {
                      setCardPreviewUrl(dataUrl);
                    }
                  } finally {
                    setCardBusy(false);
                  }
                }}
              >
                <ChartIcon size={17} color="#00D4FF" />
                <span>{cardBusy ? 'מייצר כרטיס...' : 'שתף כרטיס שיא'}</span>
              </button>
            )}

            <div className="start-dock">
              <button type="button" id="gameover-shop-btn" className="btn-dock accent-gold" onClick={onOpenShop}>
                <span>🛍️</span>
                <span>חנות</span>
              </button>
              <button type="button" id="gameover-friends-btn" className="btn-dock accent-sky" onClick={onOpenFriends}>
                <span>🏆</span>
                <span>חברים</span>
              </button>
            </div>

            {profile.isGuest && (
              <button
                type="button"
                id="gameover-google-btn"
                className="btn-google"
                style={{ width: '100%' }}
                onClick={() => void onGoogleSignIn()}
              >
                <GoogleGIcon />
                <span>שמור שיא בענן עם Google</span>
              </button>
            )}

            <button type="button" id="gameover-home-btn" className="btn-secondary" onClick={onHome}>
              מסך ראשי
            </button>
          </div>
        </div>
      </div>

      <AnimatedPresence isOpen={Boolean(cardPreviewUrl)}>
        <RecordCardPreviewOverlay
          cardPreviewUrl={cardPreviewUrl}
          profile={profile}
          stats={stats}
          onClose={() => setCardPreviewUrl(null)}
        />
      </AnimatedPresence>
    </div>
  );
}

function RecordCardPreviewOverlay({
  cardPreviewUrl,
  profile,
  stats,
  onClose,
}: {
  cardPreviewUrl: string | null;
  profile: PlayerProfile;
  stats: RunStats;
  onClose: () => void;
}) {
  const motionClass = useModalMotionClass();
  if (!cardPreviewUrl) return null;
  return (
    <div
      className={`modal-backdrop ${motionClass}`}
      id="record-card-preview-modal"
      role="dialog"
      aria-modal="true"
      aria-label="כרטיס שיא לשיתוף"
      onClick={onClose}
      style={{ zIndex: 60 }}
    >
      <div className="modal-card is-open" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 340, textAlign: 'center' }}>
        <h3 className="modal-title" style={{ justifyContent: 'center', marginBottom: 8 }}>
          כרטיס השיא שלך נשמר!
        </h3>
        <img
          src={cardPreviewUrl}
          alt="כרטיס שיא לירוי ראן"
          id="record-card-preview-img"
          style={{ width: '100%', borderRadius: 14, border: '1.5px solid #FFB800', marginBottom: 10 }}
        />
        <div className="modal-actions">
          <a
            className="btn-whatsapp"
            href={buildDuelWhatsAppHref(profile.username, stats.score, stats.distance)}
            target="_blank"
            rel="noopener noreferrer"
          >
            <WhatsAppIcon />
            <span>שלח אתגר בוואטסאפ</span>
          </a>
          <button type="button" className="btn-secondary" onClick={onClose}>
            סגור
          </button>
        </div>
      </div>
    </div>
  );
}

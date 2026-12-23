import { COLLECTIBLE_META, COLLECTIBLE_ORDER, CollectibleKind, RunStats } from '../game/types';
import { GoogleGIcon, WhatsAppIcon } from './Icons';

interface GameOverModalProps {
  stats: RunStats;
  itemDataUrls: Record<CollectibleKind, string>;
  isGuest: boolean;
  onReplay: () => void;
  onOpenShop: () => void;
  onOpenFriends: () => void;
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
  itemDataUrls,
  isGuest,
  onReplay,
  onOpenShop,
  onOpenFriends,
  onGoogleSignIn,
  onHome,
}: GameOverModalProps) {
  const headline = stats.isNewHighScore
    ? 'וואו! אגדה על המזח!'
    : stats.distance >= 250
      ? 'איזו ריצה מטורפת!'
      : 'אוי, נשפך החומוס!';

  const shareText = `🏆 עשיתי ${stats.score.toLocaleString('he-IL')} נקודות (${stats.distance} מ׳) ב-"לירוי ראן: מרוץ החומוס והדגים"! חושבים שתצליחו לעבור אותי? בואו לרוץ:\nhttps://liroygame.razzsagi2001.workers.dev`;
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="סיום משחק">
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

      <div className="modal-card wide" id="gameover-modal">
        {stats.isNewHighScore && (
          <div className="new-record-badge" id="new-record-badge">
            <span>🎉</span>
            <span>שיא חדש!</span>
          </div>
        )}

        <h2 className="modal-title">{headline}</h2>
        <p className="modal-subtitle">
          {stats.obstaclesSmashed > 0
            ? `ניגבת ורמסת ${stats.obstaclesSmashed} מכשולים בדרך!`
            : 'בפעם הבאה נקפוץ גבוה יותר ונתפוס עוד דגים!'}
        </p>

        <div className="stats-row">
          <div className="stat-box">
            <span className="stat-label">ניקוד סופי</span>
            <span className="stat-value" id="final-score">
              {stats.score.toLocaleString('he-IL')}
            </span>
          </div>
          <div className="stat-box">
            <span className="stat-label">מרחק</span>
            <span className="stat-value" id="final-distance">
              {stats.distance}m
            </span>
          </div>
          <div className="stat-box">
            <span className="stat-label">שיא</span>
            <span className="stat-value" id="final-highscore">
              {stats.highScore.toLocaleString('he-IL')}
            </span>
          </div>
          <div className="stat-box coins">
            <span className="stat-label">מטבעות</span>
            <span className="stat-value" id="final-coins">
              +{stats.coinsEarned}
            </span>
          </div>
        </div>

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

        <div className="modal-actions">
          <button type="button" id="play-again-btn" className="btn-primary" onClick={onReplay}>
            <span>רוץ שוב!</span>
          </button>

          <a
            id="whatsapp-share-btn"
            className="btn-whatsapp"
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
          >
            <WhatsAppIcon />
            <span>אתגר חברים בוואטסאפ</span>
          </a>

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

          {isGuest && (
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
  );
}

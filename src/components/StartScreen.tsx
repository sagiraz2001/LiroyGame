import { useState } from 'react';
import { COLLECTIBLE_META, COLLECTIBLE_ORDER, CollectibleKind } from '../game/types';
import { PlayIcon, SoundOffIcon, SoundOnIcon } from './Icons';

interface StartScreenProps {
  splashUrl: string;
  itemDataUrls: Record<CollectibleKind, string>;
  highScore: number;
  muted: boolean;
  onStart: () => void;
  onToggleMute: () => void;
}

export function StartScreen({
  splashUrl,
  itemDataUrls,
  highScore,
  muted,
  onStart,
  onToggleMute,
}: StartScreenProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <section className="start-screen" aria-label="מסך פתיחה">
      <div className="start-topbar">
        <div className="highscore-pill" id="start-highscore">
          <span aria-hidden="true">🏆</span>
          <span>שיא: {highScore.toLocaleString('he-IL')}</span>
        </div>

        <button
          type="button"
          id="start-mute-btn"
          className="icon-btn"
          onClick={onToggleMute}
          aria-label={muted ? 'הפעל צליל' : 'השתק צליל'}
          title={muted ? 'הפעל צליל' : 'השתק צליל'}
        >
          {muted ? <SoundOffIcon /> : <SoundOnIcon />}
        </button>
      </div>

      <div className="start-main">
        <div className="splash-frame">
          {!imgError ? (
            <img
              src={splashUrl}
              alt="לירוי בסירת דייג עם חומוס, בננות, שעועית ודג חציל"
              className="splash-img"
              onError={() => setImgError(true)}
            />
          ) : (
            <div className="splash-fallback">
              <span style={{ fontSize: '2.6rem' }} aria-hidden="true">🎣</span>
              <span>לירוי ראן!</span>
            </div>
          )}
        </div>

        <div className="game-title-wrap">
          <h1 className="game-title">לירוי ראן: מרוץ החומוס והדגים</h1>
          <p className="game-subtitle">קופצים, מחליקים, מנגבים מכשולים ותופסים דגים באוויר!</p>
        </div>

        <button
          type="button"
          id="start-run-btn"
          className="btn-primary start-cta"
          onClick={onStart}
        >
          <PlayIcon />
          <span>התחל לרוץ!</span>
        </button>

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
        <span>📱 החלקה לצדדים / למעלה / למטה</span>
        <span>•</span>
        <span>⌨️ חצים / WASD / רווח</span>
      </div>
    </section>
  );
}

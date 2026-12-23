import { HudSnapshot } from '../game/types';
import { MusicOffIcon, MusicOnIcon, PauseIcon, SoundOffIcon, SoundOnIcon } from './Icons';

interface HUDProps {
  hud: HudSnapshot;
  hummusIconUrl: string;
  beansIconUrl: string;
  coinDataUrl: string;
  onPause: () => void;
  onToggleMute: () => void;
  onToggleMusicMute: () => void;
}

export function HUD({
  hud,
  hummusIconUrl,
  beansIconUrl,
  coinDataUrl,
  onPause,
  onToggleMute,
  onToggleMusicMute,
}: HUDProps) {
  return (
    <div className="hud-layer" role="region" aria-label="נתוני משחק">
      <div className="hud-top">
        <div className="hud-score-group">
          <div className="hud-pills-row">
            <div className="hud-score-pill">
              <span className="hud-score-val" id="hud-score">
                {hud.score.toLocaleString('he-IL')}
              </span>
              <span className="hud-dist-val" id="hud-distance">
                {hud.distance} מ׳
              </span>
            </div>

            <div className="hud-coin-pill" id="hud-coins" aria-label="מטבעות בריצה">
              <img src={coinDataUrl} alt="" draggable={false} />
              <span>{hud.coinsEarned}</span>
            </div>
          </div>

          <div className="hud-badges-row">
            {hud.multiplier >= 2 && (
              <div className="combo-badge" id="hud-combo" key={hud.multiplier}>
                <span>🔥</span>
                <span>x{hud.multiplier}</span>
              </div>
            )}

            {hud.hasShield && (
              <div className="shield-badge" id="hud-shield">
                <img src={hummusIconUrl} alt="" draggable={false} />
                <span>מגן ניגוב</span>
              </div>
            )}

            {!hud.hasShield && hud.invulnRemaining > 0.1 && (
              <div className="invuln-badge" id="hud-invuln">
                <span>⚡</span>
                <span>חסינות {hud.invulnRemaining.toFixed(1)}ש׳</span>
              </div>
            )}
          </div>
        </div>

        <div className="hud-actions">
          <button
            type="button"
            id="hud-music-btn"
            className={`icon-btn ${hud.musicMuted ? 'muted' : ''}`}
            onClick={onToggleMusicMute}
            aria-label={hud.musicMuted ? 'הפעל מוזיקה' : 'השתק מוזיקה'}
            title={hud.musicMuted ? 'הפעל מוזיקה' : 'השתק מוזיקה'}
          >
            {hud.musicMuted ? <MusicOffIcon /> : <MusicOnIcon />}
          </button>

          <button
            type="button"
            id="hud-mute-btn"
            className={`icon-btn ${hud.muted ? 'muted' : ''}`}
            onClick={onToggleMute}
            aria-label={hud.muted ? 'הפעל אפקטים' : 'השתק אפקטים'}
            title={hud.muted ? 'הפעל אפקטים' : 'השתק אפקטים'}
          >
            {hud.muted ? <SoundOffIcon /> : <SoundOnIcon />}
          </button>

          <button
            type="button"
            id="pause-btn"
            className="icon-btn"
            onClick={onPause}
            aria-label="השהה משחק"
            title="השהה משחק"
          >
            <PauseIcon />
          </button>
        </div>
      </div>

      <div className="hud-bottom">
        <div className="hud-meters-stack">
          <div
            className={`fever-meter ${hud.feverActive ? 'active' : ''}`}
            id="hud-fever-meter"
            aria-label="מד טירוף חומוס"
          >
            <div className="fever-header">
              <span>{hud.feverActive ? '🔥 טירוף חומוס! x3 ניקוד!' : '🔥 טירוף חומוס'}</span>
              <span>
                {hud.feverActive
                  ? 'ניגוב אוטומטי!'
                  : `${Math.round(hud.feverProgress * 100)}%`}
              </span>
            </div>
            <div className="fever-track">
              <div
                className="fever-fill"
                style={{
                  width: `${
                    (hud.feverActive ? hud.feverRemainingRatio : hud.feverProgress) * 100
                  }%`,
                }}
              />
            </div>
          </div>

          <div
            className={`turbo-meter ${hud.turboActive ? 'active' : ''}`}
            id="hud-turbo-meter"
            aria-label="מד טורבו שעועית"
          >
            <div className="turbo-header">
              <span className="turbo-title">
                <img src={beansIconUrl} alt="" draggable={false} />
                <span>{hud.turboActive ? 'טורבו שעועית! 💨' : 'טורבו שעועית'}</span>
              </span>
              <span>{hud.turboActive ? 'מגנט על!' : `${hud.turboCharge}/3`}</span>
            </div>

            {hud.turboActive ? (
              <div className="turbo-countdown-track">
                <div
                  className="turbo-countdown-fill"
                  style={{ width: `${Math.max(4, hud.turboRemainingRatio * 100)}%` }}
                />
              </div>
            ) : (
              <div className="turbo-segments">
                {[0, 1, 2].map((idx) => (
                  <div key={idx} className={`turbo-seg ${hud.turboCharge > idx ? 'filled' : ''}`} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

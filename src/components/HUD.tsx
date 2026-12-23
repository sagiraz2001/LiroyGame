import { HudSnapshot } from '../game/types';
import { PauseIcon, SoundOffIcon, SoundOnIcon } from './Icons';

interface HUDProps {
  hud: HudSnapshot;
  hummusIconUrl: string;
  beansIconUrl: string;
  coinDataUrl: string;
  onPause: () => void;
  onToggleMute: () => void;
}

export function HUD({
  hud,
  hummusIconUrl,
  beansIconUrl,
  coinDataUrl,
  onPause,
  onToggleMute,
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
                <span>מגן ניגוב פעיל</span>
              </div>
            )}
          </div>
        </div>

        <div className="hud-actions">
          <button
            type="button"
            id="hud-mute-btn"
            className="icon-btn"
            onClick={onToggleMute}
            aria-label={hud.muted ? 'הפעל צליל' : 'השתק צליל'}
            title={hud.muted ? 'הפעל צליל' : 'השתק צליל'}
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
            <span>{hud.turboActive ? 'מגנט פעיל!' : `${hud.turboCharge}/3`}</span>
          </div>

          {hud.turboActive ? (
            <div className="turbo-countdown-track">
              <div
                className="turbo-countdown-fill"
                style={{ width: `${Math.round(hud.turboRemainingRatio * 100)}%` }}
              />
            </div>
          ) : (
            <div className="turbo-segments">
              {[0, 1, 2].map((idx) => (
                <div key={idx} className="turbo-seg">
                  <div className={`turbo-seg-fill ${hud.turboCharge > idx ? 'filled' : ''}`} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

import { HudSnapshot } from '../game/types';
import { FishIcon, MusicOffIcon, MusicOnIcon, PauseIcon, SoundOffIcon, SoundOnIcon } from './Icons';

interface HUDProps {
  hud: HudSnapshot;
  coinDataUrl: string;
  showLyricsTicker?: boolean;
  isLandscape: boolean;
  onPause: () => void;
  onToggleMute: () => void;
  onToggleMusicMute: () => void;
}

function RadialRing({
  ratio,
  color,
  emoji,
  id,
  label,
  expiring = false,
}: {
  ratio: number;
  color: string;
  emoji: string;
  id: string;
  label: string;
  expiring?: boolean;
}) {
  const r = 14;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ * (1 - Math.max(0, Math.min(1, ratio)));

  return (
    <div
      className={`radial-ring-pill ${expiring ? 'expiring' : ''}`}
      id={id}
      title={label}
      aria-label={label}
    >
      <svg width={34} height={34} viewBox="0 0 36 36" className="radial-svg" aria-hidden="true">
        <circle cx="18" cy="18" r={r} className="radial-track" />
        <circle
          cx="18"
          cy="18"
          r={r}
          className="radial-fill"
          style={{
            stroke: expiring ? '#f97316' : color,
            strokeDasharray: circ,
            strokeDashoffset: dashOffset,
          }}
        />
      </svg>
      <span className="radial-emoji" aria-hidden="true">
        {emoji}
      </span>
    </div>
  );
}

export function HUD({
  hud,
  coinDataUrl,
  isLandscape,
  onPause,
  onToggleMute,
  onToggleMusicMute,
}: HUDProps) {
  // Build at most 3 tiny circular radial badges in a single compact top row (zero bottom bars!)
  const activeRings: Array<{
    id: string;
    ratio: number;
    color: string;
    emoji: string;
    label: string;
    expiring?: boolean;
  }> = [];

  if (hud.hasShield) {
    activeRings.push({
      id: 'hud-shield',
      ratio: 1,
      color: '#c084fc',
      emoji: '🍆',
      label: 'שריון חציל פעיל',
    });
  }

  if (hud.headstartActive) {
    activeRings.push({
      id: 'hud-ring-headstart',
      ratio: hud.headstartRemainingRatio,
      color: '#22c55e',
      emoji: '🚀',
      label: 'זינוק פתיחה 250מ׳',
    });
  } else if (hud.feverActive) {
    activeRings.push({
      id: 'hud-ring-fever',
      ratio: hud.feverRemainingRatio,
      color: '#facc15',
      emoji: '🔥',
      label: 'טירוף חומוס x3',
      expiring: hud.boostExpiring,
    });
  } else if (hud.turboActive) {
    activeRings.push({
      id: 'hud-ring-turbo',
      ratio: hud.turboRemainingRatio,
      color: '#22d3ee',
      emoji: '💨',
      label: 'טורבו שעועית',
      expiring: hud.boostExpiring,
    });
  } else if (hud.hoverRemainingRatio > 0) {
    activeRings.push({
      id: 'hud-ring-hover',
      ratio: hud.hoverRemainingRatio,
      color: '#22c55e',
      emoji: '🥣',
      label: 'צלחת חומוס מרחפת',
      expiring: hud.boostExpiring,
    });
  } else if (hud.goldenRushActive) {
    activeRings.push({
      id: 'hud-ring-rush',
      ratio: hud.goldenRushRemainingRatio,
      color: '#facc15',
      emoji: '🐟',
      label: 'גשם דגים מוזהבים',
    });
  }

  if (hud.hoverboardActive) {
    activeRings.push({
      id: 'hud-ring-hoverboard',
      ratio: hud.hoverboardRemainingRatio,
      color: '#00D4FF',
      emoji: '🛹',
      label: 'גלשן מרחף',
    });
  }

  if (hud.skyPierActive) {
    activeRings.push({
      id: 'hud-ring-skypier',
      ratio: hud.skyPierRemainingRatio,
      color: '#FFB800',
      emoji: '✨',
      label: 'רציף בונוס מוגבה',
    });
  }

  if (hud.openingX2RemainingRatio > 0) {
    activeRings.push({
      id: 'hud-ring-x2',
      ratio: hud.openingX2RemainingRatio,
      color: '#00D4FF',
      emoji: 'x2',
      label: 'מכפיל פתיחה x2',
    });
  }

  if (hud.magnetRemainingRatio > 0) {
    activeRings.push({
      id: 'hud-ring-magnet',
      ratio: hud.magnetRemainingRatio,
      color: '#38bdf8',
      emoji: '🧲',
      label: 'מגנט דגים ומטבעות',
    });
  } else if (hud.giantBananaRemainingRatio > 0) {
    activeRings.push({
      id: 'hud-ring-banana',
      ratio: hud.giantBananaRemainingRatio,
      color: '#facc15',
      emoji: '🍌',
      label: 'בננה בביס אחד x3',
    });
  } else if (!hud.turboActive && hud.turboCharge > 0) {
    activeRings.push({
      id: 'hud-ring-beans',
      ratio: hud.turboCharge / 3,
      color: '#fb923c',
      emoji: '🥫',
      label: `שעועית ${hud.turboCharge}/3`,
    });
  }

  const shownRings = activeRings.slice(0, 3);

  return (
    <div
      className={`hud-layer hud-overlay is-entering ${isLandscape ? 'hud-landscape' : ''}`}
      role="region"
      aria-label="נתוני משחק"
    >
      <div className="hud-top-stack">
        <div className="hud-top">
          <div className="hud-score-group">
            <div className="hud-pills-row">
              <div
                className={`hud-score-pill ${hud.beatPulse > 0.55 ? 'beat-glow' : ''} ${hud.scoreDeltaPopup > 0 ? 'pulse' : ''}`}
              >
                <span className="hud-score-val tabular-nums" id="hud-score">
                  {hud.score.toLocaleString('he-IL')}
                </span>
                <span className="hud-dist-val tabular-nums" id="hud-distance">
                  {hud.distance} מ׳
                </span>
                {hud.multiplier >= 2 && (
                  <span className="hud-combo-chip tabular-nums" id="hud-combo-chip" dir="ltr">
                    x{hud.multiplier}
                  </span>
                )}
                {hud.scoreDeltaPopup > 0 && (
                  <span className="hud-delta-chip" id="hud-score-delta" dir="ltr">
                    +{hud.scoreDeltaPopup}
                  </span>
                )}
              </div>

              <div className="hud-currency-col" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 3, flexShrink: 0 }}>
                <div
                  className={`hud-coin-pill ${hud.coinDeltaPopup > 0 ? 'pulse' : ''}`}
                  id="hud-coins"
                  aria-label="מטבעות בריצה"
                >
                  <img src={coinDataUrl} alt="" draggable={false} />
                  <span className="tabular-nums">{hud.coinsEarned}</span>
                  {hud.coinDeltaPopup > 0 && (
                    <span className="hud-delta-chip coin" id="hud-coin-delta" dir="ltr">
                      +{hud.coinDeltaPopup}
                    </span>
                  )}
                </div>

                <div
                  className={`hud-fish-subpill ${hud.fishDeltaPopup > 0 ? 'pulse' : ''}`}
                  id="hud-fish"
                  aria-label="דגים בריצה"
                  style={{
                    position: 'relative',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    padding: '2px 7px',
                    borderRadius: 999,
                    background: 'rgba(11, 15, 23, 0.78)',
                    border: '1px solid rgba(0, 212, 255, 0.35)',
                    color: '#7DD3FC',
                    fontSize: '0.68rem',
                    fontWeight: 800,
                    lineHeight: 1.1,
                  }}
                >
                  <FishIcon size={11} color="#00D4FF" />
                  <span className="tabular-nums">{hud.fishEarned}</span>
                  {hud.fishDeltaPopup > 0 && (
                    <span className="hud-delta-chip coin" id="hud-fish-delta" dir="ltr" style={{ color: '#00D4FF' }}>
                      +{hud.fishDeltaPopup}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Sleek 5px glowing Fever Bar directly under top pills (zero bulky boxes!) */}
            <div
              className={`hud-fever-line ${hud.feverActive ? 'active' : ''} ${hud.boostExpiring && hud.feverActive ? 'expiring' : ''}`}
              id="hud-fever-meter"
              aria-label="מד טירוף חומוס"
            >
              <div
                className="hud-fever-line-fill"
                style={{
                  width: `${(hud.feverActive ? hud.feverRemainingRatio : hud.feverProgress) * 100}%`,
                }}
              />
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
              {hud.musicMuted ? <MusicOffIcon size={18} /> : <MusicOnIcon size={18} />}
            </button>

            <button
              type="button"
              id="hud-mute-btn"
              className={`icon-btn ${hud.muted ? 'muted' : ''}`}
              onClick={onToggleMute}
              aria-label={hud.muted ? 'הפעל אפקטים' : 'השתק אפקטים'}
              title={hud.muted ? 'הפעל אפקטים' : 'השתק אפקטים'}
            >
              {hud.muted ? <SoundOffIcon size={18} /> : <SoundOnIcon size={18} />}
            </button>

            <button
              type="button"
              id="pause-btn"
              className="icon-btn"
              onClick={onPause}
              aria-label="השהה משחק"
              title="השהה משחק"
            >
              <PauseIcon size={18} />
            </button>
          </div>
        </div>

        {/* Single compact top status row: max 3 tiny circular radial icons + compact rival/warning */}
        <div className="hud-status-row">
          <div className="hud-rings-row">
            {shownRings.map((ring) => (
              <RadialRing
                key={ring.id}
                id={ring.id}
                ratio={ring.ratio}
                color={ring.color}
                emoji={ring.emoji}
                label={ring.label}
                expiring={ring.expiring}
              />
            ))}
            {hud.boostExpiring && (
              <span className="boost-warning-pill" id="hud-boost-warning">
                נגמר!
              </span>
            )}
          </div>

          {hud.rivalRemainingMeters !== null && hud.rivalName && (
            <div className="rival-pill" id="hud-rival-pill">
              <span className="tabular-nums">{hud.rivalRemainingMeters} מ׳</span>
            </div>
          )}
        </div>

        {/* Ephemeral 2.4s Daily Word Hunt RTL slot popup (never permanently expands top HUD) */}
        {hud.wordHuntPopup && (
          <div
            className="hud-word-hunt-popup"
            id="hud-word-hunt-popup"
            dir="rtl"
            role="status"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              margin: '4px auto 0',
              padding: '5px 10px',
              borderRadius: 999,
              background: 'rgba(11, 15, 23, 0.88)',
              border: '1.5px solid #00D4FF',
              boxShadow: '0 4px 16px rgba(0,0,0,0.35)',
            }}
          >
            {Array.from(hud.wordHuntPopup.word).map((ch, idx) => {
              const collected = hud.wordHuntPopup?.collectedSlots[idx];
              const isJust = hud.wordHuntPopup?.justCollectedIndex === idx;
              return (
                <span
                  key={idx}
                  style={{
                    width: 22,
                    height: 24,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: 6,
                    fontSize: '0.82rem',
                    fontWeight: 900,
                    background: isJust
                      ? '#FFB800'
                      : collected
                        ? 'rgba(0, 212, 255, 0.28)'
                        : 'rgba(148, 163, 184, 0.16)',
                    color: isJust ? '#0B0F17' : collected ? '#FFFFFF' : '#64748B',
                    border: `1px solid ${isJust ? '#FEF08A' : collected ? '#00D4FF' : 'rgba(148,163,184,0.3)'}`,
                  }}
                >
                  {collected ? ch : '_'}
                </span>
              );
            })}
          </div>
        )}

        {/* Major-event compact toast banner (500m, Record Gate, Boost Activation, Seagull, Storm Wave) */}
        {hud.eventBanner && (
          <div className="hud-event-banner" id="hud-event-banner" role="status">
            {hud.eventBanner}
          </div>
        )}
      </div>

      {/* First-Run Interactive Gesture Prompt */}
      {hud.tutorialPrompt && (
        <div className="tutorial-prompt-banner" id="tutorial-prompt" role="status">
          {hud.tutorialPrompt}
        </div>
      )}
    </div>
  );
}

import { useModalMotionClass } from './AnimatedModal';
import { FishIcon, ShieldIcon } from './Icons';

interface ReviveModalProps {
  timeLeft: number;
  totalCoins: number;
  fishBalance: number;
  reviveTokens: number;
  coinCost: number;
  fishCost: number;
  coinDataUrl: string;
  onReviveWithToken: () => void;
  onReviveWithFish: () => void;
  onReviveWithCoins: () => void;
  onDecline: () => void;
}

export function ReviveModal({
  timeLeft,
  totalCoins,
  fishBalance,
  reviveTokens,
  coinCost,
  fishCost,
  coinDataUrl,
  onReviveWithToken,
  onReviveWithFish,
  onReviveWithCoins,
  onDecline,
}: ReviveModalProps) {
  const motionClass = useModalMotionClass();
  const hasToken = reviveTokens > 0;
  const canFish = fishBalance >= fishCost;
  const canCoins = totalCoins >= coinCost;
  const canAny = hasToken || canFish || canCoins;
  const pct = Math.max(0, Math.min(100, (timeLeft / 4) * 100));

  return (
    <div className={`modal-backdrop ${motionClass}`} role="dialog" aria-modal="true" aria-label="הזדמנות שנייה">
      <div className="modal-card" id="revive-modal">
        <div className="revive-badge">⚡ הזדמנות שנייה!</div>
        <h2 className="modal-title" style={{ textAlign: 'center' }}>
          רוצה להמשיך את הריצה?
        </h2>
        <p className="modal-subtitle" style={{ textAlign: 'center' }}>
          ננקה את המכשולים קדימה וניתן לך 1.8 שניות התאוששות (מקסימום 1 בריצה).
        </p>

        <div className="revive-timer-track" aria-hidden="true">
          <div className="revive-timer-fill" style={{ width: `${pct}%` }} />
        </div>
        <div className="revive-timer-text">{Math.ceil(timeLeft)} שניות</div>

        <div className="modal-actions">
          {hasToken && (
            <button
              type="button"
              id="revive-token-btn"
              className="btn-primary"
              onClick={onReviveWithToken}
            >
              <ShieldIcon size={17} />
              <span>השתמש בטוקן הצלה (חינם · {reviveTokens} במלאי)</span>
            </button>
          )}

          <button
            type="button"
            id="revive-fish-btn"
            className="btn-primary btn-fish-revive"
            disabled={!canFish}
            onClick={onReviveWithFish}
            style={{
              opacity: canFish ? 1 : 0.48,
              background: 'linear-gradient(180deg, #00D4FF 0%, #0284C7 100%)',
              color: '#0B0F17',
              boxShadow: '0 4px 0 #0369A1',
            }}
          >
            <FishIcon size={17} color="#0B0F17" />
            <span>המשך • {fishCost} דגים</span>
          </button>

          <button
            type="button"
            id="revive-accept-btn"
            className="btn-primary"
            disabled={!canCoins}
            onClick={onReviveWithCoins}
            style={{ opacity: canCoins ? 1 : 0.48 }}
          >
            <span>המשך • {coinCost} מטבעות</span>
            <img src={coinDataUrl} alt="" style={{ width: 19, height: 19 }} />
          </button>

          {!canAny && (
            <div className="status-banner error" style={{ textAlign: 'center', margin: 0 }}>
              צריך {fishCost} דגים (יש {fishBalance}) או {coinCost} מטבעות (יש {totalCoins})
            </div>
          )}

          <button
            type="button"
            id="revive-decline-btn"
            className="btn-secondary"
            onClick={onDecline}
          >
            וותר וסיים ריצה
          </button>
        </div>
      </div>
    </div>
  );
}


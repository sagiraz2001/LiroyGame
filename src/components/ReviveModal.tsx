interface ReviveModalProps {
  timeLeft: number;
  totalCoins: number;
  reviveTokens: number;
  cost: number;
  coinDataUrl: string;
  onRevive: () => void;
  onDecline: () => void;
}

export function ReviveModal({
  timeLeft,
  totalCoins,
  reviveTokens,
  cost,
  coinDataUrl,
  onRevive,
  onDecline,
}: ReviveModalProps) {
  const hasToken = reviveTokens > 0;
  const canAfford = hasToken || totalCoins >= cost;
  const pct = Math.max(0, Math.min(100, (timeLeft / 4) * 100));

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="הזדמנות שנייה">
      <div className="modal-card" id="revive-modal">
        <div className="revive-badge">⚡ הזדמנות שנייה!</div>
        <h2 className="modal-title" style={{ textAlign: 'center' }}>
          רוצה להמשיך את הריצה?
        </h2>
        <p className="modal-subtitle" style={{ textAlign: 'center' }}>
          ננקה את המכשולים קדימה וניתן לך 3 שניות חסינות!
        </p>

        <div className="revive-timer-track" aria-hidden="true">
          <div className="revive-timer-fill" style={{ width: `${pct}%` }} />
        </div>
        <div className="revive-timer-text">{Math.ceil(timeLeft)} שניות</div>

        <div className="modal-actions">
          <button
            type="button"
            id="revive-accept-btn"
            className="btn-primary"
            disabled={!canAfford}
            onClick={onRevive}
            style={{ opacity: canAfford ? 1 : 0.48 }}
          >
            {hasToken ? (
              <span>המשך עם טוקן חינם 🎟️</span>
            ) : (
              <>
                <span>המשך תמורת {cost}</span>
                <img src={coinDataUrl} alt="" style={{ width: 20, height: 20 }} />
              </>
            )}
          </button>

          {!canAfford && (
            <div className="status-banner error" style={{ textAlign: 'center', margin: 0 }}>
              צריך {cost} מטבעות (יש לך {totalCoins})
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

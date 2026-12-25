import { useState } from 'react';
import { useModalMotionClass } from './AnimatedModal';

export interface ChestReward {
  kind: 'coins' | 'revive_token' | 'free_shield';
  amount?: number;
  title: string;
  subtitle: string;
  icon: string;
}

interface MysteryChestModalProps {
  pendingChests: number;
  coinDataUrl: string;
  onOpenChest: () => ChestReward | null;
  onClose: () => void;
}

export function MysteryChestModal({
  pendingChests,
  coinDataUrl,
  onOpenChest,
  onClose,
}: MysteryChestModalProps) {
  const motionClass = useModalMotionClass();
  const [cracking, setCracking] = useState(false);
  const [reward, setReward] = useState<ChestReward | null>(null);

  const handleOpen = () => {
    if (cracking || pendingChests <= 0) return;
    setCracking(true);
    window.setTimeout(() => {
      const res = onOpenChest();
      setCracking(false);
      if (res) {
        setReward(res);
      }
    }, 360);
  };

  return (
    <div className={`modal-backdrop ${motionClass}`} role="dialog" aria-modal="true" aria-label="קופסת החומוס">
      <div className="modal-card" id="mystery-chest-modal">
        <div className="modal-header-row">
          <h2 className="modal-title">🎁 קופסת החומוס</h2>
          <button
            type="button"
            id="close-chest-btn"
            className="close-btn"
            onClick={onClose}
            aria-label="סגור קופסת הפתעה"
          >
            ✕
          </button>
        </div>

        {!reward ? (
          <div className="chest-stage">
            <div className={`chest-emoji ${cracking ? 'cracking' : ''}`} aria-hidden="true">
              🧰
            </div>
            <p className="modal-subtitle" style={{ textAlign: 'center' }}>
              יש לך <strong>{pendingChests}</strong> קופסאות הפתעה לפתיחה! בפנים מחכים מטבעות, טוקן הזדמנות שנייה או מגן פתיחה.
            </p>
            <button
              type="button"
              id="open-chest-action-btn"
              className="btn-primary"
              style={{ width: '100%' }}
              disabled={pendingChests <= 0 || cracking}
              onClick={handleOpen}
            >
              <span>{cracking ? 'פותח...' : 'פצח את הקופסה! ✨'}</span>
            </button>
          </div>
        ) : (
          <div className="chest-stage">
            <div className="chest-reward-icon" aria-hidden="true">
              {reward.icon}
            </div>
            <h3 className="chest-reward-title">{reward.title}</h3>
            <p className="modal-subtitle" style={{ textAlign: 'center' }}>
              {reward.subtitle}
            </p>
            {reward.kind === 'coins' && (
              <div className="chest-coins-pill">
                <img src={coinDataUrl} alt="" style={{ width: 20, height: 20 }} />
                <span>+{reward.amount}</span>
              </div>
            )}
            <div className="modal-actions" style={{ width: '100%', marginTop: 8 }}>
              {pendingChests > 0 && (
                <button
                  type="button"
                  id="open-another-chest-btn"
                  className="btn-primary"
                  onClick={() => {
                    setReward(null);
                    handleOpen();
                  }}
                >
                  פתח עוד קופסה ({pendingChests})
                </button>
              )}
              <button type="button" id="chest-done-btn" className="btn-secondary" onClick={onClose}>
                מעולה!
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

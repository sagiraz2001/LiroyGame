import { PlayerProfile } from '../game/types';
import {
  canClaimDailyReward,
  DAILY_REWARD_TIERS,
  getNextStreakDay,
} from '../services/dailyRewardService';
import { useModalMotionClass } from './AnimatedModal';

interface DailyRewardModalProps {
  profile: PlayerProfile;
  coinDataUrl: string;
  onClaim: () => void;
  onClose: () => void;
}

export function DailyRewardModal({
  profile,
  coinDataUrl,
  onClaim,
  onClose,
}: DailyRewardModalProps) {
  const motionClass = useModalMotionClass();
  const claimable = canClaimDailyReward(profile);
  const activeDay = getNextStreakDay(profile);

  return (
    <div className={`modal-backdrop ${motionClass}`} role="dialog" aria-modal="true" aria-label="בונוס התחברות יומי">
      <div className="modal-card wide" id="daily-reward-modal">
        <div className="modal-header-row">
          <h2 className="modal-title">🎁 בונוס יומי</h2>
          <button
            type="button"
            id="close-daily-btn"
            className="close-btn"
            onClick={onClose}
            aria-label="סגור בונוס יומי"
          >
            ✕
          </button>
        </div>

        <p className="modal-subtitle">
          היכנסו כל יום כדי לשמור על הרצף! ביום 3 וביום 7 מקבלים גם מגן ניגוב חינם לריצה הבאה!
        </p>

        <div className="daily-grid">
          {DAILY_REWARD_TIERS.map((tier) => {
            const isPast = claimable ? tier.day < activeDay : tier.day <= activeDay;
            const isCurrent = claimable && tier.day === activeDay;
            return (
              <div
                key={tier.day}
                id={`daily-day-${tier.day}`}
                className={`daily-day-card ${isCurrent ? 'current' : isPast ? 'claimed' : ''}`}
              >
                <span className="daily-day-num">יום {tier.day}</span>
                <span className="daily-day-icon">
                  {tier.freeShield ? '🥣' : <img src={coinDataUrl} alt="" style={{ width: 22, height: 22 }} />}
                </span>
                <span className="daily-day-label">{tier.label}</span>
              </div>
            );
          })}
        </div>

        <div className="modal-actions" style={{ marginTop: 12 }}>
          {claimable ? (
            <button
              type="button"
              id="claim-daily-reward-btn"
              className="btn-primary"
              onClick={onClaim}
            >
              <span>אסוף בונוס יום {activeDay}!</span>
            </button>
          ) : (
            <button type="button" className="btn-secondary" onClick={onClose}>
              הבונוס של היום כבר נאסף ✓
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

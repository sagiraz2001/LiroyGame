import { PlayIcon } from './Icons';

interface PauseOverlayProps {
  onResume: () => void;
  onRestart: () => void;
  onHome: () => void;
}

export function PauseOverlay({ onResume, onRestart, onHome }: PauseOverlayProps) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="המשחק מושהה">
      <div className="modal-card">
        <h2 className="modal-title">הפסקה קצרה ☕</h2>
        <p className="modal-subtitle">לירוי תופס נשימה לפני הדג הבא</p>
        <div className="modal-actions">
          <button type="button" id="resume-btn" className="btn-primary" onClick={onResume}>
            <PlayIcon />
            <span>המשך לרוץ</span>
          </button>
          <button type="button" id="pause-restart-btn" className="btn-secondary" onClick={onRestart}>
            רוץ מחדש
          </button>
          <button type="button" id="pause-home-btn" className="btn-secondary" onClick={onHome}>
            מסך ראשי
          </button>
        </div>
      </div>
    </div>
  );
}

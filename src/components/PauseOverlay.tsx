import { MusicOffIcon, MusicOnIcon, PlayIcon, SoundOffIcon, SoundOnIcon } from './Icons';

interface PauseOverlayProps {
  muted: boolean;
  musicMuted: boolean;
  onResume: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
  onToggleMusicMute: () => void;
  onHome: () => void;
}

export function PauseOverlay({
  muted,
  musicMuted,
  onResume,
  onRestart,
  onToggleMute,
  onToggleMusicMute,
  onHome,
}: PauseOverlayProps) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="המשחק מושהה">
      <div className="modal-card" id="pause-modal">
        <h2 className="modal-title">הפסקה קצרה ☕</h2>
        <p className="modal-subtitle">לירוי תופס נשימה לפני הדג הבא</p>

        <div className="pause-audio-row">
          <button
            type="button"
            id="pause-sfx-btn"
            className={`btn-dock ${muted ? 'muted-pill' : 'accent-sky'}`}
            onClick={onToggleMute}
          >
            {muted ? <SoundOffIcon /> : <SoundOnIcon />}
            <span>{muted ? 'אפקטים מושתקים' : 'אפקטים פעילים'}</span>
          </button>

          <button
            type="button"
            id="pause-music-btn"
            className={`btn-dock ${musicMuted ? 'muted-pill' : 'accent-violet'}`}
            onClick={onToggleMusicMute}
          >
            {musicMuted ? <MusicOffIcon /> : <MusicOnIcon />}
            <span>{musicMuted ? 'מוזיקה מושתקת' : 'מוזיקה פעילה'}</span>
          </button>
        </div>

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

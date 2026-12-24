import { MUSIC_TRACK_ITEMS, MusicTrackId } from '../game/shopCatalog';
import { MusicOffIcon, MusicOnIcon, PlayIcon, SoundOffIcon, SoundOnIcon } from './Icons';

interface PauseOverlayProps {
  muted: boolean;
  musicMuted: boolean;
  activeTrack: MusicTrackId;
  ownedTracks: MusicTrackId[];
  musicShuffle: boolean;
  showLyricsTicker: boolean;
  onSelectTrack: (trackId: MusicTrackId) => void;
  onToggleShuffle: () => void;
  onToggleLyricsTicker: () => void;
  onResume: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
  onToggleMusicMute: () => void;
  onHome: () => void;
}

export function PauseOverlay({
  muted,
  musicMuted,
  activeTrack,
  ownedTracks,
  musicShuffle,
  showLyricsTicker,
  onSelectTrack,
  onToggleShuffle,
  onToggleLyricsTicker,
  onResume,
  onRestart,
  onToggleMute,
  onToggleMusicMute,
  onHome,
}: PauseOverlayProps) {
  const availableTracks = MUSIC_TRACK_ITEMS.filter(
    (item) => Boolean(item.isDefaultFree) || ownedTracks.includes(item.id as MusicTrackId)
  );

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

        <div className="pause-jukebox" aria-label="נגן מוזיקה מהיר">
          <div className="pause-jukebox-head">
            <span>🎵 נגן מהיר</span>
            <div className="pause-jukebox-toggles">
              <button
                type="button"
                id="pause-shuffle-btn"
                className={`pause-shuffle-pill ${musicShuffle ? 'active' : ''}`}
                onClick={onToggleShuffle}
              >
                🔀 {musicShuffle ? 'ערבוב פעיל' : 'ערבוב'}
              </button>
              <button
                type="button"
                id="pause-lyrics-btn"
                className={`pause-shuffle-pill ${showLyricsTicker ? 'active' : ''}`}
                onClick={onToggleLyricsTicker}
              >
                💬 שורות
              </button>
            </div>
          </div>
          <div className="pause-track-pills">
            {availableTracks.map((t) => {
              const isActive = activeTrack === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  id={`pause-track-${t.id}`}
                  className={`pause-track-pill ${isActive ? 'active' : ''}`}
                  onClick={() => onSelectTrack(t.id as MusicTrackId)}
                >
                  <span>{t.badgeEmoji}</span>
                  <span>{t.name}</span>
                </button>
              );
            })}
          </div>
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

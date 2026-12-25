import { MUSIC_TRACK_ITEMS, MusicTrackId } from '../game/shopCatalog';
import { CameraZoomMode } from '../game/types';
import {
  GhostIcon,
  MusicOffIcon,
  MusicOnIcon,
  PlayIcon,
  RotatePhoneIcon,
  SoundOffIcon,
  SoundOnIcon,
  ZoomIcon,
} from './Icons';

interface PauseOverlayProps {
  muted: boolean;
  musicMuted: boolean;
  activeTrack: MusicTrackId;
  ownedTracks: MusicTrackId[];
  musicShuffle: boolean;
  showLyricsTicker: boolean;
  cameraZoom: CameraZoomMode;
  isLandscape: boolean;
  showGhost?: boolean;
  closestMissionHint?: string | null;
  onSelectTrack: (trackId: MusicTrackId) => void;
  onToggleShuffle: () => void;
  onToggleLyricsTicker: () => void;
  onToggleCameraZoom: () => void;
  onToggleOrientation: () => void;
  onToggleGhost?: () => void;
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
  cameraZoom,
  isLandscape,
  showGhost = true,
  closestMissionHint,
  onSelectTrack,
  onToggleShuffle,
  onToggleLyricsTicker,
  onToggleCameraZoom,
  onToggleOrientation,
  onToggleGhost,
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
      <div className="modal-card wide" id="pause-modal">
        <div className="modal-header-row">
          <div>
            <h2 className="modal-title">הפסקה קצרה</h2>
            <p className="modal-subtitle" style={{ marginBottom: 0 }}>
              לירוי תופס נשימה לפני הדג הבא
            </p>
          </div>
        </div>

        {closestMissionHint && (
          <div className="mission-nudge-card" id="pause-mission-hint">
            <span>יעד קרוב: {closestMissionHint}</span>
          </div>
        )}

        <div className="pause-grid">
          <div className="pause-settings-col">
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
                className={`btn-dock ${musicMuted ? 'muted-pill' : 'accent-gold'}`}
                onClick={onToggleMusicMute}
              >
                {musicMuted ? <MusicOffIcon /> : <MusicOnIcon />}
                <span>{musicMuted ? 'מוזיקה מושתקת' : 'מוזיקה פעילה'}</span>
              </button>
            </div>

            <div className="pause-audio-row pause-display-row">
              <button
                type="button"
                id="pause-zoom-btn"
                className="btn-dock accent-sky"
                onClick={onToggleCameraZoom}
              >
                <ZoomIcon />
                <span>תצוגה: {cameraZoom === 'compact' ? 'קומפקטי' : 'רגיל'}</span>
              </button>

              <button
                type="button"
                id="pause-orientation-btn"
                className="btn-dock accent-gold"
                onClick={onToggleOrientation}
              >
                <RotatePhoneIcon />
                <span>{isLandscape ? 'מצב אורך' : 'מצב רוחב'}</span>
              </button>
            </div>

            {onToggleGhost && (
              <div className="pause-audio-row" style={{ marginTop: 8 }}>
                <button
                  type="button"
                  id="pause-ghost-btn"
                  className={`btn-dock ${showGhost ? 'accent-sky' : 'muted-pill'}`}
                  style={{ width: '100%' }}
                  onClick={onToggleGhost}
                >
                  <GhostIcon size={16} />
                  <span>שחקן רוח: {showGhost ? 'מוצג' : 'מוסתר'}</span>
                </button>
              </div>
            )}

            <div className="pause-jukebox" aria-label="נגן מוזיקה מהיר">
              <div className="pause-jukebox-head">
                <span>נגן מהיר</span>
                <div className="pause-jukebox-toggles">
                  <button
                    type="button"
                    id="pause-shuffle-btn"
                    className={`pause-shuffle-pill ${musicShuffle ? 'active' : ''}`}
                    onClick={onToggleShuffle}
                  >
                    {musicShuffle ? 'ערבוב פעיל' : 'ערבוב'}
                  </button>
                  <button
                    type="button"
                    id="pause-lyrics-btn"
                    className={`pause-shuffle-pill ${showLyricsTicker ? 'active' : ''}`}
                    onClick={onToggleLyricsTicker}
                  >
                    שורות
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
          </div>

          <div className="modal-actions pause-actions-col">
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
    </div>
  );
}

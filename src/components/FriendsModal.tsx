import { FormEvent, useEffect, useState } from 'react';
import { getEquippedBadges } from '../game/shopCatalog';
import { FriendLeaderboardEntry, PlayerProfile } from '../game/types';
import { addFriendByQuery, fetchLeaderboard, removeFriend } from '../services/profileService';
import { GoogleGIcon } from './Icons';

interface FriendsModalProps {
  profile: PlayerProfile;
  onProfileChange: (profile: PlayerProfile) => void;
  onGoogleSignIn: () => Promise<void>;
  onClose: () => void;
}

export function FriendsModal({
  profile,
  onProfileChange,
  onGoogleSignIn,
  onClose,
}: FriendsModalProps) {
  const [entries, setEntries] = useState<FriendLeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<{ kind: 'info' | 'success' | 'error'; text: string } | null>(
    null
  );
  const [copied, setCopied] = useState(false);

  const loadBoard = async (p: PlayerProfile) => {
    setLoading(true);
    const board = await fetchLeaderboard(p);
    setEntries(board);
    setLoading(false);
  };

  useEffect(() => {
    void loadBoard(profile);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile.uid, profile.highScore, profile.friends.length, profile.equipped]);

  const handleAddFriend = async (e: FormEvent) => {
    e.preventDefault();
    setStatus(null);
    const res = await addFriendByQuery(profile, query);
    if (res.ok) {
      onProfileChange(res.profile);
      setQuery('');
      setStatus({ kind: 'success', text: res.message });
      await loadBoard(res.profile);
    } else {
      setStatus({ kind: 'error', text: res.error });
    }
  };

  const handleRemoveFriend = async (friendUid: string) => {
    const next = await removeFriend(profile, friendUid);
    onProfileChange(next);
    setStatus({ kind: 'info', text: 'החבר הוסר מהרשימה.' });
    await loadBoard(next);
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(profile.friendCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setStatus({ kind: 'info', text: `קוד החבר שלך: ${profile.friendCode}` });
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="חברים ושיאים">
      <div className="modal-card wide" id="friends-modal">
        <div className="modal-header-row">
          <h2 className="modal-title">🏆 חברים ושיאים</h2>
          <button
            type="button"
            id="close-friends-btn"
            className="close-btn"
            onClick={onClose}
            aria-label="סגור טבלת שיאים"
          >
            ✕
          </button>
        </div>

        <div className="code-chip-row">
          <span>קוד החבר שלך להזמנה:</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span className="friend-code-val" id="my-friend-code">
              {profile.friendCode}
            </span>
            <button
              type="button"
              className="btn-secondary"
              style={{ padding: '4px 10px', fontSize: '0.74rem' }}
              onClick={handleCopyCode}
            >
              {copied ? 'הועתק!' : 'העתק'}
            </button>
          </div>
        </div>

        <form className="friend-search-form" onSubmit={handleAddFriend}>
          <input
            type="text"
            id="friend-search-input"
            className="text-input"
            placeholder="@username או קוד LR-XXXX"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoCapitalize="none"
            autoCorrect="off"
          />
          <button type="submit" id="add-friend-btn" className="btn-dock accent-sky">
            הוסף
          </button>
        </form>

        {status && <div className={`status-banner ${status.kind}`}>{status.text}</div>}

        {profile.isGuest && (
          <div
            className="status-banner info"
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}
          >
            <span style={{ textAlign: 'right' }}>
              התחברו עם Google כדי לסנכרן שיאים עם חברים אמיתיים בענן!
            </span>
            <button
              type="button"
              id="friends-google-btn"
              className="btn-google"
              style={{ padding: '6px 10px', fontSize: '0.76rem', flexShrink: 0 }}
              onClick={() => void onGoogleSignIn()}
            >
              <GoogleGIcon />
              <span>סנכרן</span>
            </button>
          </div>
        )}

        <div className="leaderboard-list" aria-label="השוואת חברים">
          {loading ? (
            <div className="modal-subtitle" style={{ padding: 14 }}>
              טוען את הטבלה מהמזח...
            </div>
          ) : (
            entries.map((entry, idx) => {
              const rank = idx + 1;
              const badges = getEquippedBadges(entry.equipped);
              const canRemove = !entry.isCurrentUser && profile.friends.includes(entry.uid);
              return (
                <div
                  key={entry.uid}
                  className={`leaderboard-row ${entry.isCurrentUser ? 'me' : ''}`}
                  id={`lb-row-${entry.username}`}
                >
                  <div className={`rank-badge ${rank <= 3 ? `r${rank}` : ''}`}>
                    {rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : rank}
                  </div>
                  <div className="lb-player">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                      <span className="lb-handle">@{entry.username}</span>
                      {entry.isCurrentUser && (
                        <span style={{ fontSize: '0.66rem', fontWeight: 900, color: '#b45309' }}>
                          (אתה)
                        </span>
                      )}
                      {canRemove && (
                        <button
                          type="button"
                          id={`remove-friend-${entry.username}`}
                          aria-label={`הסר את ${entry.username}`}
                          onClick={() => void handleRemoveFriend(entry.uid)}
                          style={{
                            border: 'none',
                            background: 'transparent',
                            color: '#94a3b8',
                            cursor: 'pointer',
                            fontWeight: 900,
                            fontSize: '0.78rem',
                            padding: '0 3px',
                          }}
                        >
                          ✕
                        </button>
                      )}
                    </div>
                    <div className="lb-sub">
                      <span>{entry.displayName}</span>
                      {badges.slice(0, 3).map((b) => (
                        <span key={b.id} className="lb-gear-chip" title={b.name}>
                          {b.emoji}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="lb-stats">
                    <div className="lb-score">{entry.highScore.toLocaleString('he-IL')}</div>
                    <div className="lb-dist">{entry.bestDistance} מ׳</div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

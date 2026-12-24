import { FormEvent, useEffect, useState } from 'react';
import { getEquippedBadges, getShopItem } from '../game/shopCatalog';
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

  const myFriendsEntries = entries.filter((e) => !e.isSampleRival);
  const suggestedEntries = entries.filter((e) => e.isSampleRival);

  const renderRow = (entry: FriendLeaderboardEntry, rank: number) => {
    const badges = getEquippedBadges(entry.equipped);
    const canRemove = !entry.isCurrentUser && profile.friends.includes(entry.uid);
    return (
      <div
        key={entry.uid}
        className={`leader-row ${entry.isCurrentUser ? 'me' : ''}`}
        id={`lb-row-${entry.username}`}
      >
        <div className={`leader-rank ${rank <= 3 ? `r${rank}` : ''}`}>
          {rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : rank}
        </div>

        <div className="leader-avatar" aria-hidden="true">
          {entry.photoURL ? (
            <img src={entry.photoURL} alt="" />
          ) : (
            (entry.username[0] ?? 'ל').toUpperCase()
          )}
        </div>

        <div className="leader-info">
          <div className="leader-name-row">
            <span className="leader-name">{entry.displayName}</span>
            {entry.isCurrentUser && <span className="leader-tag me">אתה</span>}
            {entry.isSampleRival && <span className="leader-tag bot">בוט</span>}
            {badges.filter((b) => getShopItem(b.id)?.category !== 'music').length > 0 && (
              <span className="leader-gear" aria-hidden="true">
                {badges
                  .filter((b) => getShopItem(b.id)?.category !== 'music')
                  .slice(0, 3)
                  .map((b) => b.emoji)
                  .join(' ')}
              </span>
            )}
          </div>
          <div className="leader-meta">
            <span dir="ltr" className="bidi-handle">
              @{entry.username}
            </span>
          </div>
        </div>

        <div className="leader-score-col">
          <div className="leader-score">{entry.highScore.toLocaleString('he-IL')}</div>
          <div className="leader-dist">{entry.bestDistance} מ׳</div>
        </div>

        {canRemove && (
          <button
            type="button"
            id={`remove-friend-${entry.username}`}
            className="leader-remove-btn"
            aria-label={`הסר את ${entry.username}`}
            onClick={() => void handleRemoveFriend(entry.uid)}
          >
            ✕
          </button>
        )}
      </div>
    );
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
          <span>קוד ההזמנה שלך:</span>
          <div className="code-chip-actions">
            <span className="friend-code-val" id="my-friend-code" dir="ltr">
              {profile.friendCode}
            </span>
            <button
              type="button"
              id="copy-friend-code-btn"
              className="btn-secondary compact"
              onClick={handleCopyCode}
            >
              {copied ? 'הועתק ✓' : 'העתק'}
            </button>
          </div>
        </div>

        <form className="friends-search-form" onSubmit={handleAddFriend}>
          <input
            type="text"
            id="friend-search-input"
            className="friends-input"
            placeholder="@username או קוד LR-XXXX"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoCapitalize="none"
            autoCorrect="off"
          />
          <button type="submit" id="add-friend-btn" className="btn-dock accent-sky compact-btn">
            הוסף
          </button>
        </form>

        {status && <div className={`status-banner ${status.kind}`}>{status.text}</div>}

        {profile.isGuest && (
          <div className="status-banner info sync-banner">
            <span>התחברו עם Google כדי לסנכרן שיאים עם חברים אמיתיים!</span>
            <button
              type="button"
              id="friends-google-btn"
              className="btn-google compact"
              onClick={() => void onGoogleSignIn()}
            >
              <GoogleGIcon />
              <span>סנכרן</span>
            </button>
          </div>
        )}

        <div className="leaderboard-list" aria-label="השוואת חברים">
          {loading ? (
            <div className="modal-subtitle" style={{ padding: 14, textAlign: 'center' }}>
              טוען את הטבלה מהמזח...
            </div>
          ) : (
            <>
              <div className="lb-section-title">החברים שלי ({myFriendsEntries.length})</div>
              {myFriendsEntries.map((entry, idx) => renderRow(entry, idx + 1))}

              {suggestedEntries.length > 0 && (
                <>
                  <div className="lb-section-title">שחקנים מומלצים</div>
                  {suggestedEntries.map((entry, idx) =>
                    renderRow(entry, myFriendsEntries.length + idx + 1)
                  )}
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

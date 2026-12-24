import { useEffect, useRef, useState } from 'react';
import { drawShopPreviewLeroy } from '../game/animation';
import { GameAssets } from '../game/assets';
import {
  CosmeticSlot,
  getUpgradeNextPrice,
  MusicTrackId,
  SHOP_CATEGORIES,
  SHOP_ITEMS,
  ShopCategory,
  UPGRADE_DEFS,
  UpgradeId,
} from '../game/shopCatalog';
import { PlayerProfile } from '../game/types';

interface ShopModalProps {
  assets: GameAssets;
  profile: PlayerProfile;
  previewingTrackId: MusicTrackId | null;
  audioNeedsTap?: boolean;
  previewLyric: string | null;
  onBuy: (itemId: string) => { ok: true } | { ok: false; error: string };
  onBuyUpgrade: (upgradeId: UpgradeId) => { ok: true } | { ok: false; error: string };
  onToggleEquip: (itemId: string) => void;
  onToggleShuffle: () => void;
  onToggleLyricsTicker: () => void;
  onPreviewTrack: (trackId: MusicTrackId) => void;
  onStopPreview: () => void;
  onClose: () => void;
}

export function ShopModal({
  assets,
  profile,
  previewingTrackId,
  audioNeedsTap = false,
  previewLyric,
  onBuy,
  onBuyUpgrade,
  onToggleEquip,
  onToggleShuffle,
  onToggleLyricsTicker,
  onPreviewTrack,
  onStopPreview,
  onClose,
}: ShopModalProps) {
  const [category, setCategory] = useState<ShopCategory>('outfit');
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const equippedRef = useRef(profile.equipped);
  const assetsRef = useRef(assets);

  equippedRef.current = profile.equipped;
  assetsRef.current = assets;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const start = performance.now();

    const loop = (now: number) => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(rect.width));
      const h = Math.max(1, Math.round(rect.height));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawShopPreviewLeroy(ctx, assetsRef.current, equippedRef.current, w, h, (now - start) / 1000);
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const filteredItems = SHOP_ITEMS.filter((item) => item.category === category);

  const handleBuy = (itemId: string, name: string) => {
    const res = onBuy(itemId);
    if (res.ok) {
      setFeedback({ kind: 'success', text: `תתחדש! "${name}" נרכש והופעל ✨` });
    } else {
      setFeedback({ kind: 'error', text: res.error });
    }
  };

  const handleUpgrade = (upgradeId: UpgradeId, name: string, nextLevel: number) => {
    const res = onBuyUpgrade(upgradeId);
    if (res.ok) {
      setFeedback({ kind: 'success', text: `שודרג! "${name}" עלה לרמה ${nextLevel} ⚡` });
    } else {
      setFeedback({ kind: 'error', text: res.error });
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="החנות של לירוי">
      <div className="modal-card wide" id="shop-modal">
        <div className="modal-header-row">
          <h2 className="modal-title">🛍️ החנות של לירוי</h2>
          <button
            type="button"
            id="close-shop-btn"
            className="close-btn"
            onClick={() => {
              onStopPreview();
              onClose();
            }}
            aria-label="סגור חנות"
          >
            ✕
          </button>
        </div>

        <div className="shop-preview-wrap">
          <canvas ref={canvasRef} className="shop-preview-canvas" id="shop-preview-canvas" />
          <div className="shop-wallet-chip" id="shop-wallet-balance">
            <img src={assets.coinDataUrl} alt="" draggable={false} />
            <span>{profile.coinsBalance.toLocaleString('he-IL')}</span>
          </div>
        </div>

        {feedback && <div className={`status-banner ${feedback.kind}`}>{feedback.text}</div>}

        <div className="shop-tabs" role="tablist" aria-label="קטגוריות חנות">
          {SHOP_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={category === cat.id}
              id={`shop-tab-${cat.id}`}
              className={`shop-tab ${category === cat.id ? 'active' : ''}`}
              onClick={() => {
                setCategory(cat.id);
                setFeedback(null);
              }}
            >
              <span>{cat.emoji}</span>
              <span>{cat.label}</span>
            </button>
          ))}
        </div>

        <div className="shop-items-list">
          {category === 'music' && (
            <>
              <div className="music-toggles-row" id="shop-music-toggles">
                <button
                  type="button"
                  id="shop-shuffle-btn"
                  className={`music-toggle-card ${profile.shuffleTracks ? 'active' : ''}`}
                  onClick={onToggleShuffle}
                >
                  <span>🔀 ערבוב שירים בבעלותי</span>
                  <span className="toggle-state">{profile.shuffleTracks ? 'פעיל ✓' : 'כבוי'}</span>
                </button>
                <button
                  type="button"
                  id="shop-lyrics-btn"
                  className={`music-toggle-card ${profile.showLyricsTicker ? 'active' : ''}`}
                  onClick={onToggleLyricsTicker}
                >
                  <span>💬 שורות מהשיר</span>
                  <span className="toggle-state">{profile.showLyricsTicker ? 'פעיל ✓' : 'כבוי'}</span>
                </button>
              </div>
              {audioNeedsTap && (
                <div className="status-banner error" id="shop-audio-tap-hint" role="status">
                  🔊 הקישו שוב על ▶ להפעלת שמע
                </div>
              )}
              {previewingTrackId && previewLyric && (
                <div className="shop-preview-lyric" id="shop-preview-lyric" role="status">
                  <span>♪</span>
                  <span>{previewLyric}</span>
                </div>
              )}
            </>
          )}

          {category === 'upgrade'
            ? UPGRADE_DEFS.map((upg) => {
                const currentLevel = profile.upgrades[upg.id] ?? 0;
                const price = getUpgradeNextPrice(upg.id, currentLevel);
                const isMax = currentLevel >= upg.maxLevel || price === null;
                const canAfford = price !== null && profile.coinsBalance >= price;

                return (
                  <div
                    key={upg.id}
                    className={`shop-item-row ${isMax ? 'equipped' : ''}`}
                    id={`shop-item-${upg.id}`}
                  >
                    <div className="shop-item-badge" style={{ backgroundColor: upg.accentColor }}>
                      {upg.badgeEmoji}
                    </div>
                    <div className="shop-item-info">
                      <div className="shop-item-name">
                        {upg.name}{' '}
                        <span className="upgrade-lvl-tag">
                          רמה {currentLevel}/{upg.maxLevel}
                        </span>
                      </div>
                      <div className="shop-item-desc">{upg.description}</div>
                      <div className="upgrade-bars" aria-hidden="true">
                        {Array.from({ length: upg.maxLevel }, (_, idx) => (
                          <span
                            key={idx}
                            className={`upgrade-bar-seg ${idx < currentLevel ? 'filled' : ''}`}
                          />
                        ))}
                      </div>
                    </div>

                    {isMax ? (
                      <span className="shop-max-pill">מקסימום ✓</span>
                    ) : (
                      <button
                        type="button"
                        id={`buy-${upg.id}`}
                        className="shop-action-btn buy"
                        disabled={!canAfford}
                        onClick={() => handleUpgrade(upg.id, upg.name, currentLevel + 1)}
                      >
                        <img src={assets.coinDataUrl} alt="" style={{ width: 15, height: 15 }} />
                        <span>{price}</span>
                      </button>
                    )}
                  </div>
                );
              })
            : filteredItems.map((item) => {
                const isMusic = item.category === 'music';
                const owned = isMusic
                  ? Boolean(item.isDefaultFree) || profile.ownedTracks.includes(item.id as MusicTrackId)
                  : Boolean(item.isDefaultFree) || profile.ownedItems.includes(item.id);
                const slot: CosmeticSlot = item.slot ?? (item.category as CosmeticSlot);
                const equipped = isMusic
                  ? profile.selectedTrack === item.id
                  : profile.equipped[slot] === item.id;
                const canAfford = profile.coinsBalance >= item.price;
                const isPreviewing = isMusic && previewingTrackId === item.id;

                return (
                  <div
                    key={item.id}
                    className={`shop-item-row ${equipped ? 'equipped' : ''}`}
                    id={`shop-item-${item.id}`}
                  >
                    <div className="shop-item-badge" style={{ backgroundColor: item.accentColor }}>
                      {item.badgeEmoji}
                    </div>
                    <div className="shop-item-info">
                      <div className="shop-item-name">
                        {item.name}
                        {item.isDefaultFree ? (
                          <span className="free-tag">חינם</span>
                        ) : (
                          isMusic && owned && <span className="owned-tag">בבעלותך</span>
                        )}
                      </div>
                      {isMusic && item.genreTag && (
                        <div className="genre-bpm-tag" dir="ltr">
                          {item.genreTag}
                        </div>
                      )}
                      <div className="shop-item-desc">{item.description}</div>
                    </div>

                    <div className="shop-row-actions">
                      {isMusic && (
                        <button
                          type="button"
                          id={`preview-${item.id}`}
                          className={`shop-preview-btn ${isPreviewing ? 'playing' : ''}`}
                          onClick={() =>
                            isPreviewing
                              ? onStopPreview()
                              : onPreviewTrack(item.id as MusicTrackId)
                          }
                          aria-label={isPreviewing ? `עצור תצוגה של ${item.name}` : `נגן תצוגה של ${item.name}`}
                          title={isPreviewing ? 'עצור' : 'השמע טעימה'}
                        >
                          {isPreviewing ? (
                            <span className="eq-bars" aria-hidden="true">
                              <span />
                              <span />
                              <span />
                            </span>
                          ) : (
                            '▶'
                          )}
                        </button>
                      )}

                      {!owned ? (
                        <button
                          type="button"
                          id={`buy-${item.id}`}
                          className="shop-action-btn buy"
                          disabled={!canAfford}
                          onClick={() => handleBuy(item.id, item.name)}
                        >
                          <img src={assets.coinDataUrl} alt="" style={{ width: 15, height: 15 }} />
                          <span>{item.price}</span>
                        </button>
                      ) : equipped ? (
                        isMusic ? (
                          <span className="shop-active-pill">פעיל ✓</span>
                        ) : (
                          <button
                            type="button"
                            id={`equip-${item.id}`}
                            className="shop-action-btn unequip"
                            onClick={() => onToggleEquip(item.id)}
                          >
                            הסר
                          </button>
                        )
                      ) : (
                        <button
                          type="button"
                          id={`equip-${item.id}`}
                          className="shop-action-btn equip"
                          onClick={() => onToggleEquip(item.id)}
                        >
                          {isMusic ? 'בחר שיר' : 'הלבש'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
        </div>
      </div>
    </div>
  );
}

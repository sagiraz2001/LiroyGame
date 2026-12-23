import { useEffect, useRef, useState } from 'react';
import { drawShopPreviewLeroy } from '../game/animation';
import { GameAssets } from '../game/assets';
import { SHOP_CATEGORIES, SHOP_ITEMS, ShopCategory } from '../game/shopCatalog';
import { PlayerProfile } from '../game/types';

interface ShopModalProps {
  assets: GameAssets;
  profile: PlayerProfile;
  onBuy: (itemId: string) => { ok: true } | { ok: false; error: string };
  onToggleEquip: (itemId: string) => void;
  onClose: () => void;
}

export function ShopModal({ assets, profile, onBuy, onToggleEquip, onClose }: ShopModalProps) {
  const [category, setCategory] = useState<ShopCategory>('hat');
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
      setFeedback({ kind: 'success', text: `תתחדש! "${name}" נקנה והולבש על לירוי ✨` });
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
            onClick={onClose}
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
          {filteredItems.map((item) => {
            const owned = profile.ownedItems.includes(item.id);
            const equipped = profile.equipped[item.category] === item.id;
            const canAfford = profile.coinsBalance >= item.price;

            return (
              <div key={item.id} className={`shop-item-row ${equipped ? 'equipped' : ''}`} id={`shop-item-${item.id}`}>
                <div className="shop-item-badge" style={{ backgroundColor: item.accentColor }}>
                  {item.badgeEmoji}
                </div>
                <div className="shop-item-info">
                  <div className="shop-item-name">{item.name}</div>
                  <div className="shop-item-desc">{item.description}</div>
                </div>
                {!owned ? (
                  <button
                    type="button"
                    id={`buy-${item.id}`}
                    className="shop-action-btn buy"
                    disabled={!canAfford}
                    onClick={() => handleBuy(item.id, item.name)}
                  >
                    <span>🪙</span>
                    <span>{item.price}</span>
                  </button>
                ) : equipped ? (
                  <button
                    type="button"
                    id={`equip-${item.id}`}
                    className="shop-action-btn unequip"
                    onClick={() => onToggleEquip(item.id)}
                  >
                    הסר
                  </button>
                ) : (
                  <button
                    type="button"
                    id={`equip-${item.id}`}
                    className="shop-action-btn equip"
                    onClick={() => onToggleEquip(item.id)}
                  >
                    הלבש
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { useModalMotionClass } from './AnimatedModal';
import { drawShopPreviewLeroy } from '../game/animation';
import { GameAssets } from '../game/assets';
import {
  CosmeticSlot,
  DEFAULT_SKIN_ID,
  FISH_EXCLUSIVES,
  FISH_MARKET_CONSUMABLES,
  FISH_REVIVE_TOKEN_PRICE,
  getShopItem,
  getUpgradeNextPrice,
  HOVERBOARD_CHARGE_COINS,
  HOVERBOARD_CHARGE_FISH,
  HOVERBOARD_DEFS,
  isSkinId,
  MAX_HOVERBOARDS,
  MusicTrackId,
  PIER_CHEST_FISH_COST,
  SHOP_CATEGORIES,
  SHOP_ITEMS,
  ShopCategory,
  SkinId,
  UPGRADE_DEFS,
  UpgradeId,
} from '../game/shopCatalog';
import {
  DEFAULT_WORLD_ID,
  WORLD_CATALOG,
  WorldId,
} from '../game/worlds';
import { ConsumableId, FishExclusiveId, HoverboardId, PlayerProfile } from '../game/types';
import { type PierLootChestReward } from '../services/profileService';
import {
  BagIcon,
  BoltIcon,
  ChestIcon,
  CrownIcon,
  FishHookIcon,
  FishIcon,
  FlameIcon,
  GlobeIcon,
  MagnetIcon,
  MusicOnIcon,
  ShieldIcon,
  SparkleIcon,
  TargetIcon,
  TrophyIcon,
} from './Icons';

interface ShopModalProps {
  assets: GameAssets;
  profile: PlayerProfile;
  previewingTrackId: MusicTrackId | null;
  audioNeedsTap?: boolean;
  previewLyric: string | null;
  hasVocalTrack?: (trackId: MusicTrackId) => boolean;
  onBuy: (itemId: string) => { ok: true } | { ok: false; error: string };
  onBuyUpgrade: (upgradeId: UpgradeId) => { ok: true } | { ok: false; error: string };
  onBuyWorld?: (worldId: WorldId) => { ok: true } | { ok: false; error: string };
  onEquipWorld?: (worldId: WorldId) => void;
  onToggleEquip: (itemId: string) => void;
  onToggleShuffle: () => void;
  onToggleLyricsTicker?: () => void;
  onPreviewTrack: (trackId: MusicTrackId) => void;
  onStopPreview: () => void;
  onBuyConsumable?: (id: ConsumableId) => { ok: true } | { ok: false; error: string };
  onToggleArmConsumable?: (id: ConsumableId) => void;
  onBuyReviveToken?: () => { ok: true } | { ok: false; error: string };
  onBuyFishExclusive?: (id: FishExclusiveId) => { ok: true } | { ok: false; error: string };
  onOpenPierChest?: () => { ok: true; reward: PierLootChestReward } | { ok: false; error: string };
  onEquipLegendTitle?: () => void;
  onBuyHoverboardCharge?: (currency: 'coins' | 'fish') => { ok: true } | { ok: false; error: string };
  onBuyHoverboardSkin?: (id: HoverboardId) => { ok: true } | { ok: false; error: string };
  onEquipHoverboardSkin?: (id: HoverboardId) => void;
  onToggleShuffleLoadout?: () => void;
  onClose: () => void;
}

export function ShopModal({
  assets,
  profile,
  previewingTrackId,
  audioNeedsTap = false,
  previewLyric,
  hasVocalTrack,
  onBuy,
  onBuyUpgrade,
  onBuyWorld,
  onEquipWorld,
  onToggleEquip,
  onToggleShuffle,
  onPreviewTrack,
  onStopPreview,
  onBuyConsumable,
  onToggleArmConsumable,
  onBuyReviveToken,
  onBuyFishExclusive,
  onOpenPierChest,
  onEquipLegendTitle,
  onBuyHoverboardCharge,
  onBuyHoverboardSkin,
  onEquipHoverboardSkin,
  onToggleShuffleLoadout,
  onClose,
}: ShopModalProps) {
  const [category, setCategory] = useState<ShopCategory>('outfit');
  const [chestReward, setChestReward] = useState<PierLootChestReward | null>(null);
  const [previewSkinId, setPreviewSkinId] = useState<SkinId>(() =>
    isSkinId(profile.equipped.skin ?? '') ? (profile.equipped.skin as SkinId) : DEFAULT_SKIN_ID
  );
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewGear = {
    ...profile.equipped,
    skin:
      category === 'outfit'
        ? previewSkinId
        : isSkinId(profile.equipped.skin ?? '')
          ? profile.equipped.skin
          : DEFAULT_SKIN_ID,
  };
  const equippedRef = useRef(previewGear);
  const assetsRef = useRef(assets);

  equippedRef.current = previewGear;
  assetsRef.current = assets;

  useEffect(() => {
    if (isSkinId(profile.equipped.skin ?? '')) {
      setPreviewSkinId(profile.equipped.skin as SkinId);
    }
  }, [profile.equipped.skin]);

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
  const previewSkinItem = getShopItem(previewGear.skin ?? DEFAULT_SKIN_ID);
  const isPreviewSkinEquipped = (profile.equipped.skin ?? DEFAULT_SKIN_ID) === previewGear.skin;

  const handleBuy = (itemId: string, name: string) => {
    const res = onBuy(itemId);
    if (res.ok) {
      if (isSkinId(itemId)) {
        setPreviewSkinId(itemId);
      }
      setFeedback({ kind: 'success', text: `תתחדש! "${name}" נרכש והופעל` });
    } else {
      setFeedback({ kind: 'error', text: res.error });
    }
  };

  const handleUpgrade = (upgradeId: UpgradeId, name: string, nextLevel: number) => {
    const res = onBuyUpgrade(upgradeId);
    if (res.ok) {
      setFeedback({ kind: 'success', text: `שודרג! "${name}" עלה לרמה ${nextLevel}` });
    } else {
      setFeedback({ kind: 'error', text: res.error });
    }
  };

  const motionClass = useModalMotionClass();
  return (
    <div className={`modal-backdrop ${motionClass}`} role="dialog" aria-modal="true" aria-label="החנות של לירוי">
      <div className="modal-card wide" id="shop-modal">
        <div className="modal-header-row">
          <h2 className="modal-title">
            <BagIcon />
            <span>החנות של לירוי</span>
          </h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              type="button"
              id="shop-shuffle-loadout-btn"
              onClick={onToggleShuffleLoadout}
              style={{
                appearance: 'none',
                border: `1px solid ${profile.shuffleLoadout ? '#00D4FF' : 'rgba(148,163,184,0.3)'}`,
                borderRadius: 999,
                padding: '5px 10px',
                background: profile.shuffleLoadout ? 'rgba(0,212,255,0.2)' : 'rgba(15,23,42,0.7)',
                color: profile.shuffleLoadout ? '#7DD3FC' : '#CBD5E1',
                fontFamily: 'var(--font-main)',
                fontSize: '0.72rem',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              {profile.shuffleLoadout ? 'מצב אקראי ✓' : 'מצב אקראי בכל ריצה'}
            </button>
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
        </div>

        <div className="shop-body-layout">
          <div className="shop-preview-col">
            <div className="shop-preview-wrap">
              <canvas ref={canvasRef} className="shop-preview-canvas" id="shop-preview-canvas" />
              <div key={`coins-${profile.coinsBalance}`} className="shop-wallet-chip balance-pop" id="shop-wallet-balance">
                <img src={assets.coinDataUrl} alt="" draggable={false} />
                <span className="tabular-nums">{profile.coinsBalance.toLocaleString('he-IL')}</span>
              </div>
              <div
                key={`fish-${profile.fishBalance ?? 0}`}
                className="shop-wallet-chip balance-pop"
                id="shop-fish-balance"
                style={{
                  left: 'auto',
                  right: 10,
                  borderColor: 'rgba(0, 212, 255, 0.45)',
                  color: '#7DD3FC',
                }}
              >
                <FishIcon size={15} color="#00D4FF" />
                <span className="tabular-nums">{(profile.fishBalance ?? 0).toLocaleString('he-IL')}</span>
              </div>
              {previewSkinItem && (
                <div key={previewSkinItem.id} className="shop-preview-label shop-preview-pop" id="shop-preview-skin-name">
                  <span>{previewSkinItem.name}</span>
                  <span className={`shop-preview-badge ${isPreviewSkinEquipped ? 'active' : ''}`}>
                    {isPreviewSkinEquipped ? 'פעיל' : 'תצוגה'}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="shop-catalog-col">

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
              onClick={(e) => {
                setCategory(cat.id);
                setFeedback(null);
                e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
              }}
            >
              {cat.id === 'outfit' ? (
                <CrownIcon />
              ) : cat.id === 'fish_market' ? (
                <FishIcon />
              ) : cat.id === 'trail' ? (
                <SparkleIcon />
              ) : cat.id === 'effect' ? (
                <TrophyIcon />
              ) : cat.id === 'world' ? (
                <GlobeIcon />
              ) : cat.id === 'upgrade' ? (
                <BoltIcon />
              ) : (
                <MusicOnIcon />
              )}
              <span>{cat.label}</span>
            </button>
          ))}
        </div>

        <div className="shop-items-list tab-panel-animate" key={category}>
          {category === 'fish_market' && (
            <div className="fish-market-wrap" id="fish-market-panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {chestReward && (
                <div
                  className="pier-chest-reward-banner"
                  id="pier-chest-reward-banner"
                  role="status"
                  style={{
                    background: 'linear-gradient(135deg, rgba(255, 184, 0, 0.18), rgba(0, 212, 255, 0.18))',
                    border: '1.5px solid #FFB800',
                    borderRadius: 14,
                    padding: '10px 12px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                  }}
                >
                  <ChestIcon size={26} color="#FFB800" />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 900, fontSize: '0.88rem', color: '#FEF08A' }}>
                      {chestReward.title}
                    </div>
                    <div style={{ fontSize: '0.76rem', color: '#E2E8F0' }}>{chestReward.subtitle}</div>
                  </div>
                </div>
              )}

              {/* Pillar A: Pre-Run Consumable Boosts */}
              <div className="fish-market-section-title" style={{ fontSize: '0.78rem', fontWeight: 900, color: '#00D4FF' }}>
                בוסטים לריצה הבאה (עד 9 במלאי)
              </div>
              {FISH_MARKET_CONSUMABLES.map((c) => {
                const qty = profile.consumables?.[c.id] ?? 0;
                const armed = Boolean(profile.armedConsumables?.[c.id]);
                const isMax = qty >= c.maxQty;
                const canAfford = (profile.fishBalance ?? 0) >= c.priceFish;
                return (
                  <div key={c.id} className={`shop-item-row ${armed ? 'equipped' : ''}`} id={`shop-item-${c.id}`}>
                    <div className="shop-item-badge" style={{ backgroundColor: c.accentColor }}>
                      {c.id === 'boost_start_shield' ? (
                        <ShieldIcon size={21} color="#0B0F17" />
                      ) : c.id === 'boost_x2_start' ? (
                        <FlameIcon size={21} color="#0B0F17" />
                      ) : (
                        <BoltIcon size={21} color="#0B0F17" />
                      )}
                    </div>
                    <div className="shop-item-info">
                      <div className="shop-item-name">
                        <span>{c.name}</span>
                        <span className="upgrade-lvl-tag" dir="ltr">
                          {qty}/{c.maxQty}
                        </span>
                      </div>
                      <div className="shop-item-desc">{c.description}</div>
                    </div>
                    <div className="shop-row-actions" style={{ display: 'flex', gap: 5 }}>
                      {qty > 0 && (
                        <button
                          type="button"
                          id={`toggle-arm-${c.id}`}
                          className={`shop-action-btn ${armed ? 'unequip' : 'equip'}`}
                          onClick={() => onToggleArmConsumable?.(c.id)}
                          style={{ padding: '6px 9px', fontSize: '0.72rem' }}
                        >
                          {armed ? 'חמוש ✓' : 'חמש'}
                        </button>
                      )}
                      {isMax ? (
                        <span className="shop-max-pill">מקסימום</span>
                      ) : (
                        <button
                          type="button"
                          id={`buy-${c.id}`}
                          className="shop-action-btn buy"
                          disabled={!canAfford}
                          onClick={() => {
                            const res = onBuyConsumable?.(c.id);
                            if (res?.ok) {
                              setFeedback({ kind: 'success', text: `נרכש "${c.name}"!` });
                            } else if (res && !res.ok) {
                              setFeedback({ kind: 'error', text: res.error });
                            }
                          }}
                          style={{
                            background: 'linear-gradient(180deg, #00D4FF 0%, #0284C7 100%)',
                            color: '#0B0F17',
                          }}
                        >
                          <FishIcon size={14} color="#0B0F17" />
                          <span>{c.priceFish}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Hoverboards: Charges + 4 Skins */}
              <div className="fish-market-section-title" style={{ fontSize: '0.78rem', fontWeight: 900, color: '#00D4FF', marginTop: 4 }}>
                גלשן מרחף (דאבל-טאפ בריצה · {profile.hoverboards ?? 2}/{MAX_HOVERBOARDS})
              </div>
              <div className="shop-item-row" id="shop-item-hoverboard_charge">
                <div className="shop-item-badge" style={{ backgroundColor: '#00D4FF' }}>
                  <BoltIcon size={21} color="#0B0F17" />
                </div>
                <div className="shop-item-info">
                  <div className="shop-item-name">
                    <span>טעינת גלשן מרחף</span>
                    <span className="upgrade-lvl-tag" dir="ltr">
                      {profile.hoverboards ?? 2}/{MAX_HOVERBOARDS}
                    </span>
                  </div>
                  <div className="shop-item-desc">דאבל-טאפ להפעלה ל-15ש׳ + פיצוץ מגן בעת פגיעה</div>
                </div>
                <div className="shop-row-actions" style={{ display: 'flex', gap: 5 }}>
                  {(profile.hoverboards ?? 2) >= MAX_HOVERBOARDS ? (
                    <span className="shop-max-pill">מקסימום</span>
                  ) : (
                    <>
                      <button
                        type="button"
                        id="buy-hoverboard-fish"
                        className="shop-action-btn buy"
                        disabled={(profile.fishBalance ?? 0) < HOVERBOARD_CHARGE_FISH}
                        onClick={() => {
                          const res = onBuyHoverboardCharge?.('fish');
                          if (res?.ok) setFeedback({ kind: 'success', text: 'נוסף גלשן למלאי!' });
                          else if (res && !res.ok) setFeedback({ kind: 'error', text: res.error });
                        }}
                        style={{
                          background: 'linear-gradient(180deg, #00D4FF 0%, #0284C7 100%)',
                          color: '#0B0F17',
                        }}
                      >
                        <FishIcon size={13} color="#0B0F17" />
                        <span>{HOVERBOARD_CHARGE_FISH}</span>
                      </button>
                      <button
                        type="button"
                        id="buy-hoverboard-coins"
                        className="shop-action-btn buy"
                        disabled={profile.coinsBalance < HOVERBOARD_CHARGE_COINS}
                        onClick={() => {
                          const res = onBuyHoverboardCharge?.('coins');
                          if (res?.ok) setFeedback({ kind: 'success', text: 'נוסף גלשן למלאי!' });
                          else if (res && !res.ok) setFeedback({ kind: 'error', text: res.error });
                        }}
                      >
                        <img src={assets.coinDataUrl} alt="" style={{ width: 14, height: 14 }} />
                        <span>{HOVERBOARD_CHARGE_COINS}</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {HOVERBOARD_DEFS.map((hb) => {
                const owned = Boolean(hb.isDefaultFree) || (profile.ownedHoverboards ?? ['board_classic']).includes(hb.id);
                const equipped = (profile.equippedHoverboard ?? 'board_classic') === hb.id;
                const isFish = Boolean(hb.priceFish && hb.priceFish > 0);
                const canAfford = isFish
                  ? (profile.fishBalance ?? 0) >= (hb.priceFish ?? 0)
                  : profile.coinsBalance >= (hb.priceCoins ?? 0);
                return (
                  <div key={hb.id} className={`shop-item-row ${equipped ? 'equipped' : ''}`} id={`shop-item-${hb.id}`}>
                    <div className="shop-item-badge" style={{ backgroundColor: hb.primaryColor }}>
                      <SparkleIcon size={20} color="#0B0F17" />
                    </div>
                    <div className="shop-item-info">
                      <div className="shop-item-name">
                        <span>{hb.name}</span>
                        <span className="owned-tag" style={{ background: 'rgba(0,212,255,0.14)', color: '#7DD3FC' }}>
                          {hb.rarity}
                        </span>
                      </div>
                      <div className="shop-item-desc">{hb.description}</div>
                    </div>
                    <div className="shop-row-actions">
                      {!owned ? (
                        <button
                          type="button"
                          id={`buy-${hb.id}`}
                          className="shop-action-btn buy"
                          disabled={!canAfford}
                          onClick={() => {
                            const res = onBuyHoverboardSkin?.(hb.id);
                            if (res?.ok) setFeedback({ kind: 'success', text: `תתחדש! "${hb.name}" הופעל!` });
                            else if (res && !res.ok) setFeedback({ kind: 'error', text: res.error });
                          }}
                          style={
                            isFish
                              ? { background: 'linear-gradient(180deg, #00D4FF 0%, #0284C7 100%)', color: '#0B0F17' }
                              : undefined
                          }
                        >
                          {isFish ? (
                            <>
                              <FishIcon size={13} color="#0B0F17" />
                              <span>{hb.priceFish}</span>
                            </>
                          ) : (
                            <>
                              <img src={assets.coinDataUrl} alt="" style={{ width: 14, height: 14 }} />
                              <span>{hb.priceCoins}</span>
                            </>
                          )}
                        </button>
                      ) : equipped ? (
                        <span className="shop-active-pill">פעיל ✓</span>
                      ) : (
                        <button
                          type="button"
                          id={`equip-${hb.id}`}
                          className="shop-action-btn equip"
                          onClick={() => {
                            onEquipHoverboardSkin?.(hb.id);
                            setFeedback({ kind: 'success', text: `"${hb.name}" הופעל!` });
                          }}
                        >
                          הפעל
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Pillar B: Fish Revive Token */}
              <div className="fish-market-section-title" style={{ fontSize: '0.78rem', fontWeight: 900, color: '#FFB800', marginTop: 4 }}>
                הזדמנות שנייה בדגים
              </div>
              {(() => {
                const tokens = profile.reviveTokens ?? 0;
                const isMax = tokens >= 9;
                const canAfford = (profile.fishBalance ?? 0) >= FISH_REVIVE_TOKEN_PRICE;
                return (
                  <div className="shop-item-row" id="shop-item-revive_token">
                    <div className="shop-item-badge" style={{ backgroundColor: '#FFB800' }}>
                      <ShieldIcon size={21} color="#0B0F17" />
                    </div>
                    <div className="shop-item-info">
                      <div className="shop-item-name">
                        <span>טוקן הצלה</span>
                        <span className="upgrade-lvl-tag" dir="ltr">
                          {tokens}/9
                        </span>
                      </div>
                      <div className="shop-item-desc">מאפשר המשך ריצה מיידי בחינם בעת התרסקות (עד 1 בריצה)</div>
                    </div>
                    <div className="shop-row-actions">
                      {isMax ? (
                        <span className="shop-max-pill">מקסימום</span>
                      ) : (
                        <button
                          type="button"
                          id="buy-revive_token"
                          className="shop-action-btn buy"
                          disabled={!canAfford}
                          onClick={() => {
                            const res = onBuyReviveToken?.();
                            if (res?.ok) {
                              setFeedback({ kind: 'success', text: 'נרכש טוקן הצלה!' });
                            } else if (res && !res.ok) {
                              setFeedback({ kind: 'error', text: res.error });
                            }
                          }}
                          style={{
                            background: 'linear-gradient(180deg, #00D4FF 0%, #0284C7 100%)',
                            color: '#0B0F17',
                          }}
                        >
                          <FishIcon size={14} color="#0B0F17" />
                          <span>{FISH_REVIVE_TOKEN_PRICE}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* Pillar C: Pier Loot Chest & Fish-Exclusive Items */}
              <div className="fish-market-section-title" style={{ fontSize: '0.78rem', fontWeight: 900, color: '#FDE047', marginTop: 4 }}>
                בלעדי לדייגים ותיבת שלל
              </div>

              <div className="shop-item-row" id="shop-item-pier_loot_chest">
                <div className="shop-item-badge" style={{ backgroundColor: '#FFB800' }}>
                  <ChestIcon size={21} color="#0B0F17" />
                </div>
                <div className="shop-item-info">
                  <div className="shop-item-name">
                    <span>תיבת השלל של המזח</span>
                    <span className="owned-tag" style={{ background: 'rgba(0,212,255,0.16)', color: '#7DD3FC' }}>
                      בלעדי לדגים
                    </span>
                  </div>
                  <div className="shop-item-desc">
                    שק מטבעות, בוסט XP, חבילת בוסטים לריצה או ג׳קפוט טוקן + מטבעות!
                  </div>
                </div>
                <div className="shop-row-actions">
                  <button
                    type="button"
                    id="buy-pier_loot_chest"
                    className="shop-action-btn buy"
                    disabled={(profile.fishBalance ?? 0) < PIER_CHEST_FISH_COST}
                    onClick={() => {
                      const res = onOpenPierChest?.();
                      if (res?.ok) {
                        setChestReward(res.reward);
                        setFeedback({ kind: 'success', text: res.reward.title });
                      } else if (res && !res.ok) {
                        setFeedback({ kind: 'error', text: res.error });
                      }
                    }}
                    style={{
                      background: 'linear-gradient(180deg, #FFB800 0%, #D97706 100%)',
                      color: '#0B0F17',
                    }}
                  >
                    <FishIcon size={14} color="#0B0F17" />
                    <span>{PIER_CHEST_FISH_COST}</span>
                  </button>
                </div>
              </div>

              {FISH_EXCLUSIVES.map((ex) => {
                const owned = Boolean(profile.ownedFishExclusives?.includes(ex.id));
                const canAfford = (profile.fishBalance ?? 0) >= ex.priceFish;
                const isEquipped =
                  ex.id === 'title_fishing_legend'
                    ? profile.equippedTitle === 'אגדת החכה'
                    : ex.id === 'fx_golden_fish_shower'
                      ? profile.equipped.effect === 'fx_golden_fish_shower'
                      : profile.equipped.trail === 'trail_golden_fish_bubbles';

                return (
                  <div key={ex.id} className={`shop-item-row ${isEquipped ? 'equipped' : ''}`} id={`shop-item-ex-${ex.id}`}>
                    <div className="shop-item-badge" style={{ backgroundColor: ex.accentColor }}>
                      {ex.id === 'title_fishing_legend' ? (
                        <CrownIcon size={21} color="#0B0F17" />
                      ) : ex.id === 'fx_golden_fish_shower' ? (
                        <TrophyIcon size={21} color="#0B0F17" />
                      ) : (
                        <SparkleIcon size={21} color="#0B0F17" />
                      )}
                    </div>
                    <div className="shop-item-info">
                      <div className="shop-item-name">
                        <span>{ex.name}</span>
                        <span className="owned-tag" style={{ background: 'rgba(0,212,255,0.16)', color: '#7DD3FC' }}>
                          בלעדי לדגים · {ex.rarity}
                        </span>
                      </div>
                      <div className="shop-item-desc">{ex.description}</div>
                    </div>
                    <div className="shop-row-actions">
                      {!owned ? (
                        <button
                          type="button"
                          id={`buy-ex-${ex.id}`}
                          className="shop-action-btn buy"
                          disabled={!canAfford}
                          onClick={() => {
                            const res = onBuyFishExclusive?.(ex.id);
                            if (res?.ok) {
                              setFeedback({ kind: 'success', text: `תתחדש! "${ex.name}" נרכש והופעל!` });
                            } else if (res && !res.ok) {
                              setFeedback({ kind: 'error', text: res.error });
                            }
                          }}
                          style={{
                            background: 'linear-gradient(180deg, #00D4FF 0%, #0284C7 100%)',
                            color: '#0B0F17',
                          }}
                        >
                          <FishIcon size={14} color="#0B0F17" />
                          <span>{ex.priceFish}</span>
                        </button>
                      ) : isEquipped ? (
                        <span className="shop-active-pill">פעיל ✓</span>
                      ) : (
                        <button
                          type="button"
                          id={`equip-ex-${ex.id}`}
                          className="shop-action-btn equip"
                          onClick={() => {
                            if (ex.id === 'title_fishing_legend') {
                              onEquipLegendTitle?.();
                            } else {
                              onToggleEquip(ex.id);
                            }
                            setFeedback({ kind: 'success', text: `"${ex.name}" הופעל!` });
                          }}
                        >
                          הפעל
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {category === 'world' &&
            WORLD_CATALOG.map((w) => {
              const owned =
                Boolean(w.isDefaultFree) ||
                (profile.ownedWorlds ?? [DEFAULT_WORLD_ID]).includes(w.id);
              const equipped = (profile.equippedWorld ?? DEFAULT_WORLD_ID) === w.id;
              const canAfford = profile.coinsBalance >= w.price;

              return (
                <div
                  key={w.id}
                  className={`shop-item-row world-shop-row ${equipped ? 'equipped' : ''}`}
                  id={`shop-item-world-${w.id}`}
                >
                  <div
                    className="world-preview-swatch"
                    style={{
                      background: `linear-gradient(135deg, ${w.previewStops.day} 0%, ${w.previewStops.sunset} 52%, ${w.previewStops.night} 100%)`,
                      borderColor: w.previewStops.accent,
                    }}
                    aria-hidden="true"
                  >
                    <span
                      className="world-swatch-sea"
                      style={{ backgroundColor: w.previewStops.sea }}
                    />
                    <span
                      className="world-swatch-accent"
                      style={{ backgroundColor: w.previewStops.accent }}
                    />
                  </div>
                  <div className="shop-item-info">
                    <div className="shop-item-name">
                      <span>{w.name}</span>
                      {w.isDefaultFree ? (
                        <span className="free-tag">חינם</span>
                      ) : (
                        owned && <span className="owned-tag">בבעלותך</span>
                      )}
                    </div>
                    <div className="shop-item-desc">{w.description}</div>
                    <div className="world-cycle-strip" aria-label="מחזור יום ולילה">
                      <span>זריחה</span>
                      <span>→</span>
                      <span>צהריים</span>
                      <span>→</span>
                      <span>שקיעה</span>
                      <span>→</span>
                      <span>לילה</span>
                    </div>
                  </div>
                  <div className="shop-row-actions">
                    {!owned ? (
                      <button
                        type="button"
                        id={`buy-world-${w.id}`}
                        className="shop-action-btn buy"
                        disabled={!canAfford}
                        onClick={() => {
                          const res = onBuyWorld?.(w.id);
                          if (res?.ok) {
                            setFeedback({ kind: 'success', text: `תתחדש! "${w.name}" נרכש והופעל` });
                          } else if (res && !res.ok) {
                            setFeedback({ kind: 'error', text: res.error });
                          }
                        }}
                      >
                        <img src={assets.coinDataUrl} alt="" style={{ width: 15, height: 15 }} />
                        <span>{w.price.toLocaleString('he-IL')}</span>
                      </button>
                    ) : equipped ? (
                      <span className="shop-active-pill">פעיל ✓</span>
                    ) : (
                      <button
                        type="button"
                        id={`equip-world-${w.id}`}
                        className="shop-action-btn equip"
                        onClick={() => {
                          onEquipWorld?.(w.id);
                          setFeedback({ kind: 'success', text: `העולם "${w.name}" הופעל!` });
                        }}
                      >
                        הפעל
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

          {category === 'music' && (
            <>
              <div className="music-toggles-row single" id="shop-music-toggles">
                <button
                  type="button"
                  id="shop-shuffle-btn"
                  className={`music-toggle-card ${profile.shuffleTracks ? 'active' : ''}`}
                  onClick={onToggleShuffle}
                >
                  <span>🔀 ערבוב שירים בבעלותי</span>
                  <span className="toggle-state">{profile.shuffleTracks ? 'פעיל ✓' : 'כבוי'}</span>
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

                const renderUpgradeIcon = (id: UpgradeId) => {
                  switch (id) {
                    case 'upg_magnet':
                      return <MagnetIcon size={22} color="#ffffff" />;
                    case 'upg_shield':
                      return <ShieldIcon size={22} color="#ffffff" />;
                    case 'upg_turbo':
                      return <BoltIcon size={22} color="#ffffff" />;
                    case 'upg_multiplier':
                      return <FlameIcon size={22} color="#ffffff" />;
                    case 'upg_reflex':
                      return <TargetIcon size={22} color="#ffffff" />;
                    case 'upg_lucky_rod':
                      return <FishHookIcon size={22} color="#ffffff" />;
                  }
                };
                const currBenefit = upg.effectPerLevelLabel(currentLevel);
                const nextBenefit = !isMax ? upg.effectPerLevelLabel(currentLevel + 1) : null;

                return (
                  <div
                    key={upg.id}
                    className={`shop-item-row ${isMax ? 'equipped' : ''}`}
                    id={`shop-item-${upg.id}`}
                  >
                    <div className="shop-item-badge" style={{ backgroundColor: upg.accentColor }}>
                      {renderUpgradeIcon(upg.id)}
                    </div>
                    <div className="shop-item-info">
                      <div className="shop-item-name">
                        {upg.name}{' '}
                        <span className="upgrade-lvl-tag">
                          רמה {currentLevel}/{upg.maxLevel}
                        </span>
                      </div>
                      <div className="shop-item-desc">{upg.description}</div>
                      <div
                        className="upgrade-effect-preview"
                        style={{
                          fontSize: '0.73rem',
                          fontWeight: 800,
                          color: '#38bdf8',
                          marginTop: 2,
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {nextBenefit ? `${currBenefit} ← ${nextBenefit}` : `${currBenefit} (מקסימום)`}
                      </div>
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
            : category !== 'world' && filteredItems.map((item) => {
                const isMusic = item.category === 'music';
                const owned = isMusic
                  ? Boolean(item.isDefaultFree) || profile.ownedTracks.includes(item.id as MusicTrackId)
                  : Boolean(item.isDefaultFree) || profile.ownedItems.includes(item.id);
                const slot: CosmeticSlot = item.slot ?? (item.category as CosmeticSlot);
                const isSkin = slot === 'skin';
                const skinPreviewing = isSkin && previewSkinId === item.id;
                const equipped = isMusic
                  ? profile.selectedTrack === item.id
                  : isSkin
                    ? (profile.equipped.skin ?? DEFAULT_SKIN_ID) === item.id
                    : profile.equipped[slot] === item.id;
                const canAfford = profile.coinsBalance >= item.price;
                const isPreviewing = isMusic && previewingTrackId === item.id;
                const thumbSrc =
                  isSkin && item.skinId ? assets.skins[item.skinId]?.dataUrl || item.previewImage : undefined;

                return (
                  <div
                    key={item.id}
                    className={`shop-item-row ${equipped ? 'equipped' : ''} ${skinPreviewing ? 'previewing' : ''}`}
                    id={`shop-item-${item.id}`}
                    onClick={isSkin && item.skinId ? () => setPreviewSkinId(item.skinId!) : undefined}
                  >
                    <div
                      className={`shop-item-badge ${thumbSrc ? 'skin-thumb' : ''}`}
                      style={thumbSrc ? undefined : { backgroundColor: item.accentColor }}
                    >
                      {thumbSrc ? (
                        <img src={thumbSrc} alt={item.name} className="shop-skin-thumb-img" draggable={false} />
                      ) : (
                        item.badgeEmoji
                      )}
                    </div>
                    <div className="shop-item-info">
                      <div className="shop-item-name">
                        {item.name}
                        {item.isDefaultFree ? (
                          <span className="free-tag">חינם</span>
                        ) : (
                          isMusic && owned && <span className="owned-tag">בבעלותך</span>
                        )}
                        {isMusic && (
                          <span className={`audio-mode-tag ${hasVocalTrack?.(item.id as MusicTrackId) ? 'vocal' : 'synth'}`}>
                            {hasVocalTrack?.(item.id as MusicTrackId) ? 'כולל שירה' : 'אינסטרומנטלי'}
                          </span>
                        )}
                      </div>
                      {isMusic && item.genreTag && (
                        <div className="genre-bpm-tag" dir="ltr">
                          {item.genreTag}
                        </div>
                      )}
                      <div className="shop-item-desc">{item.description}</div>
                      {isMusic && (isPreviewing || equipped) && item.lyricLines && item.lyricLines.length > 0 && (
                        <div className="shop-track-lyrics" aria-label="מילות השיר">
                          {item.lyricLines.map((line, lIdx) => (
                            <div
                              key={lIdx}
                              className={`shop-track-lyric-line ${isPreviewing && previewLyric === line ? 'active' : ''}`}
                            >
                              ♪ {line}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="shop-row-actions" onClick={(e) => e.stopPropagation()}>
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
                        item.isFishExclusive && item.fishPrice ? (
                          <button
                            type="button"
                            id={`buy-${item.id}`}
                            className="shop-action-btn buy fish-buy"
                            disabled={(profile.fishBalance ?? 0) < item.fishPrice}
                            onClick={() => {
                              const res = onBuyFishExclusive?.(item.id as FishExclusiveId);
                              if (res?.ok) {
                                setFeedback({ kind: 'success', text: `תתחדש! "${item.name}" נרכש בדגים והופעל` });
                              } else if (res && !res.ok) {
                                setFeedback({ kind: 'error', text: res.error });
                              }
                            }}
                            style={{
                              background: 'linear-gradient(180deg, #00D4FF 0%, #0284C7 100%)',
                              color: '#0B0F17',
                            }}
                          >
                            <FishIcon size={14} color="#0B0F17" />
                            <span>{item.fishPrice}</span>
                          </button>
                        ) : (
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
                        )
                      ) : equipped ? (
                        isMusic || isSkin ? (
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
                          onClick={() => {
                            if (isSkin && item.skinId) setPreviewSkinId(item.skinId);
                            onToggleEquip(item.id);
                          }}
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
      </div>
    </div>
  );
}

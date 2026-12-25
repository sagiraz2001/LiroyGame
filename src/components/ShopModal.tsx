import { useEffect, useRef, useState } from 'react';
import { drawShopPreviewLeroy } from '../game/animation';
import { GameAssets } from '../game/assets';
import {
  CosmeticSlot,
  DEFAULT_SKIN_ID,
  getShopItem,
  getUpgradeNextPrice,
  isSkinId,
  MusicTrackId,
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
import { PlayerProfile } from '../game/types';
import {
  BagIcon,
  BoltIcon,
  CrownIcon,
  FishHookIcon,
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
  onClose,
}: ShopModalProps) {
  const [category, setCategory] = useState<ShopCategory>('outfit');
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

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="החנות של לירוי">
      <div className="modal-card wide" id="shop-modal">
        <div className="modal-header-row">
          <h2 className="modal-title">
            <BagIcon />
            <span>החנות של לירוי</span>
          </h2>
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

        <div className="shop-body-layout">
          <div className="shop-preview-col">
            <div className="shop-preview-wrap">
              <canvas ref={canvasRef} className="shop-preview-canvas" id="shop-preview-canvas" />
              <div className="shop-wallet-chip" id="shop-wallet-balance">
                <img src={assets.coinDataUrl} alt="" draggable={false} />
                <span>{profile.coinsBalance.toLocaleString('he-IL')}</span>
              </div>
              {previewSkinItem && (
                <div className="shop-preview-label" id="shop-preview-skin-name">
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
              onClick={() => {
                setCategory(cat.id);
                setFeedback(null);
              }}
            >
              {cat.id === 'outfit' ? (
                <CrownIcon />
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

        <div className="shop-items-list">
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

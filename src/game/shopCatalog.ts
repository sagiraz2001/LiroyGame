export type ShopCategory =
  | 'outfit'
  | 'fish_market'
  | 'trail'
  | 'effect'
  | 'world'
  | 'upgrade'
  | 'music';

export type SkinId =
  | 'skin_default'
  | 'skin_diver'
  | 'skin_chef'
  | 'skin_banana'
  | 'skin_eggplant'
  | 'skin_pirate'
  | 'skin_cyber'
  | 'skin_poseidon'
  | 'skin_king';

export const DEFAULT_SKIN_ID: SkinId = 'skin_default';

export const SKIN_IDS: readonly SkinId[] = [
  'skin_default',
  'skin_diver',
  'skin_chef',
  'skin_banana',
  'skin_eggplant',
  'skin_pirate',
  'skin_cyber',
  'skin_poseidon',
  'skin_king',
] as const;

export const SKIN_ASSET_PATHS: Record<SkinId, string> = {
  skin_default: '/assets/leroy.png',
  skin_king: '/assets/skins/leroy_king.png',
  skin_chef: '/assets/skins/leroy_chef.png',
  skin_cyber: '/assets/skins/leroy_cyber.png',
  skin_diver: '/assets/skins/leroy_diver.png',
  skin_banana: '/assets/skins/leroy_banana.png',
  skin_eggplant: '/assets/skins/leroy_eggplant.png',
  skin_pirate: '/assets/skins/leroy_pirate.png',
  skin_poseidon: '/assets/skins/leroy_poseidon.png',
};

export type CosmeticSlot = 'skin' | 'trail' | 'effect' | 'music';

export type EquippedGear = Partial<Record<CosmeticSlot, string>>;

export const LEGACY_OUTFIT_TO_SKIN: Record<string, SkinId> = {
  hat_crown: 'skin_king',
  vest_gold: 'skin_king',
  rod_gold: 'skin_king',
  vest_hummus: 'skin_chef',
  vest_cyber: 'skin_cyber',
  vest_surf: 'skin_cyber',
  glasses_neon: 'skin_cyber',
  rod_laser: 'skin_cyber',
  hat_pro: 'skin_diver',
  hat_bucket: 'skin_diver',
  hat_captain: 'skin_diver',
  glasses_snorkel: 'skin_diver',
  glasses_shades: 'skin_diver',
  hat_straw: 'skin_banana',
  glasses_stars: 'skin_banana',
  rod_rainbow: 'skin_banana',
};

export function isSkinId(id: string): id is SkinId {
  return (SKIN_IDS as readonly string[]).includes(id);
}

export function migrateOutfitToSkin(id: string | undefined): SkinId | null {
  if (!id) return null;
  if (isSkinId(id)) return id;
  return LEGACY_OUTFIT_TO_SKIN[id] ?? null;
}

export type UpgradeId =
  | 'upg_magnet'
  | 'upg_shield'
  | 'upg_multiplier'
  | 'upg_turbo'
  | 'upg_reflex'
  | 'upg_lucky_rod';

export type UpgradeLevels = Partial<Record<UpgradeId, number>>;

export type MusicTrackId =
  | 'leroy-theme'
  | 'hummus-song'
  | 'beans-song'
  | 'fishing-song'
  | 'banana-song';

export const DEFAULT_TRACK_ID: MusicTrackId = 'leroy-theme';

export const LEGACY_TRACK_MAP: Record<string, MusicTrackId> = {
  'leroy-theme': 'leroy-theme',
  track_hummus_groove: 'leroy-theme',
  track_hummus_king: 'leroy-theme',
  'hummus-song': 'hummus-song',
  track_psytrance: 'hummus-song',
  'beans-song': 'beans-song',
  track_disco_beans: 'beans-song',
  'fishing-song': 'fishing-song',
  track_fishermen_reggae: 'fishing-song',
  'banana-song': 'banana-song',
  track_cyber_eggplant: 'banana-song',
};

export function isMusicTrackId(id: string): id is MusicTrackId {
  return (
    id === 'leroy-theme' ||
    id === 'hummus-song' ||
    id === 'beans-song' ||
    id === 'fishing-song' ||
    id === 'banana-song'
  );
}

export function migrateTrackId(id: string | undefined): MusicTrackId | null {
  if (!id) return null;
  if (isMusicTrackId(id)) return id;
  return LEGACY_TRACK_MAP[id] ?? null;
}

export interface ShopItem {
  id: string;
  category: ShopCategory;
  slot?: CosmeticSlot;
  name: string;
  description: string;
  price: number;
  fishPrice?: number;
  isFishExclusive?: boolean;
  rarityTag?: string;
  badgeEmoji: string;
  accentColor: string;
  isDefaultFree?: boolean;
  skinId?: SkinId;
  previewImage?: string;
  bpm?: number;
  genreTag?: string;
  customMp3File?: string;
  lyricLines?: readonly string[];
}

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  description: string;
  badgeEmoji: string;
  accentColor: string;
  maxLevel: number;
  basePrice: number;
  priceStep: number;
  effectPerLevelLabel: (level: number) => string;
}

export const SHOP_CATEGORIES: ReadonlyArray<{
  id: ShopCategory;
  label: string;
  emoji: string;
}> = [
  { id: 'outfit', label: 'סגנונות', emoji: '🧥' },
  { id: 'fish_market', label: 'שוק הדגים', emoji: '🐟' },
  { id: 'trail', label: 'שובלים', emoji: '✨' },
  { id: 'effect', label: 'חגיגות', emoji: '🎉' },
  { id: 'world', label: 'עולמות', emoji: '🌍' },
  { id: 'upgrade', label: 'שדרוגים', emoji: '⚡' },
  { id: 'music', label: 'מוזיקה', emoji: '🎵' },
] as const;

export const SHOP_ITEMS: readonly ShopItem[] = [
  // Full-Body Character Skins
  {
    id: 'skin_default',
    category: 'outfit',
    slot: 'skin',
    skinId: 'skin_default',
    previewImage: '/assets/leroy.png',
    name: 'לירוי קלאסי',
    description: 'לירוי המקורי עם אפוד הדייגים והחכה האהובה',
    price: 0,
    isDefaultFree: true,
    badgeEmoji: '🎣',
    accentColor: '#0ea5e9',
  },
  {
    id: 'skin_chef',
    category: 'outfit',
    slot: 'skin',
    skinId: 'skin_chef',
    previewImage: '/assets/skins/leroy_chef.png',
    name: 'שף החומוס',
    description: 'כובע שף עם סמל חומוס, סינר "שף לירוי" וכפות עץ לניגוב',
    price: 450,
    badgeEmoji: '👨‍🍳',
    accentColor: '#FFB800',
  },
  {
    id: 'skin_diver',
    category: 'outfit',
    slot: 'skin',
    skinId: 'skin_diver',
    previewImage: '/assets/skins/leroy_diver.png',
    name: 'צוללן המזח',
    description: 'מסכת צלילה, מיכל חמצן, סנפירים כתומים וחכה עם כוכב ים',
    price: 700,
    badgeEmoji: '🤿',
    accentColor: '#00D4FF',
  },
  {
    id: 'skin_banana',
    category: 'outfit',
    slot: 'skin',
    skinId: 'skin_banana',
    previewImage: '/assets/skins/leroy_banana.png',
    name: 'סופר בננה',
    description: 'גלימה צהובה, מסכה וכובע קליפת בננה עם פיתיון בננה-דג',
    price: 950,
    badgeEmoji: '🍌',
    accentColor: '#FFB800',
  },
  {
    id: 'skin_eggplant',
    category: 'outfit',
    slot: 'skin',
    skinId: 'skin_eggplant',
    previewImage: '/assets/skins/leroy_eggplant.png',
    name: 'גיבור החציל',
    description: 'שריון חציל סגול, גלימת עלים, כתר ירוק וחכת גפן מוזהבת',
    price: 1100,
    badgeEmoji: '🍆',
    accentColor: '#A855F7',
  },
  {
    id: 'skin_pirate',
    category: 'outfit',
    slot: 'skin',
    skinId: 'skin_pirate',
    previewImage: '/assets/skins/leroy_pirate.png',
    name: 'קפטן הפיראט',
    description: 'מעיל פיראטים כחול, כובע נוצות, רטייה עם דג וחכת מטבע זהב',
    price: 1200,
    badgeEmoji: '🏴‍☠️',
    accentColor: '#38BDF8',
  },
  {
    id: 'skin_cyber',
    category: 'outfit',
    slot: 'skin',
    skinId: 'skin_cyber',
    previewImage: '/assets/skins/leroy_cyber.png',
    name: 'סייבר הייטק',
    description: 'ויזור ניאון AR, אפוד סייבר זוהר ותצוגת פרק כף היד',
    price: 1300,
    badgeEmoji: '🤖',
    accentColor: '#00D4FF',
  },
  {
    id: 'skin_poseidon',
    category: 'outfit',
    slot: 'skin',
    skinId: 'skin_poseidon',
    previewImage: '/assets/skins/leroy_poseidon.png',
    name: 'נסיך האלמוגים',
    description: 'שריון קשקשי ים, כתר אלמוגים, גלימת רשת וחכת קלשון זהב',
    price: 1550,
    badgeEmoji: '🔱',
    accentColor: '#2DD4BF',
  },
  {
    id: 'skin_king',
    category: 'outfit',
    slot: 'skin',
    skinId: 'skin_king',
    previewImage: '/assets/skins/leroy_king.png',
    name: 'כתר ומלכות',
    description: 'כתר זהב משובץ, גלימה מלכותית, מדליון חומוס וחכת זהב',
    price: 1800,
    badgeEmoji: '👑',
    accentColor: '#FFB800',
  },

  // Trails
  {
    id: 'trail_hummus',
    category: 'trail',
    slot: 'trail',
    name: 'שובל נתזי חומוס',
    description: 'ניצוצות טחינה, חומוס וזהב בריצה',
    price: 250,
    badgeEmoji: '🥣',
    accentColor: '#FFB800',
  },
  {
    id: 'trail_banana',
    category: 'trail',
    slot: 'trail',
    name: 'שובל ניצוצות בננה',
    description: 'כוכבים זהובים צהובים בכל צעד וקפיצה',
    price: 320,
    badgeEmoji: '🍌',
    accentColor: '#FFB800',
  },
  {
    id: 'trail_cyber',
    category: 'trail',
    slot: 'trail',
    name: 'שובל גריד סייבר',
    description: 'חלקיקי אקווה ולייזר הייטקיסטיים מאחורי לירוי',
    price: 410,
    badgeEmoji: '💠',
    accentColor: '#00D4FF',
  },
  {
    id: 'trail_eggplant',
    category: 'trail',
    slot: 'trail',
    name: 'הילת אש חציל',
    description: 'להבות להט זהובות-קוראל מטורפות על המזח',
    price: 500,
    badgeEmoji: '🍆',
    accentColor: '#FF3B5C',
  },
  {
    id: 'trail_golden_fish_bubbles',
    category: 'trail',
    slot: 'trail',
    name: 'בועות ודגי זהב',
    description: 'שובל אגדי בלעדי לשוק הדגים: בועות ים וניצוצות זהב',
    price: 0,
    fishPrice: 45,
    isFishExclusive: true,
    rarityTag: 'אגדי',
    badgeEmoji: '🐟',
    accentColor: '#00D4FF',
  },

  // Celebratory FX
  {
    id: 'fx_confetti',
    category: 'effect',
    slot: 'effect',
    name: 'פיצוץ קונפטי',
    description: 'מטח קונפטי צבעוני בכל דג, מגן ו-100 מ׳!',
    price: 260,
    badgeEmoji: '🎊',
    accentColor: '#FF3B5C',
  },
  {
    id: 'fx_fireworks',
    category: 'effect',
    slot: 'effect',
    name: 'זיקוקי מזח',
    description: 'כוכבי זיקוק מנצנצים בתפיסות ובטורבו',
    price: 380,
    badgeEmoji: '🎆',
    accentColor: '#00D4FF',
  },
  {
    id: 'fx_hummus_party',
    category: 'effect',
    slot: 'effect',
    name: 'מסיבת חומוס!',
    description: 'חגיגת גרגירי זהב וקפיצת ניצחון על המזח',
    price: 490,
    badgeEmoji: '🎉',
    accentColor: '#FFB800',
  },
  {
    id: 'fx_golden_fish_shower',
    category: 'effect',
    slot: 'effect',
    name: 'מטר דגי זהב',
    description: 'חגיגה אפית בלעדית לשוק הדגים עם חלקיקי דגי זהב',
    price: 0,
    fishPrice: 35,
    isFishExclusive: true,
    rarityTag: 'אפי',
    badgeEmoji: '🐠',
    accentColor: '#FFB800',
  },

  // Music Tracks (5 canonical songs with synced funny Hebrew lines)
  {
    id: 'leroy-theme',
    category: 'music',
    slot: 'music',
    name: 'לירוי הרמן – ההמנון הרשמי',
    description: 'ההמנון הרשמי של מלך החומוס והחציל, דייג המזח ואוכל הבננה בביס אחד!',
    price: 0,
    isDefaultFree: true,
    bpm: 128,
    genreTag: 'Israeli EDM · 128 BPM',
    customMp3File: 'leroy-theme.mp3',
    badgeEmoji: '👑',
    accentColor: '#00D4FF',
    lyricLines: [
      'לירוי הרמן רץ על המזח – מלך החומוס והדגים!',
      'בננה בביס אחד, חציל בצד – אף אחד לא עוצר אותו!',
      'איש החומוס והחציל זורק חכה ותופס שיאים!',
      'זרוק חכה, תנגב צלחת – לירוי בשיא!',
    ],
  },
  {
    id: 'hummus-song',
    category: 'music',
    slot: 'music',
    name: 'טראנס החומוס',
    description: 'סגידה לחומוס – טחינה, שמן זית וניגוב בסיבוב על 138 BPM!',
    price: 250,
    bpm: 138,
    genreTag: 'Psytrance · 138 BPM',
    customMp3File: 'hummus-song.mp3',
    badgeEmoji: '🥣',
    accentColor: '#FFB800',
    lyricLines: [
      'ניגוב בסיבוב, טחינה מעל – טראנס החומוס נכנס לפעולה!',
      'שמן זית, פפריקה וחומוס חם – שיא חדש בדרך!',
      'פיתה טרייה, בס מתגלגל – מי צריך בלמים?!',
      'עוד כף חומוס, דרבוקה ברקע – המזח רוקד!',
    ],
  },
  {
    id: 'beans-song',
    category: 'music',
    slot: 'music',
    name: 'טורבו שעועית',
    description: 'גרוב דיסקו וסלאפ-בס פאנקי עם כוח השעועית ובוסט הטורבו!',
    price: 350,
    bpm: 124,
    genreTag: 'Funky Disco · 124 BPM',
    customMp3File: 'beans-song.mp3',
    badgeEmoji: '🥫',
    accentColor: '#FF8A00',
    lyricLines: [
      'שעועית בטורבו – המנוע של המזח!',
      'קצב שעועית, רגליים באוויר – תזהרו מהבוסט!',
      'פחית אחת, שתיים, שלוש – טיל סילון למסלול!',
      'סלאפ-בס פאנקי, בועות מאחור – טסים לשיא!',
    ],
  },
  {
    id: 'fishing-song',
    category: 'music',
    slot: 'music',
    name: 'רגאיי הדייגים',
    description: 'רגאיי חופים שמשי עם סקאנק, סטיל-דראם ותפיסת דגים מוזהבים!',
    price: 450,
    bpm: 110,
    genreTag: 'Coastal Reggae · 110 BPM',
    customMp3File: 'fishing-song.mp3',
    badgeEmoji: '🎣',
    accentColor: '#00D4FF',
    lyricLines: [
      'חכה ביד, ים כחול – הדג המוזהב כבר בדרך!',
      'הדייג הכי מהיר באשדוד ובמזח!',
      'קופצים לגובה, תופסים באוויר – איזה שואו של דיג!',
      'בריזה של ים, גרוב רגאיי חם – לירוי על הגל!',
    ],
  },
  {
    id: 'banana-song',
    category: 'music',
    slot: 'music',
    name: 'בננה בביס אחד',
    description: 'אלקטרו טרופי קופצני למהלך האגדי של לירוי – בננה שלמה בביס אחד!',
    price: 550,
    bpm: 132,
    genreTag: 'Tropical Electro · 132 BPM',
    customMp3File: 'banana-song.mp3',
    badgeEmoji: '🍌',
    accentColor: '#FFB800',
    lyricLines: [
      'בננה צהובה – נעלמת בביס אחד!',
      'קליפה מאחור, מטבעות מקדימה – טסים קדימה!',
      'ערימת בננות על המזח – לירוי במצב רעב!',
      'ביס אחד, x3 מטבעות – אי אפשר להפסיק!',
    ],
  },
] as const;

export const SKIN_ITEMS: readonly ShopItem[] = SHOP_ITEMS.filter(
  (item) => item.category === 'outfit'
);

export const MUSIC_TRACK_ITEMS: readonly ShopItem[] = SHOP_ITEMS.filter(
  (item) => item.category === 'music'
);

export const UPGRADE_PRICE_CURVE: readonly number[] = [150, 300, 550, 900, 1400];

const MAGNET_Z_LEVELS = [0, 9, 11, 13, 15, 17];
const SHIELD_BONUS_LEVELS = [0, 30, 60, 95, 135, 180];
const REFLEX_FEVER_LEVELS = [0, 10, 16, 22, 28, 35];

export const UPGRADE_DEFS: readonly UpgradeDef[] = [
  {
    id: 'upg_magnet',
    name: 'מגנט מטבעות קבוע',
    description: 'מושך בתלת-ממד מטבעות ובננות מהנתיבים הסמוכים אל לירוי (ללא דגים)',
    badgeEmoji: '🧲',
    accentColor: '#00D4FF',
    maxLevel: 5,
    basePrice: 150,
    priceStep: 150,
    effectPerLevelLabel: (lvl) =>
      lvl === 0 ? 'כבוי' : `טווח ${MAGNET_Z_LEVELS[Math.min(5, lvl)]}מ׳`,
  },
  {
    id: 'upg_shield',
    name: 'מגן חומוס משופר',
    description: 'מאריך את חסינות ההתאוששות (עד 2.0ש׳) וניקוד שבירת מכשול',
    badgeEmoji: '🛡️',
    accentColor: '#FFB800',
    maxLevel: 5,
    basePrice: 150,
    priceStep: 150,
    effectPerLevelLabel: (lvl) =>
      lvl === 0
        ? '1.0ש׳'
        : `${(1 + Math.min(5, lvl) * 0.2).toFixed(1)}ש׳ · +${SHIELD_BONUS_LEVELS[Math.min(5, lvl)]} נק׳`,
  },
  {
    id: 'upg_multiplier',
    name: 'מאיץ ניקוד קבוע',
    description: 'מכפיל ניקוד קבוע למרחק ולאיסופים (עד x1.40, ניקוד בלבד)',
    badgeEmoji: '🚀',
    accentColor: '#00D4FF',
    maxLevel: 5,
    basePrice: 150,
    priceStep: 150,
    effectPerLevelLabel: (lvl) =>
      lvl === 0 ? 'x1.00' : `x${(1 + Math.min(5, lvl) * 0.08).toFixed(2)} (+${Math.min(5, lvl) * 8}%)`,
  },
  {
    id: 'upg_turbo',
    name: 'מיכל טורבו שעועית',
    description: 'מאריך את משך טורבו השעועית (עד 7.0ש׳) והמגנט המלא (עד 10.0ש׳)',
    badgeEmoji: '💨',
    accentColor: '#FFB800',
    maxLevel: 5,
    basePrice: 150,
    priceStep: 150,
    effectPerLevelLabel: (lvl) =>
      `טורבו ${(4.5 + Math.min(5, lvl) * 0.5).toFixed(1)}ש׳ · מגנט ${(6.0 + Math.min(5, lvl) * 0.8).toFixed(1)}ש׳`,
  },
  {
    id: 'upg_reflex',
    name: 'חוש מזח',
    description: 'מתגמל התחמקות קרובה ממכשולים בניקוד מוגבר וטעינת טירוף מהירה יותר',
    badgeEmoji: '⚡',
    accentColor: '#00D4FF',
    maxLevel: 5,
    basePrice: 150,
    priceStep: 150,
    effectPerLevelLabel: (lvl) =>
      lvl === 0
        ? 'בסיסי'
        : `ניקוד +${Math.min(5, lvl) * 20}% · טירוף +${REFLEX_FEVER_LEVELS[Math.min(5, lvl)]}%`,
  },
  {
    id: 'upg_lucky_rod',
    name: 'חכת מזל',
    description: 'מגדילה סיכוי לדג זהב מעופף וניקוד תפיסת דגים בקפיצה',
    badgeEmoji: '🎣',
    accentColor: '#FFB800',
    maxLevel: 5,
    basePrice: 150,
    priceStep: 150,
    effectPerLevelLabel: (lvl) =>
      lvl === 0
        ? 'בסיסי'
        : `זהב +${Math.min(5, lvl) * 4}% · ניקוד +${Math.min(5, lvl) * 15}%${lvl >= 5 ? ' · +2🪙' : lvl >= 3 ? ' · +1🪙' : ''}`,
  },
] as const;

const SHOP_BY_ID = new Map<string, ShopItem>(SHOP_ITEMS.map((item) => [item.id, item]));
const UPGRADE_BY_ID = new Map<UpgradeId, UpgradeDef>(UPGRADE_DEFS.map((u) => [u.id, u]));

export function getShopItem(id: string | undefined): ShopItem | undefined {
  if (!id) return undefined;
  return SHOP_BY_ID.get(id);
}

export function getUpgradeDef(id: UpgradeId): UpgradeDef | undefined {
  return UPGRADE_BY_ID.get(id);
}

export function getUpgradeNextPrice(id: UpgradeId, currentLevel: number): number | null {
  const def = UPGRADE_BY_ID.get(id);
  if (!def || currentLevel >= def.maxLevel) return null;
  return UPGRADE_PRICE_CURVE[currentLevel] ?? def.basePrice + currentLevel * def.priceStep;
}

export function getEquippedBadges(equipped: EquippedGear): Array<{ id: string; emoji: string; name: string }> {
  const slots: CosmeticSlot[] = ['skin', 'trail', 'effect', 'music'];
  const badges: Array<{ id: string; emoji: string; name: string }> = [];
  for (const slot of slots) {
    const id = equipped[slot];
    if (slot === 'skin' && (!id || id === DEFAULT_SKIN_ID)) continue;
    const item = getShopItem(id);
    if (item) {
      badges.push({ id: item.id, emoji: item.badgeEmoji, name: item.name });
    }
  }
  return badges;
}

export const MAX_CONSUMABLE_QTY = 9;
export const FISH_REVIVE_TOKEN_PRICE = 5;
export const FISH_REVIVE_COST = 5;
export const COIN_REVIVE_COST = 75;
export const PIER_CHEST_FISH_COST = 20;
export const FISH_TITLE_LEGEND_PRICE = 30;
export const FISH_TITLE_LEGEND_LABEL = 'אגדת החכה';

export interface FishConsumableDef {
  id: import('./types').ConsumableId;
  name: string;
  shortName: string;
  description: string;
  priceFish: number;
  maxQty: number;
  accentColor: string;
}

export const FISH_MARKET_CONSUMABLES: readonly FishConsumableDef[] = [
  {
    id: 'boost_start_shield',
    name: 'מגן פתיחה',
    shortName: 'מגן פתיחה',
    description: 'מתחיל את הריצה עם מגן חומוס פעיל מרגע הזינוק',
    priceFish: 6,
    maxQty: MAX_CONSUMABLE_QTY,
    accentColor: '#FFB800',
  },
  {
    id: 'boost_x2_start',
    name: 'מכפיל פתיחה x2',
    shortName: 'פתיחה x2',
    description: 'מכפיל x2 לניקוד בלבד ב-20 השניות הראשונות של הריצה',
    priceFish: 8,
    maxQty: MAX_CONSUMABLE_QTY,
    accentColor: '#00D4FF',
  },
  {
    id: 'boost_headstart_250',
    name: 'זינוק פתיחה 250 מ׳',
    shortName: 'זינוק 250מ׳',
    description: 'דהירה מוגנת ל-250 המטרים הראשונים עם נחיתה בטוחה',
    priceFish: 10,
    maxQty: MAX_CONSUMABLE_QTY,
    accentColor: '#22C55E',
  },
] as const;

export interface FishExclusiveDef {
  id: import('./types').FishExclusiveId;
  name: string;
  description: string;
  priceFish: number;
  rarity: 'אפי' | 'אגדי';
  kindLabel: string;
  accentColor: string;
}

export const FISH_EXCLUSIVES: readonly FishExclusiveDef[] = [
  {
    id: 'title_fishing_legend',
    name: 'תואר פרופיל: "אגדת החכה"',
    description: 'תואר פרופיל יוקרתי המופיע בפרופיל ובטבלאות השיאים',
    priceFish: FISH_TITLE_LEGEND_PRICE,
    rarity: 'אפי',
    kindLabel: 'תואר פרופיל',
    accentColor: '#FFB800',
  },
  {
    id: 'fx_golden_fish_shower',
    name: 'מטר דגי זהב',
    description: 'חגיגת דגי זהב נוצצים בשבירת שיא, עליית דרגה וניצחונות',
    priceFish: 35,
    rarity: 'אפי',
    kindLabel: 'חגיגה בלעדית',
    accentColor: '#FFB800',
  },
  {
    id: 'trail_golden_fish_bubbles',
    name: 'בועות ודגי זהב',
    description: 'בועות ים שקופות וניצוצות זהב מתחת לסוליות של לירוי',
    priceFish: 45,
    rarity: 'אגדי',
    kindLabel: 'שובל בלעדי',
    accentColor: '#00D4FF',
  },
] as const;

export const DEFAULT_HOVERBOARD_ID: import('./types').HoverboardId = 'board_classic';
export const MAX_HOVERBOARDS = 9;
export const STARTER_HOVERBOARDS = 2;
export const HOVERBOARD_CHARGE_COINS = 60;
export const HOVERBOARD_CHARGE_FISH = 4;

export interface HoverboardDef {
  id: import('./types').HoverboardId;
  name: string;
  description: string;
  priceCoins?: number;
  priceFish?: number;
  isDefaultFree?: boolean;
  rarity: 'רגיל' | 'נדיר' | 'אפי' | 'אגדי';
  primaryColor: string;
  accentColor: string;
}

export const HOVERBOARD_DEFS: readonly HoverboardDef[] = [
  {
    id: 'board_classic',
    name: 'מגש החומוס הקלאסי',
    description: 'מגש נירוסטה עם פס זהב שמרחף מעל קרשי המזח',
    isDefaultFree: true,
    rarity: 'רגיל',
    primaryColor: '#F59E0B',
    accentColor: '#FEF3C7',
  },
  {
    id: 'board_cyber',
    name: 'גלשן סייבר אקווה',
    description: 'גלשן ננו-טק עם פסי ניאון אקווה ובוסט טורבו חלק',
    priceCoins: 350,
    rarity: 'נדיר',
    primaryColor: '#00D4FF',
    accentColor: '#BAE6FD',
  },
  {
    id: 'board_eggplant',
    name: 'חציל מעופף',
    description: 'בלעדי לשוק הדגים! חציל סגול מרחף עם הילת אש',
    priceFish: 25,
    rarity: 'אפי',
    primaryColor: '#A855F7',
    accentColor: '#F472B6',
  },
  {
    id: 'board_royal',
    name: 'גלשן זהב מלכותי',
    description: 'גלשן המלך המצופה זהב טהור וניצוצות יוקרה',
    priceCoins: 950,
    rarity: 'אגדי',
    primaryColor: '#FFB800',
    accentColor: '#FEF08A',
  },
] as const;

export function isHoverboardId(id: string): id is import('./types').HoverboardId {
  return (
    id === 'board_classic' ||
    id === 'board_cyber' ||
    id === 'board_eggplant' ||
    id === 'board_royal'
  );
}

export const DAILY_WORD_POOL: readonly string[] = [
  'חומוס',
  'לירוי',
  'בננה',
  'חציל',
  'שחף',
  'דייג',
  'מזח',
] as const;

export function getDailyWordForDate(dateKey: string): string {
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  return DAILY_WORD_POOL[hash % DAILY_WORD_POOL.length];
}

export function getWordHuntStreakReward(streakDay: number): {
  coins: number;
  fish: number;
  bonusToken: boolean;
} {
  if (streakDay >= 5) return { coins: 220, fish: 8, bonusToken: true };
  if (streakDay === 4) return { coins: 175, fish: 6, bonusToken: false };
  if (streakDay === 3) return { coins: 140, fish: 5, bonusToken: false };
  if (streakDay === 2) return { coins: 110, fish: 4, bonusToken: false };
  return { coins: 80, fish: 3, bonusToken: false };
}



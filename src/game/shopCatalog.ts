export type ShopCategory =
  | 'outfit'
  | 'trail'
  | 'effect'
  | 'upgrade'
  | 'music';

export type OutfitSlot = 'hat' | 'glasses' | 'vest' | 'rod';
export type CosmeticSlot = OutfitSlot | 'trail' | 'effect' | 'music';

export type EquippedGear = Partial<Record<CosmeticSlot, string>>;

export type UpgradeId =
  | 'upg_magnet'
  | 'upg_shield'
  | 'upg_multiplier'
  | 'upg_turbo';

export type UpgradeLevels = Partial<Record<UpgradeId, number>>;

export type MusicTrackId =
  | 'track_hummus_groove'
  | 'track_hummus_king'
  | 'track_psytrance'
  | 'track_cyber_eggplant'
  | 'track_disco_beans';

export interface ShopItem {
  id: string;
  category: ShopCategory;
  slot?: CosmeticSlot;
  name: string;
  description: string;
  price: number;
  badgeEmoji: string;
  accentColor: string;
  isDefaultFree?: boolean;
  bpm?: number;
  genreTag?: string;
  customMp3File?: string;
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
  { id: 'trail', label: 'שובלים', emoji: '✨' },
  { id: 'effect', label: 'חגיגות', emoji: '🎉' },
  { id: 'upgrade', label: 'שדרוגים', emoji: '⚡' },
  { id: 'music', label: 'מוזיקה', emoji: '🎵' },
] as const;

export const SHOP_ITEMS: readonly ShopItem[] = [
  // Outfits & Styles (hats, glasses, vests, rods)
  {
    id: 'hat_pro',
    category: 'outfit',
    slot: 'hat',
    name: 'כובע דייג פרו',
    description: 'כובע טקטי עם תג דייג וסרט זוהר',
    price: 70,
    badgeEmoji: '🧢',
    accentColor: '#0ea5e9',
  },
  {
    id: 'hat_straw',
    category: 'outfit',
    slot: 'hat',
    name: 'כובע קש טרופי',
    description: 'סטייל חופים עם סרט אדום נוצץ',
    price: 110,
    badgeEmoji: '👒',
    accentColor: '#f59e0b',
  },
  {
    id: 'hat_captain',
    category: 'outfit',
    slot: 'hat',
    name: 'כובע קפטן הנמל',
    description: 'כובע לבן מהודר עם סמל עוגן זהוב',
    price: 180,
    badgeEmoji: '⚓',
    accentColor: '#0284c7',
  },
  {
    id: 'hat_crown',
    category: 'outfit',
    slot: 'hat',
    name: 'כתר מלך החומוס',
    description: 'כתר זהב מלכותי לאגדות מזח אמיתיות',
    price: 350,
    badgeEmoji: '👑',
    accentColor: '#eab308',
  },
  {
    id: 'glasses_neon',
    category: 'outfit',
    slot: 'glasses',
    name: 'משקפי ניאון סייבר',
    description: 'ויזור סייבר כחול-ניאון לראייה חדה',
    price: 85,
    badgeEmoji: '🥽',
    accentColor: '#22d3ee',
  },
  {
    id: 'glasses_shades',
    category: 'outfit',
    slot: 'glasses',
    name: 'משקפי שמש מגניבים',
    description: 'שחור מבריק שמוריד את הסנוור מהמים',
    price: 75,
    badgeEmoji: '🕶️',
    accentColor: '#334155',
  },
  {
    id: 'glasses_stars',
    category: 'outfit',
    slot: 'glasses',
    name: 'משקפי כוכב מסיבה',
    description: 'לוק כוכבי וורוד-זהב לכל ריצה',
    price: 230,
    badgeEmoji: '🤩',
    accentColor: '#ec4899',
  },
  {
    id: 'vest_cyber',
    category: 'outfit',
    slot: 'vest',
    name: 'אפוד הייטק סייבר',
    description: 'פסי תאורת ציאן עתידניים על האפוד',
    price: 140,
    badgeEmoji: '🦾',
    accentColor: '#06b6d4',
  },
  {
    id: 'vest_hummus',
    category: 'outfit',
    slot: 'vest',
    name: 'סינר שף חומוס',
    description: 'סמל קערת החומוס הרשמית של המזח',
    price: 200,
    badgeEmoji: '🥣',
    accentColor: '#d97706',
  },
  {
    id: 'vest_gold',
    category: 'outfit',
    slot: 'vest',
    name: 'אפוד הזהב האגדי',
    description: 'תפירת זהב מנצנצת עם תג אלופים',
    price: 320,
    badgeEmoji: '🏅',
    accentColor: '#facc15',
  },
  {
    id: 'rod_rainbow',
    category: 'outfit',
    slot: 'rod',
    name: 'חכת הקשת',
    description: 'פסים צבעוניים שמושכים דגים באוויר',
    price: 130,
    badgeEmoji: '🌈',
    accentColor: '#a855f7',
  },
  {
    id: 'rod_laser',
    category: 'outfit',
    slot: 'rod',
    name: 'חכת לייזר טורקיז',
    description: 'חכה עתידנית זוהרת באנרגיית ים',
    price: 220,
    badgeEmoji: '⚡',
    accentColor: '#22d3ee',
  },
  {
    id: 'rod_gold',
    category: 'outfit',
    slot: 'rod',
    name: 'חכת הזהב של לירוי',
    description: 'מצופה זהב מלא עם פיתיון נוצץ',
    price: 380,
    badgeEmoji: '🎣',
    accentColor: '#f59e0b',
  },

  // Trails
  {
    id: 'trail_hummus',
    category: 'trail',
    slot: 'trail',
    name: 'שובל נתזי חומוס',
    description: 'ניצוצות טחינה, חומוס וזהב בריצה',
    price: 90,
    badgeEmoji: '🥣',
    accentColor: '#f59e0b',
  },
  {
    id: 'trail_banana',
    category: 'trail',
    slot: 'trail',
    name: 'שובל ניצוצות בננה',
    description: 'כוכבים זהובים צהובים בכל צעד וקפיצה',
    price: 140,
    badgeEmoji: '🍌',
    accentColor: '#facc15',
  },
  {
    id: 'trail_cyber',
    category: 'trail',
    slot: 'trail',
    name: 'שובל גריד סייבר',
    description: 'חלקיקי ציאן ולייזר הייטקיסטיים מאחורי לירוי',
    price: 210,
    badgeEmoji: '💠',
    accentColor: '#22d3ee',
  },
  {
    id: 'trail_eggplant',
    category: 'trail',
    slot: 'trail',
    name: 'הילת אש חציל',
    description: 'להבות סגולות-כתומות מטורפות על המזח',
    price: 290,
    badgeEmoji: '🍆',
    accentColor: '#a855f7',
  },

  // Celebratory FX
  {
    id: 'fx_confetti',
    category: 'effect',
    slot: 'effect',
    name: 'פיצוץ קונפטי',
    description: 'מטח קונפטי צבעוני בכל דג, מגן ו-100 מ׳!',
    price: 100,
    badgeEmoji: '🎊',
    accentColor: '#ec4899',
  },
  {
    id: 'fx_fireworks',
    category: 'effect',
    slot: 'effect',
    name: 'זיקוקי מזח',
    description: 'כוכבי זיקוק מנצנצים בתפיסות ובטורבו',
    price: 210,
    badgeEmoji: '🎆',
    accentColor: '#6366f1',
  },
  {
    id: 'fx_hummus_party',
    category: 'effect',
    slot: 'effect',
    name: 'מסיבת חומוס!',
    description: 'חגיגת גרגירי זהב וקפיצת ניצחון על המזח',
    price: 300,
    badgeEmoji: '🎉',
    accentColor: '#f59e0b',
  },

  // Music Tracks
  {
    id: 'track_hummus_groove',
    category: 'music',
    slot: 'music',
    name: 'חומוס, בננות, חציל ושעועית',
    description: 'גרוב שמח וקליט עם בס מקפיץ ומלודיה קיצית (מתגבר עם המהירות!)',
    price: 0,
    isDefaultFree: true,
    bpm: 124,
    genreTag: 'גרוב ראשי',
    badgeEmoji: '🎶',
    accentColor: '#22d3ee',
  },
  {
    id: 'track_hummus_king',
    category: 'music',
    slot: 'music',
    name: 'לירוי – מלך החומוס',
    description: 'קצב EDM / Electro House פאנצ׳י עם סאב וסינת׳ בהיר',
    price: 140,
    bpm: 128,
    genreTag: 'EDM / Electro',
    customMp3File: 'leroy-hummus-king.mp3',
    badgeEmoji: '⚡',
    accentColor: '#facc15',
  },
  {
    id: 'track_psytrance',
    category: 'music',
    slot: 'music',
    name: 'טראנס החומוס',
    description: 'בס מתגלגל ב-138 BPM וארפג׳יו אסיד מחשמל',
    price: 170,
    bpm: 138,
    genreTag: '138 BPM Psytrance',
    customMp3File: 'leroy-psytrance.mp3',
    badgeEmoji: '🌀',
    accentColor: '#a855f7',
  },
  {
    id: 'track_cyber_eggplant',
    category: 'music',
    slot: 'music',
    name: 'סייבר חציל',
    description: 'סינת׳ווייב רטרו-עתידני עם בס אנלוגי והד ניאון',
    price: 220,
    bpm: 118,
    genreTag: 'Synthwave',
    badgeEmoji: '🌆',
    accentColor: '#ec4899',
  },
  {
    id: 'track_disco_beans',
    category: 'music',
    slot: 'music',
    name: 'דיסקו שעועית',
    description: 'אוקטבות פאנקיות, קלאפ דיסקו ואקורדים חמים',
    price: 260,
    bpm: 122,
    genreTag: 'Funky Groove',
    badgeEmoji: '🪩',
    accentColor: '#f97316',
  },
] as const;

export const UPGRADE_DEFS: readonly UpgradeDef[] = [
  {
    id: 'upg_magnet',
    name: 'מגנט מטבעות קבוע',
    description: 'מושך מטבעות ובננות אוטומטית מהנתיבים שליד לירוי',
    badgeEmoji: '🧲',
    accentColor: '#22d3ee',
    maxLevel: 5,
    basePrice: 80,
    priceStep: 70,
    effectPerLevelLabel: (lvl) => (lvl === 0 ? 'כבוי' : `טווח +${lvl * 22}%`),
  },
  {
    id: 'upg_shield',
    name: 'מגן חומוס משופר',
    description: 'מאריך את החסינות אחרי ניגוב מכשול ומכפיל נקודות שבירה',
    badgeEmoji: '🛡️',
    accentColor: '#f59e0b',
    maxLevel: 5,
    basePrice: 90,
    priceStep: 75,
    effectPerLevelLabel: (lvl) => (lvl === 0 ? 'בסיסי (1.0ש׳)' : `חסינות ${(1 + lvl * 0.35).toFixed(2)}ש׳`),
  },
  {
    id: 'upg_multiplier',
    name: 'מאיץ ניקוד קבוע',
    description: 'מוסיף בונוס ניקוד קבוע לכל איסוף ולמרחק הריצה',
    badgeEmoji: '🚀',
    accentColor: '#a855f7',
    maxLevel: 5,
    basePrice: 100,
    priceStep: 85,
    effectPerLevelLabel: (lvl) => (lvl === 0 ? 'x1.00' : `בונוס +${lvl * 15}%`),
  },
  {
    id: 'upg_turbo',
    name: 'מיכל טורבו שעועית',
    description: 'מאריך את משך טורבו השעועית והמגנט המלא',
    badgeEmoji: '💨',
    accentColor: '#10b981',
    maxLevel: 5,
    basePrice: 95,
    priceStep: 80,
    effectPerLevelLabel: (lvl) => (lvl === 0 ? '4.5 שניות' : `${(4.5 + lvl * 0.7).toFixed(1)} שניות`),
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
  return def.basePrice + currentLevel * def.priceStep;
}

export function getEquippedBadges(equipped: EquippedGear): Array<{ id: string; emoji: string; name: string }> {
  const slots: CosmeticSlot[] = ['hat', 'glasses', 'vest', 'rod', 'trail', 'effect', 'music'];
  const badges: Array<{ id: string; emoji: string; name: string }> = [];
  for (const slot of slots) {
    const item = getShopItem(equipped[slot]);
    if (item) {
      badges.push({ id: item.id, emoji: item.badgeEmoji, name: item.name });
    }
  }
  return badges;
}

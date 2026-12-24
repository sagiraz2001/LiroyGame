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
  badgeEmoji: string;
  accentColor: string;
  isDefaultFree?: boolean;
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
    accentColor: '#22d3ee',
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
    price: 150,
    bpm: 138,
    genreTag: 'Psytrance · 138 BPM',
    customMp3File: 'hummus-song.mp3',
    badgeEmoji: '🥣',
    accentColor: '#facc15',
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
    price: 200,
    bpm: 124,
    genreTag: 'Funky Disco · 124 BPM',
    customMp3File: 'beans-song.mp3',
    badgeEmoji: '🥫',
    accentColor: '#f97316',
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
    price: 250,
    bpm: 110,
    genreTag: 'Coastal Reggae · 110 BPM',
    customMp3File: 'fishing-song.mp3',
    badgeEmoji: '🎣',
    accentColor: '#10b981',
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
    price: 300,
    bpm: 132,
    genreTag: 'Tropical Electro · 132 BPM',
    customMp3File: 'banana-song.mp3',
    badgeEmoji: '🍌',
    accentColor: '#eab308',
    lyricLines: [
      'בננה צהובה – נעלמת בביס אחד!',
      'קליפה מאחור, מטבעות מקדימה – טסים קדימה!',
      'ערימת בננות על המזח – לירוי במצב רעב!',
      'ביס אחד, x3 מטבעות – אי אפשר להפסיק!',
    ],
  },
] as const;

export const MUSIC_TRACK_ITEMS: readonly ShopItem[] = SHOP_ITEMS.filter(
  (item) => item.category === 'music'
);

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
    effectPerLevelLabel: (lvl) => (lvl === 0 ? '3.0 שניות' : `${(3.0 + lvl * 0.25).toFixed(2)} שניות`),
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

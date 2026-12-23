export type ShopCategory = 'hat' | 'glasses' | 'vest' | 'rod' | 'trail' | 'effect';

export type EquippedGear = Partial<Record<ShopCategory, string>>;

export interface ShopItem {
  id: string;
  category: ShopCategory;
  name: string;
  description: string;
  price: number;
  badgeEmoji: string;
  accentColor: string;
}

export const SHOP_CATEGORIES: ReadonlyArray<{ id: ShopCategory; label: string; emoji: string }> = [
  { id: 'hat', label: 'כובעים', emoji: '🧢' },
  { id: 'glasses', label: 'משקפיים', emoji: '🕶️' },
  { id: 'vest', label: 'אפודים', emoji: '🦺' },
  { id: 'rod', label: 'חכות', emoji: '🎣' },
  { id: 'trail', label: 'שובלים', emoji: '✨' },
  { id: 'effect', label: 'חגיגות', emoji: '🎉' },
] as const;

export const SHOP_ITEMS: readonly ShopItem[] = [
  // Hats
  {
    id: 'hat_bucket',
    category: 'hat',
    name: 'כובע טמבל דייגים',
    description: 'קלאסי לשמש על המזח ורוח ים נעימה',
    price: 60,
    badgeEmoji: '🪣',
    accentColor: '#38bdf8',
  },
  {
    id: 'hat_straw',
    category: 'hat',
    name: 'כובע קש טרופי',
    description: 'סטייל חופים עם סרט אדום נוצץ',
    price: 110,
    badgeEmoji: '👒',
    accentColor: '#f59e0b',
  },
  {
    id: 'hat_captain',
    category: 'hat',
    name: 'כובע קפטן הנמל',
    description: 'כובע לבן מהודר עם סמל עוגן זהוב',
    price: 180,
    badgeEmoji: '⚓',
    accentColor: '#0284c7',
  },
  {
    id: 'hat_crown',
    category: 'hat',
    name: 'כתר מלך החומוס',
    description: 'כתר זהב מלכותי לאגדות מזח אמיתיות',
    price: 350,
    badgeEmoji: '👑',
    accentColor: '#eab308',
  },

  // Glasses
  {
    id: 'glasses_shades',
    category: 'glasses',
    name: 'משקפי שמש מגניבים',
    description: 'שחור מבריק שמוריד את הסנוור מהמים',
    price: 75,
    badgeEmoji: '🕶️',
    accentColor: '#0f172a',
  },
  {
    id: 'glasses_snorkel',
    category: 'glasses',
    name: 'משקפת שנורקל',
    description: 'תראו כל דג קופץ מתחת לגלים',
    price: 140,
    badgeEmoji: '🤿',
    accentColor: '#06b6d4',
  },
  {
    id: 'glasses_stars',
    category: 'glasses',
    name: 'משקפי כוכב מסיבה',
    description: 'לוק כוכבי וורוד-זהב לכל ריצה',
    price: 240,
    badgeEmoji: '🤩',
    accentColor: '#ec4899',
  },

  // Vests
  {
    id: 'vest_surf',
    category: 'vest',
    name: 'אפוד גולשים טורקיז',
    description: 'פסי ניאון טורקיז שמרגישים כמו גל',
    price: 120,
    badgeEmoji: '🌊',
    accentColor: '#0ea5e9',
  },
  {
    id: 'vest_hummus',
    category: 'vest',
    name: 'אפוד שף חומוס',
    description: 'סיכת כוכב זהב וסמל קערת החומוס',
    price: 200,
    badgeEmoji: '🥣',
    accentColor: '#d97706',
  },
  {
    id: 'vest_gold',
    category: 'vest',
    name: 'אפוד הזהב האגדי',
    description: 'תפירת זהב מנצנצת עם תג אלופים',
    price: 320,
    badgeEmoji: '🏅',
    accentColor: '#facc15',
  },

  // Fishing Rods
  {
    id: 'rod_rainbow',
    category: 'rod',
    name: 'חכת הקשת',
    description: 'פסים צבעוניים שמושכים דגים באוויר',
    price: 130,
    badgeEmoji: '🌈',
    accentColor: '#a855f7',
  },
  {
    id: 'rod_laser',
    category: 'rod',
    name: 'חכת לייזר טורקיז',
    description: 'חכה עתידנית זוהרת באנרגיית ים',
    price: 220,
    badgeEmoji: '⚡',
    accentColor: '#22d3ee',
  },
  {
    id: 'rod_gold',
    category: 'rod',
    name: 'חכת הזהב של לירוי',
    description: 'מצופה זהב מלא עם פיתיון נוצץ',
    price: 380,
    badgeEmoji: '✨',
    accentColor: '#f59e0b',
  },

  // Trail Effects
  {
    id: 'trail_ocean',
    category: 'trail',
    name: 'שובל קצף ים',
    description: 'בועות ונתזי ים כחולים מאחורי הנעליים',
    price: 90,
    badgeEmoji: '🫧',
    accentColor: '#38bdf8',
  },
  {
    id: 'trail_hummus',
    category: 'trail',
    name: 'שובל חומוס וזהב',
    description: 'ניצוצות טחינה, חומוס וזהב בריצה',
    price: 160,
    badgeEmoji: '✨',
    accentColor: '#f59e0b',
  },
  {
    id: 'trail_chili',
    category: 'trail',
    name: 'שובל טורבו חריף',
    description: 'להבות פלפל ואנרגיה לוהטת על המזח',
    price: 260,
    badgeEmoji: '🔥',
    accentColor: '#ef4444',
  },
  {
    id: 'trail_rainbow',
    category: 'trail',
    name: 'שובל קשת ססגוני',
    description: 'כוכבים צבעוניים בכל קפיצה ודאש',
    price: 340,
    badgeEmoji: '🌠',
    accentColor: '#8b5cf6',
  },

  // Celebratory Effects
  {
    id: 'fx_confetti',
    category: 'effect',
    name: 'פיצוץ קונפטי',
    description: 'מטח קונפטי צבעוני בכל דג, מגן ו-100 מ׳!',
    price: 100,
    badgeEmoji: '🎊',
    accentColor: '#ec4899',
  },
  {
    id: 'fx_fireworks',
    category: 'effect',
    name: 'זיקוקי מזח',
    description: 'כוכבי זיקוק מנצנצים בתפיסות ובטורבו',
    price: 210,
    badgeEmoji: '🎆',
    accentColor: '#6366f1',
  },
  {
    id: 'fx_hummus_party',
    category: 'effect',
    name: 'מסיבת חומוס!',
    description: 'חגיגת גרגירי זהב וקפיצת ניצחון על המזח',
    price: 300,
    badgeEmoji: '🎉',
    accentColor: '#f59e0b',
  },
] as const;

const SHOP_BY_ID = new Map<string, ShopItem>(SHOP_ITEMS.map((item) => [item.id, item]));

export function getShopItem(id: string | undefined): ShopItem | undefined {
  if (!id) return undefined;
  return SHOP_BY_ID.get(id);
}

export function getEquippedBadges(equipped: EquippedGear): Array<{ id: string; emoji: string; name: string }> {
  const badges: Array<{ id: string; emoji: string; name: string }> = [];
  for (const cat of SHOP_CATEGORIES) {
    const item = getShopItem(equipped[cat.id]);
    if (item) {
      badges.push({ id: item.id, emoji: item.badgeEmoji, name: item.name });
    }
  }
  return badges;
}

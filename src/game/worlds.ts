export type WorldId = 'mediterranean' | 'tropical' | 'cyber' | 'luxury' | 'aurora';

export const DEFAULT_WORLD_ID: WorldId = 'mediterranean';

export const WORLD_IDS: readonly WorldId[] = [
  'mediterranean',
  'tropical',
  'cyber',
  'luxury',
  'aurora',
] as const;

export type TimeOfDayPhase = 'sunrise' | 'morning' | 'noon' | 'sunset' | 'night';

export const TIME_OF_DAY_PHASES: readonly TimeOfDayPhase[] = [
  'sunrise',
  'morning',
  'noon',
  'sunset',
  'night',
] as const;

export const TIME_OF_DAY_LABELS: Record<TimeOfDayPhase, string> = {
  sunrise: 'זריחה',
  morning: 'בוקר',
  noon: 'צהריים',
  sunset: 'שקיעה',
  night: 'לילה',
};

// ~380m per atmospheric phase -> full 5-phase cycle every 1,900m looping seamlessly
export const PHASE_LENGTH_METERS = 380;

export interface WorldPhasePalette {
  skyTop: [number, number, number];
  skyMid: [number, number, number];
  skyHorizon: [number, number, number];
  seaTop: [number, number, number];
  seaMid: [number, number, number];
  seaDeep: [number, number, number];
  sunColor: [number, number, number];
  skylineFar: [number, number, number];
  skylineNear: [number, number, number];
  windowGlow: [number, number, number];
  pierPlankA: [number, number, number];
  pierPlankB: [number, number, number];
  pierEdge: [number, number, number];
  railLed: [number, number, number];
  laneLine: [number, number, number];
  nightFactor: number; // 0 = bright day, 0.45 = sunrise/sunset, 1 = night
  duskFactor: number; // 1 = golden sunrise/sunset warmth
}

export interface WorldDef {
  id: WorldId;
  name: string;
  description: string;
  price: number;
  isDefaultFree?: boolean;
  accentColor: string;
  demoPhaseOffset: number; // Showcase phase on Start Screen (0..5)
  previewStops: {
    day: string;
    sunset: string;
    night: string;
    sea: string;
    accent: string;
  };
  palettes: Record<TimeOfDayPhase, WorldPhasePalette>;
}

export interface InterpolatedWorldLighting {
  worldId: WorldId;
  phase: TimeOfDayPhase;
  phaseLabel: string;
  cycleProgress: number; // 0..1 across full 5-phase cycle
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  seaTop: string;
  seaMid: string;
  seaDeep: string;
  sunColor: string;
  skylineFar: string;
  skylineNear: string;
  windowGlow: string;
  pierPlankA: string;
  pierPlankB: string;
  pierEdge: string;
  railLedRgb: [number, number, number];
  laneLineRgb: [number, number, number];
  nightFactor: number;
  duskFactor: number;
  sunArcT: number; // 0..1 horizontal arc across sky
  sunElevation: number; // 0..1 height above horizon (0 at night)
  moonElevation: number; // 0..1 height above horizon at night
}

export function isWorldId(value: string): value is WorldId {
  return (WORLD_IDS as readonly string[]).includes(value);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  return [
    Math.round(lerp(a[0], b[0], t)),
    Math.round(lerp(a[1], b[1], t)),
    Math.round(lerp(a[2], b[2], t)),
  ];
}

function rgbStr(c: [number, number, number], alpha = 1): string {
  return alpha >= 1
    ? `rgb(${c[0]}, ${c[1]}, ${c[2]})`
    : `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${alpha.toFixed(3)})`;
}

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

export const WORLD_CATALOG: ReadonlyArray<WorldDef> = [
  {
    id: 'mediterranean',
    name: 'המזח הים-תיכוני',
    description: 'קו חוף ישראלי שטוף שמש, מגדלור, דקלים, מפרשיות ומזח עץ קלאסי.',
    price: 0,
    isDefaultFree: true,
    accentColor: '#00D4FF',
    demoPhaseOffset: 1.25,
    previewStops: {
      day: '#1e88e5',
      sunset: '#f97316',
      night: '#0b1530',
      sea: '#0284c7',
      accent: '#ffb800',
    },
    palettes: {
      sunrise: {
        skyTop: [48, 72, 134],
        skyMid: [188, 124, 128],
        skyHorizon: [255, 198, 132],
        seaTop: [36, 126, 176],
        seaMid: [18, 86, 140],
        seaDeep: [10, 48, 92],
        sunColor: [255, 224, 152],
        skylineFar: [86, 98, 134],
        skylineNear: [54, 68, 102],
        windowGlow: [255, 214, 120],
        pierPlankA: [168, 108, 62],
        pierPlankB: [148, 90, 48],
        pierEdge: [218, 158, 98],
        railLed: [255, 196, 72],
        laneLine: [255, 244, 214],
        nightFactor: 0.34,
        duskFactor: 0.9,
      },
      morning: {
        skyTop: [14, 128, 216],
        skyMid: [78, 186, 245],
        skyHorizon: [218, 246, 255],
        seaTop: [14, 165, 233],
        seaMid: [3, 118, 186],
        seaDeep: [7, 74, 132],
        sunColor: [255, 247, 194],
        skylineFar: [110, 158, 194],
        skylineNear: [68, 114, 150],
        windowGlow: [255, 246, 200],
        pierPlankA: [176, 112, 60],
        pierPlankB: [154, 94, 46],
        pierEdge: [224, 166, 104],
        railLed: [0, 212, 255],
        laneLine: [255, 250, 235],
        nightFactor: 0.0,
        duskFactor: 0.05,
      },
      noon: {
        skyTop: [8, 106, 202],
        skyMid: [54, 174, 242],
        skyHorizon: [196, 238, 255],
        seaTop: [6, 172, 228],
        seaMid: [2, 126, 192],
        seaDeep: [8, 76, 136],
        sunColor: [255, 252, 224],
        skylineFar: [98, 152, 192],
        skylineNear: [60, 108, 146],
        windowGlow: [255, 250, 215],
        pierPlankA: [184, 120, 66],
        pierPlankB: [162, 100, 52],
        pierEdge: [232, 174, 112],
        railLed: [0, 212, 255],
        laneLine: [255, 252, 240],
        nightFactor: 0.0,
        duskFactor: 0.0,
      },
      sunset: {
        skyTop: [46, 44, 106],
        skyMid: [194, 88, 92],
        skyHorizon: [255, 168, 86],
        seaTop: [28, 88, 142],
        seaMid: [18, 56, 106],
        seaDeep: [10, 32, 70],
        sunColor: [255, 174, 72],
        skylineFar: [72, 58, 102],
        skylineNear: [44, 38, 72],
        windowGlow: [255, 204, 102],
        pierPlankA: [152, 92, 56],
        pierPlankB: [130, 76, 44],
        pierEdge: [212, 144, 88],
        railLed: [255, 184, 0],
        laneLine: [255, 232, 180],
        nightFactor: 0.55,
        duskFactor: 1.0,
      },
      night: {
        skyTop: [8, 14, 34],
        skyMid: [14, 28, 62],
        skyHorizon: [24, 52, 94],
        seaTop: [10, 34, 68],
        seaMid: [8, 24, 52],
        seaDeep: [5, 14, 34],
        sunColor: [226, 238, 255],
        skylineFar: [20, 34, 66],
        skylineNear: [12, 24, 48],
        windowGlow: [255, 208, 96],
        pierPlankA: [88, 72, 64],
        pierPlankB: [74, 60, 54],
        pierEdge: [126, 106, 92],
        railLed: [0, 212, 255],
        laneLine: [125, 232, 255],
        nightFactor: 1.0,
        duskFactor: 0.0,
      },
    },
  },
  {
    id: 'tropical',
    name: 'לגונה טרופית',
    description: 'איי דקלים ירוקים, מי טורקיז צלולים, מזח במבוק וזוהר ביו-לומינסנטי בלילה.',
    price: 600,
    accentColor: '#10B981',
    demoPhaseOffset: 2.0,
    previewStops: {
      day: '#06b6d4',
      sunset: '#fb7185',
      night: '#062c3a',
      sea: '#14b8a6',
      accent: '#2dd4bf',
    },
    palettes: {
      sunrise: {
        skyTop: [46, 108, 152],
        skyMid: [224, 146, 134],
        skyHorizon: [255, 220, 154],
        seaTop: [22, 184, 172],
        seaMid: [12, 134, 138],
        seaDeep: [8, 78, 96],
        sunColor: [255, 232, 160],
        skylineFar: [48, 114, 98],
        skylineNear: [30, 88, 72],
        windowGlow: [255, 212, 112],
        pierPlankA: [194, 148, 86],
        pierPlankB: [172, 128, 70],
        pierEdge: [236, 196, 128],
        railLed: [255, 204, 84],
        laneLine: [255, 248, 220],
        nightFactor: 0.3,
        duskFactor: 0.88,
      },
      morning: {
        skyTop: [12, 152, 218],
        skyMid: [76, 214, 234],
        skyHorizon: [212, 252, 248],
        seaTop: [20, 206, 194],
        seaMid: [10, 154, 160],
        seaDeep: [6, 98, 116],
        sunColor: [255, 250, 200],
        skylineFar: [42, 138, 110],
        skylineNear: [24, 108, 82],
        windowGlow: [255, 240, 170],
        pierPlankA: [204, 158, 92],
        pierPlankB: [184, 138, 76],
        pierEdge: [242, 206, 136],
        railLed: [45, 212, 191],
        laneLine: [244, 255, 250],
        nightFactor: 0.0,
        duskFactor: 0.05,
      },
      noon: {
        skyTop: [8, 140, 208],
        skyMid: [62, 208, 228],
        skyHorizon: [204, 250, 244],
        seaTop: [16, 212, 198],
        seaMid: [10, 162, 166],
        seaDeep: [6, 102, 122],
        sunColor: [255, 254, 226],
        skylineFar: [38, 134, 104],
        skylineNear: [22, 102, 76],
        windowGlow: [255, 248, 200],
        pierPlankA: [210, 164, 96],
        pierPlankB: [188, 144, 80],
        pierEdge: [246, 212, 142],
        railLed: [45, 212, 191],
        laneLine: [246, 255, 250],
        nightFactor: 0.0,
        duskFactor: 0.0,
      },
      sunset: {
        skyTop: [52, 46, 108],
        skyMid: [226, 98, 110],
        skyHorizon: [255, 186, 100],
        seaTop: [24, 134, 146],
        seaMid: [14, 84, 108],
        seaDeep: [8, 46, 72],
        sunColor: [255, 178, 86],
        skylineFar: [52, 68, 88],
        skylineNear: [30, 48, 62],
        windowGlow: [255, 196, 86],
        pierPlankA: [176, 122, 72],
        pierPlankB: [154, 104, 58],
        pierEdge: [228, 174, 104],
        railLed: [255, 192, 64],
        laneLine: [255, 236, 190],
        nightFactor: 0.54,
        duskFactor: 1.0,
      },
      night: {
        skyTop: [6, 20, 38],
        skyMid: [10, 42, 64],
        skyHorizon: [16, 74, 92],
        seaTop: [10, 74, 92],
        seaMid: [6, 48, 68],
        seaDeep: [4, 26, 44],
        sunColor: [224, 248, 255],
        skylineFar: [14, 48, 56],
        skylineNear: [10, 34, 40],
        windowGlow: [255, 204, 92],
        pierPlankA: [106, 88, 68],
        pierPlankB: [90, 74, 58],
        pierEdge: [152, 126, 92],
        railLed: [255, 198, 72],
        laneLine: [72, 245, 224],
        nightFactor: 1.0,
        duskFactor: 0.0,
      },
    },
  },
  {
    id: 'cyber',
    name: 'מרינת סייבר',
    description: 'קו רקיע עתידני נקי, מזח מתכת מוברשת ועץ כהה עם השתקפויות טורקיז וזהב.',
    price: 950,
    accentColor: '#00D4FF',
    demoPhaseOffset: 4.0,
    previewStops: {
      day: '#1d4ed8',
      sunset: '#ea580c',
      night: '#070e1c',
      sea: '#0e7490',
      accent: '#00d4ff',
    },
    palettes: {
      sunrise: {
        skyTop: [28, 48, 92],
        skyMid: [106, 96, 134],
        skyHorizon: [244, 176, 118],
        seaTop: [22, 86, 126],
        seaMid: [14, 56, 94],
        seaDeep: [8, 30, 58],
        sunColor: [255, 214, 136],
        skylineFar: [48, 64, 98],
        skylineNear: [28, 42, 70],
        windowGlow: [0, 212, 255],
        pierPlankA: [78, 90, 108],
        pierPlankB: [64, 76, 94],
        pierEdge: [122, 146, 172],
        railLed: [0, 212, 255],
        laneLine: [168, 242, 255],
        nightFactor: 0.42,
        duskFactor: 0.85,
      },
      morning: {
        skyTop: [22, 78, 152],
        skyMid: [66, 146, 206],
        skyHorizon: [184, 228, 248],
        seaTop: [14, 126, 178],
        seaMid: [10, 86, 136],
        seaDeep: [8, 52, 92],
        sunColor: [255, 246, 206],
        skylineFar: [64, 96, 134],
        skylineNear: [38, 62, 94],
        windowGlow: [56, 224, 255],
        pierPlankA: [84, 98, 116],
        pierPlankB: [70, 84, 102],
        pierEdge: [138, 162, 188],
        railLed: [0, 212, 255],
        laneLine: [204, 246, 255],
        nightFactor: 0.12,
        duskFactor: 0.05,
      },
      noon: {
        skyTop: [18, 72, 144],
        skyMid: [58, 140, 202],
        skyHorizon: [176, 222, 246],
        seaTop: [14, 134, 184],
        seaMid: [10, 92, 142],
        seaDeep: [8, 54, 96],
        sunColor: [255, 250, 224],
        skylineFar: [60, 92, 128],
        skylineNear: [36, 58, 88],
        windowGlow: [125, 232, 255],
        pierPlankA: [90, 104, 122],
        pierPlankB: [76, 88, 106],
        pierEdge: [148, 174, 200],
        railLed: [0, 212, 255],
        laneLine: [212, 248, 255],
        nightFactor: 0.08,
        duskFactor: 0.0,
      },
      sunset: {
        skyTop: [18, 26, 62],
        skyMid: [138, 64, 78],
        skyHorizon: [252, 152, 68],
        seaTop: [18, 66, 106],
        seaMid: [12, 42, 76],
        seaDeep: [8, 22, 48],
        sunColor: [255, 184, 56],
        skylineFar: [42, 48, 82],
        skylineNear: [24, 30, 56],
        windowGlow: [255, 184, 0],
        pierPlankA: [70, 80, 98],
        pierPlankB: [58, 68, 86],
        pierEdge: [118, 136, 162],
        railLed: [255, 184, 0],
        laneLine: [110, 236, 255],
        nightFactor: 0.65,
        duskFactor: 0.95,
      },
      night: {
        skyTop: [7, 11, 24],
        skyMid: [12, 24, 48],
        skyHorizon: [18, 46, 78],
        seaTop: [10, 34, 62],
        seaMid: [7, 22, 44],
        seaDeep: [5, 13, 28],
        sunColor: [204, 242, 255],
        skylineFar: [18, 30, 56],
        skylineNear: [11, 20, 38],
        windowGlow: [0, 212, 255],
        pierPlankA: [58, 70, 88],
        pierPlankB: [48, 58, 74],
        pierEdge: [98, 122, 148],
        railLed: [0, 212, 255],
        laneLine: [0, 226, 255],
        nightFactor: 1.0,
        duskFactor: 0.0,
      },
    },
  },
  {
    id: 'luxury',
    name: 'טיילת היוקרה',
    description: 'מגדלי זכוכית, יאכטות פאר ומזח עץ טיק מהודר משמפניית זריחה ללילה מואר.',
    price: 1300,
    accentColor: '#FFB800',
    demoPhaseOffset: 3.1,
    previewStops: {
      day: '#38bdf8',
      sunset: '#f59e0b',
      night: '#111827',
      sea: '#0369a1',
      accent: '#ffb800',
    },
    palettes: {
      sunrise: {
        skyTop: [54, 72, 118],
        skyMid: [212, 162, 138],
        skyHorizon: [255, 228, 182],
        seaTop: [34, 116, 162],
        seaMid: [20, 76, 122],
        seaDeep: [12, 44, 80],
        sunColor: [255, 236, 184],
        skylineFar: [96, 104, 130],
        skylineNear: [62, 70, 96],
        windowGlow: [255, 220, 128],
        pierPlankA: [162, 118, 82],
        pierPlankB: [144, 102, 68],
        pierEdge: [224, 188, 134],
        railLed: [255, 206, 92],
        laneLine: [255, 246, 216],
        nightFactor: 0.32,
        duskFactor: 0.92,
      },
      morning: {
        skyTop: [20, 112, 192],
        skyMid: [96, 178, 234],
        skyHorizon: [232, 244, 252],
        seaTop: [16, 148, 204],
        seaMid: [10, 104, 162],
        seaDeep: [8, 64, 112],
        sunColor: [255, 248, 208],
        skylineFar: [112, 148, 182],
        skylineNear: [74, 108, 142],
        windowGlow: [255, 238, 176],
        pierPlankA: [172, 126, 86],
        pierPlankB: [154, 110, 74],
        pierEdge: [234, 198, 144],
        railLed: [255, 196, 68],
        laneLine: [255, 250, 232],
        nightFactor: 0.0,
        duskFactor: 0.1,
      },
      noon: {
        skyTop: [16, 100, 184],
        skyMid: [82, 168, 228],
        skyHorizon: [222, 240, 252],
        seaTop: [14, 152, 206],
        seaMid: [8, 108, 166],
        seaDeep: [8, 66, 116],
        sunColor: [255, 252, 228],
        skylineFar: [106, 144, 178],
        skylineNear: [68, 102, 136],
        windowGlow: [255, 244, 196],
        pierPlankA: [178, 132, 90],
        pierPlankB: [160, 116, 78],
        pierEdge: [238, 204, 150],
        railLed: [255, 196, 68],
        laneLine: [255, 252, 238],
        nightFactor: 0.0,
        duskFactor: 0.0,
      },
      sunset: {
        skyTop: [36, 38, 86],
        skyMid: [176, 98, 76],
        skyHorizon: [255, 196, 96],
        seaTop: [26, 82, 128],
        seaMid: [16, 52, 92],
        seaDeep: [10, 28, 60],
        sunColor: [255, 204, 88],
        skylineFar: [64, 62, 92],
        skylineNear: [38, 40, 64],
        windowGlow: [255, 210, 96],
        pierPlankA: [144, 102, 72],
        pierPlankB: [126, 88, 60],
        pierEdge: [218, 174, 112],
        railLed: [255, 184, 0],
        laneLine: [255, 232, 168],
        nightFactor: 0.56,
        duskFactor: 1.0,
      },
      night: {
        skyTop: [9, 13, 28],
        skyMid: [18, 28, 54],
        skyHorizon: [32, 48, 82],
        seaTop: [14, 34, 64],
        seaMid: [10, 24, 48],
        seaDeep: [6, 15, 32],
        sunColor: [244, 240, 224],
        skylineFar: [24, 34, 58],
        skylineNear: [16, 24, 44],
        windowGlow: [255, 204, 82],
        pierPlankA: [96, 78, 64],
        pierPlankB: [82, 66, 54],
        pierEdge: [168, 138, 92],
        railLed: [255, 192, 48],
        laneLine: [255, 220, 124],
        nightFactor: 1.0,
        duskFactor: 0.0,
      },
    },
  },
  {
    id: 'aurora',
    name: 'הזוהר הצפוני',
    description: 'פיורדים וקרחונים צפוניים, מגדלור ארקטי ורצועות זוהר צפוני מרקדות בשמי הלילה.',
    price: 1700,
    accentColor: '#34D399',
    demoPhaseOffset: 4.15,
    previewStops: {
      day: '#38bdf8',
      sunset: '#f472b6',
      night: '#061a26',
      sea: '#0284c7',
      accent: '#34d399',
    },
    palettes: {
      sunrise: {
        skyTop: [34, 68, 114],
        skyMid: [132, 138, 176],
        skyHorizon: [246, 206, 186],
        seaTop: [24, 114, 156],
        seaMid: [16, 78, 120],
        seaDeep: [10, 46, 82],
        sunColor: [255, 232, 198],
        skylineFar: [142, 176, 206],
        skylineNear: [94, 134, 168],
        windowGlow: [255, 216, 122],
        pierPlankA: [118, 132, 146],
        pierPlankB: [102, 116, 132],
        pierEdge: [176, 198, 216],
        railLed: [52, 211, 153],
        laneLine: [216, 250, 255],
        nightFactor: 0.36,
        duskFactor: 0.8,
      },
      morning: {
        skyTop: [24, 112, 182],
        skyMid: [102, 184, 228],
        skyHorizon: [224, 246, 255],
        seaTop: [20, 146, 192],
        seaMid: [14, 102, 152],
        seaDeep: [10, 62, 104],
        sunColor: [255, 250, 224],
        skylineFar: [174, 214, 238],
        skylineNear: [122, 168, 202],
        windowGlow: [255, 240, 176],
        pierPlankA: [124, 138, 152],
        pierPlankB: [108, 122, 138],
        pierEdge: [188, 210, 228],
        railLed: [56, 218, 255],
        laneLine: [232, 252, 255],
        nightFactor: 0.0,
        duskFactor: 0.0,
      },
      noon: {
        skyTop: [20, 104, 176],
        skyMid: [92, 178, 224],
        skyHorizon: [216, 244, 255],
        seaTop: [18, 150, 198],
        seaMid: [12, 106, 156],
        seaDeep: [8, 66, 108],
        sunColor: [255, 254, 238],
        skylineFar: [182, 222, 244],
        skylineNear: [128, 174, 208],
        windowGlow: [255, 248, 206],
        pierPlankA: [128, 142, 156],
        pierPlankB: [112, 126, 142],
        pierEdge: [194, 216, 234],
        railLed: [56, 218, 255],
        laneLine: [236, 252, 255],
        nightFactor: 0.0,
        duskFactor: 0.0,
      },
      sunset: {
        skyTop: [24, 42, 86],
        skyMid: [122, 88, 126],
        skyHorizon: [244, 166, 136],
        seaTop: [18, 84, 124],
        seaMid: [12, 54, 90],
        seaDeep: [8, 30, 58],
        sunColor: [255, 198, 136],
        skylineFar: [86, 114, 146],
        skylineNear: [54, 80, 112],
        windowGlow: [255, 214, 112],
        pierPlankA: [102, 116, 132],
        pierPlankB: [88, 102, 118],
        pierEdge: [158, 182, 204],
        railLed: [52, 211, 153],
        laneLine: [164, 248, 226],
        nightFactor: 0.62,
        duskFactor: 0.9,
      },
      night: {
        skyTop: [5, 16, 28],
        skyMid: [10, 38, 56],
        skyHorizon: [18, 66, 86],
        seaTop: [10, 48, 72],
        seaMid: [7, 32, 54],
        seaDeep: [5, 18, 34],
        sunColor: [228, 248, 255],
        skylineFar: [28, 64, 86],
        skylineNear: [18, 44, 64],
        windowGlow: [255, 222, 128],
        pierPlankA: [82, 98, 114],
        pierPlankB: [68, 84, 100],
        pierEdge: [132, 164, 186],
        railLed: [52, 232, 174],
        laneLine: [126, 252, 214],
        nightFactor: 1.0,
        duskFactor: 0.0,
      },
    },
  },
];

export function getWorldDef(worldId?: string): WorldDef {
  const found = WORLD_CATALOG.find((w) => w.id === worldId);
  return found ?? WORLD_CATALOG[0];
}

/**
 * Computes continuous, zero-flicker atmospheric lighting for any world and distance.
 * Smoothly cycles Sunrise -> Morning -> Noon -> Sunset -> Night -> Sunrise (~380m per phase).
 */
export function evaluateWorldLighting(
  worldId: WorldId,
  distance: number,
  isTitleDemo = false
): InterpolatedWorldLighting {
  const world = getWorldDef(worldId);
  const phaseCount = TIME_OF_DAY_PHASES.length;
  const rawPhase = isTitleDemo
    ? world.demoPhaseOffset
    : Math.max(0, distance) / PHASE_LENGTH_METERS;
  const wrapped = ((rawPhase % phaseCount) + phaseCount) % phaseCount;
  const idxA = Math.floor(wrapped) % phaseCount;
  const idxB = (idxA + 1) % phaseCount;
  const frac = smoothstep(wrapped - Math.floor(wrapped));

  const phaseA = TIME_OF_DAY_PHASES[idxA];
  const phaseB = TIME_OF_DAY_PHASES[idxB];
  const palA = world.palettes[phaseA];
  const palB = world.palettes[phaseB];

  const nightFactor = lerp(palA.nightFactor, palB.nightFactor, frac);
  const duskFactor = lerp(palA.duskFactor, palB.duskFactor, frac);
  const cycleProgress = wrapped / phaseCount;

  // Sun travels cleanly across the sky during Sunrise -> Morning -> Noon -> Sunset (wrapped 0..3.6)
  // Moon rises cleanly during Night (wrapped 3.6..5.0)
  let sunArcT = 0.5;
  let sunElevation = 0;
  let moonElevation = 0;
  if (wrapped <= 3.7) {
    sunArcT = Math.min(1, wrapped / 3.7);
    sunElevation = Math.sin(sunArcT * Math.PI);
  }
  if (wrapped >= 3.3) {
    const mT = Math.min(1, (wrapped - 3.3) / 1.7);
    moonElevation = Math.sin(mT * Math.PI);
  } else if (wrapped < 0.35) {
    moonElevation = Math.max(0, (0.35 - wrapped) / 0.35) * 0.28;
  }

  const dominantPhase = frac < 0.5 ? phaseA : phaseB;

  return {
    worldId: world.id,
    phase: dominantPhase,
    phaseLabel: TIME_OF_DAY_LABELS[dominantPhase],
    cycleProgress,
    skyTop: rgbStr(lerpRgb(palA.skyTop, palB.skyTop, frac)),
    skyMid: rgbStr(lerpRgb(palA.skyMid, palB.skyMid, frac)),
    skyHorizon: rgbStr(lerpRgb(palA.skyHorizon, palB.skyHorizon, frac)),
    seaTop: rgbStr(lerpRgb(palA.seaTop, palB.seaTop, frac)),
    seaMid: rgbStr(lerpRgb(palA.seaMid, palB.seaMid, frac)),
    seaDeep: rgbStr(lerpRgb(palA.seaDeep, palB.seaDeep, frac)),
    sunColor: rgbStr(lerpRgb(palA.sunColor, palB.sunColor, frac)),
    skylineFar: rgbStr(lerpRgb(palA.skylineFar, palB.skylineFar, frac)),
    skylineNear: rgbStr(lerpRgb(palA.skylineNear, palB.skylineNear, frac)),
    windowGlow: rgbStr(lerpRgb(palA.windowGlow, palB.windowGlow, frac)),
    pierPlankA: rgbStr(lerpRgb(palA.pierPlankA, palB.pierPlankA, frac)),
    pierPlankB: rgbStr(lerpRgb(palA.pierPlankB, palB.pierPlankB, frac)),
    pierEdge: rgbStr(lerpRgb(palA.pierEdge, palB.pierEdge, frac)),
    railLedRgb: lerpRgb(palA.railLed, palB.railLed, frac),
    laneLineRgb: lerpRgb(palA.laneLine, palB.laneLine, frac),
    nightFactor,
    duskFactor,
    sunArcT,
    sunElevation,
    moonElevation,
  };
}

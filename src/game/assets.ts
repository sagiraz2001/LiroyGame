import { COLLECTIBLE_ORDER, CollectibleKind, SliceBound, AssetsSummary } from './types';
import {
  DEFAULT_SKIN_ID,
  SKIN_ASSET_PATHS,
  SKIN_IDS,
  type SkinId,
} from './shopCatalog';

export interface LeroySpriteSheet {
  image: HTMLCanvasElement;
  frameCount: number;
  frameWidth: number;
  frameHeight: number;
}

export interface LeroyRig {
  head: HTMLCanvasElement;
  torso: HTMLCanvasElement;
  legs: HTMLCanvasElement;
  full: HTMLCanvasElement;
  width: number;
  height: number;
  hasLayers: boolean;
  spriteSheet?: LeroySpriteSheet;
}

export interface SkinSprite {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  anchorX: number;
  fromFile: boolean;
  dataUrl: string;
}

export interface GameAssets {
  loaded: boolean;
  splashUrl: string;
  splashLoaded: boolean;
  leroy: HTMLCanvasElement;
  leroyRig: LeroyRig;
  leroyFromFile: boolean;
  skins: Record<SkinId, SkinSprite>;
  items: Record<CollectibleKind, HTMLCanvasElement>;
  itemDataUrls: Record<CollectibleKind, string>;
  coinSprite: HTMLCanvasElement;
  coinDataUrl: string;
  itemsFromFile: boolean;
  sliceBounds: SliceBound[];
}

export interface LoadAssetsOptions {
  spriteSheetUrl?: string;
  spriteSheetFrames?: number;
}

function createCanvas(w: number, h: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w));
  canvas.height = Math.max(1, Math.round(h));
  return canvas;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = url;
  });
}

function isNearWhite(r: number, g: number, b: number, a: number): boolean {
  if (a < 200) return false;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  return r >= 228 && g >= 228 && b >= 228 && max - min <= 26;
}

function ensureTransparency(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;

  const { width, height } = canvas;
  if (width < 2 || height < 2) return;

  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;

  const cornerCoords: Array<[number, number]> = [
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1],
    [Math.floor(width / 2), 0],
    [Math.floor(width / 2), height - 1],
  ];

  let transparentSamples = 0;
  let whiteSamples = 0;
  for (const [cx, cy] of cornerCoords) {
    const idx = (cy * width + cx) * 4;
    if (data[idx + 3] < 200) {
      transparentSamples++;
    } else if (isNearWhite(data[idx], data[idx + 1], data[idx + 2], data[idx + 3])) {
      whiteSamples++;
    }
  }

  if (transparentSamples >= 2 || whiteSamples === 0) {
    return;
  }

  const visited = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;

  const tryPush = (x: number, y: number) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const pos = y * width + x;
    if (visited[pos]) return;
    const idx = pos * 4;
    if (isNearWhite(data[idx], data[idx + 1], data[idx + 2], data[idx + 3]) || data[idx + 3] < 180) {
      visited[pos] = 1;
      queue[tail++] = pos;
    }
  };

  for (let x = 0; x < width; x++) {
    tryPush(x, 0);
    tryPush(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    tryPush(0, y);
    tryPush(width - 1, y);
  }

  while (head < tail) {
    const pos = queue[head++];
    data[pos * 4 + 3] = 0;
    const x = pos % width;
    const y = (pos - x) / width;
    tryPush(x - 1, y);
    tryPush(x + 1, y);
    tryPush(x, y - 1);
    tryPush(x, y + 1);
  }

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const pos = y * width + x;
      if (visited[pos]) continue;
      const idx = pos * 4;
      const a = data[idx + 3];
      if (a === 0) continue;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const touchesCleared =
        visited[pos - 1] || visited[pos + 1] || visited[pos - width] || visited[pos + width];
      if (touchesCleared && r >= 205 && g >= 205 && b >= 205 && Math.max(r, g, b) - Math.min(r, g, b) <= 32) {
        data[idx + 3] = Math.round(a * 0.25);
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);
}

function cropTight(source: HTMLCanvasElement, pad = 4, alphaThreshold = 12): HTMLCanvasElement {
  const ctx = source.getContext('2d', { willReadFrequently: true });
  if (!ctx) return source;
  const { width, height } = source;
  const data = ctx.getImageData(0, 0, width, height).data;

  let minX = width;
  let maxX = -1;
  let minY = height;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const a = data[(y * width + x) * 4 + 3];
      if (a > alphaThreshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) return source;

  const sx = Math.max(0, minX - pad);
  const sy = Math.max(0, minY - pad);
  const sw = Math.min(width - sx, maxX - minX + 1 + pad * 2);
  const sh = Math.min(height - sy, maxY - minY + 1 + pad * 2);

  const out = createCanvas(sw, sh);
  const outCtx = out.getContext('2d');
  if (outCtx) {
    outCtx.drawImage(source, sx, sy, sw, sh, 0, 0, sw, sh);
  }
  return out;
}

/**
 * Splits a tightly cropped Leroy full-body sprite into 3 overlapping anatomical layers
 * (head, torso+arms+fishing-rod, legs) so procedural rigging can bob, counter-rotate,
 * and flex joints without looking like a rigid pasted sticker.
 */
function buildLeroyRig(full: HTMLCanvasElement, isFallback = false): LeroyRig {
  const w = full.width;
  const h = full.height;
  if (isFallback || w < 64 || h < 64) {
    return { head: full, torso: full, legs: full, full, width: w, height: h, hasLayers: false };
  }

  const headCanvas = createCanvas(w, h);
  const torsoCanvas = createCanvas(w, h);
  const legsCanvas = createCanvas(w, h);

  const hCtx = headCanvas.getContext('2d');
  const tCtx = torsoCanvas.getContext('2d');
  const lCtx = legsCanvas.getContext('2d');
  const srcCtx = full.getContext('2d', { willReadFrequently: true });
  if (!hCtx || !tCtx || !lCtx || !srcCtx) {
    return { head: full, torso: full, legs: full, full, width: w, height: h, hasLayers: false };
  }

  const src = srcCtx.getImageData(0, 0, w, h);
  const headData = hCtx.createImageData(w, h);
  const torsoData = tCtx.createImageData(w, h);
  const legsData = lCtx.createImageData(w, h);

  const d = src.data;
  const hd = headData.data;
  const td = torsoData.data;
  const ld = legsData.data;

  const smooth = (a: number, b: number, x: number): number => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };

  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const alpha = d[idx + 3];
      if (alpha === 0) continue;

      const u = x / w;

      // Head region: measured on leroy.png (head sits u ~ [0.46..0.725], v ~ [0.0..0.285])
      const inHeadX = smooth(0.45, 0.48, u) * (1 - smooth(0.715, 0.745, u));
      const inHeadY = 1 - smooth(0.255, 0.295, v);
      const headWeight = inHeadX * inHeadY;

      // Legs region: shorts & sneakers from v >= 0.525
      const legsWeight = smooth(0.515, 0.555, v);

      // Torso + Arms + Full Fishing Rod region: everything else with generous overlap at neck & hips
      const torsoWeight = Math.max(
        (1 - headWeight * 0.92) * (1 - smooth(0.565, 0.605, v)),
        u >= 0.72 && v < 0.58 ? 1 : 0
      );

      if (headWeight > 0.01) {
        hd[idx] = d[idx];
        hd[idx + 1] = d[idx + 1];
        hd[idx + 2] = d[idx + 2];
        hd[idx + 3] = Math.round(alpha * Math.min(1, headWeight));
      }
      if (torsoWeight > 0.01) {
        td[idx] = d[idx];
        td[idx + 1] = d[idx + 1];
        td[idx + 2] = d[idx + 2];
        td[idx + 3] = Math.round(alpha * Math.min(1, torsoWeight));
      }
      if (legsWeight > 0.01) {
        ld[idx] = d[idx];
        ld[idx + 1] = d[idx + 1];
        ld[idx + 2] = d[idx + 2];
        ld[idx + 3] = Math.round(alpha * Math.min(1, legsWeight));
      }
    }
  }

  hCtx.putImageData(headData, 0, 0);
  tCtx.putImageData(torsoData, 0, 0);
  lCtx.putImageData(legsData, 0, 0);

  return {
    head: headCanvas,
    torso: torsoCanvas,
    legs: legsCanvas,
    full,
    width: w,
    height: h,
    hasLayers: true,
  };
}

function createCoinSprite(): HTMLCanvasElement {
  const size = 128;
  const c = createCanvas(size, size);
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  ctx.save();
  ctx.translate(size / 2, size / 2);

  // Outer rim
  const outer = ctx.createRadialGradient(-10, -14, 10, 0, 0, 52);
  outer.addColorStop(0, '#fef9c3');
  outer.addColorStop(0.55, '#facc15');
  outer.addColorStop(1, '#d97706');
  ctx.fillStyle = outer;
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, 50, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Inner embossed ring
  const inner = ctx.createLinearGradient(-32, -32, 32, 32);
  inner.addColorStop(0, '#fde047');
  inner.addColorStop(1, '#ca8a04');
  ctx.fillStyle = inner;
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 36, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glossy fish/star emblem inside coin
  ctx.fillStyle = '#fffbeb';
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 20 : 9.5;
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Specular streak
  ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
  ctx.beginPath();
  ctx.ellipse(-18, -22, 13, 6, -0.65, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  return c;
}

interface Segment {
  start: number;
  end: number;
}

function sliceItemsSheet(img: HTMLImageElement): {
  items: Record<CollectibleKind, HTMLCanvasElement>;
  bounds: SliceBound[];
} {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const sheet = createCanvas(w, h);
  const ctx = sheet.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return buildFallbackItemsWithBounds();
  }

  ctx.drawImage(img, 0, 0);
  ensureTransparency(sheet);

  const data = ctx.getImageData(0, 0, w, h).data;
  const alphaThreshold = 15;

  const activeCol = new Uint8Array(w);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      if (data[(y * w + x) * 4 + 3] > alphaThreshold) {
        activeCol[x] = 1;
        break;
      }
    }
  }

  let segments: Segment[] = [];
  let inSeg = false;
  let segStart = 0;
  for (let x = 0; x < w; x++) {
    if (activeCol[x] && !inSeg) {
      segStart = x;
      inSeg = true;
    } else if (!activeCol[x] && inSeg) {
      segments.push({ start: segStart, end: x - 1 });
      inSeg = false;
    }
  }
  if (inSeg) {
    segments.push({ start: segStart, end: w - 1 });
  }

  const mergeGap = Math.max(4, Math.floor(w * 0.008));
  const merged: Segment[] = [];
  for (const seg of segments) {
    const prev = merged[merged.length - 1];
    if (prev && seg.start - prev.end - 1 <= mergeGap) {
      prev.end = seg.end;
    } else {
      merged.push({ ...seg });
    }
  }

  segments = merged.filter((s) => s.end - s.start + 1 >= 8);

  while (segments.length > 5) {
    let bestIdx = 0;
    let bestGap = Infinity;
    for (let i = 0; i < segments.length - 1; i++) {
      const gap = segments[i + 1].start - segments[i].end;
      if (gap < bestGap) {
        bestGap = gap;
        bestIdx = i;
      }
    }
    segments[bestIdx].end = segments[bestIdx + 1].end;
    segments.splice(bestIdx + 1, 1);
  }

  if (segments.length !== 5) {
    const stripW = w / 5;
    segments = [0, 1, 2, 3, 4].map((i) => ({
      start: Math.floor(i * stripW),
      end: Math.min(w - 1, Math.floor((i + 1) * stripW) - 1),
    }));
  }

  const items = {} as Record<CollectibleKind, HTMLCanvasElement>;
  const bounds: SliceBound[] = [];

  COLLECTIBLE_ORDER.forEach((kind, index) => {
    const seg = segments[index];
    let minY = h;
    let maxY = -1;
    let minX = seg.end;
    let maxX = seg.start;

    for (let y = 0; y < h; y++) {
      for (let x = seg.start; x <= seg.end; x++) {
        if (data[(y * w + x) * 4 + 3] > alphaThreshold) {
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
        }
      }
    }

    if (maxY < minY || maxX < minX) {
      items[kind] = createFallbackItem(kind);
      bounds.push({ kind, x: seg.start, y: 0, w: seg.end - seg.start + 1, h });
      return;
    }

    const cropW = maxX - minX + 1;
    const cropH = maxY - minY + 1;
    const squareSize = Math.max(cropW, cropH) + 8;
    const out = createCanvas(squareSize, squareSize);
    const outCtx = out.getContext('2d');
    if (outCtx) {
      const dx = Math.round((squareSize - cropW) / 2);
      const dy = Math.round((squareSize - cropH) / 2);
      outCtx.drawImage(sheet, minX, minY, cropW, cropH, dx, dy, cropW, cropH);
    }

    items[kind] = out;
    bounds.push({ kind, x: minX, y: minY, w: cropW, h: cropH });
  });

  return { items, bounds };
}

/* ============ Vector Canvas Fallbacks ============ */

function createFallbackLeroy(): HTMLCanvasElement {
  const c = createCanvas(220, 260);
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  ctx.save();
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#0f2942';

  ctx.beginPath();
  ctx.moveTo(45, 130);
  ctx.lineTo(195, 42);
  ctx.stroke();

  ctx.fillStyle = '#3b82f6';
  ctx.fillRect(72, 165, 28, 42);
  ctx.strokeRect(72, 165, 28, 42);
  ctx.fillRect(114, 165, 28, 42);
  ctx.strokeRect(114, 165, 28, 42);

  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.ellipse(78, 224, 24, 13, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(134, 226, 24, 13, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.roundRect(66, 98, 82, 74, 18);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#a89f78';
  ctx.beginPath();
  ctx.roundRect(64, 98, 28, 70, 10);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(122, 98, 28, 70, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f5c7a3';
  ctx.beginPath();
  ctx.arc(108, 66, 36, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#5c3a21';
  ctx.beginPath();
  ctx.arc(108, 56, 36, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#0f2942';
  ctx.beginPath();
  ctx.arc(96, 66, 4, 0, Math.PI * 2);
  ctx.arc(120, 66, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(108, 75, 13, 0.15, Math.PI - 0.15);
  ctx.stroke();

  ctx.restore();
  return c;
}

function createFallbackItem(kind: CollectibleKind): HTMLCanvasElement {
  const c = createCanvas(128, 128);
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  ctx.save();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#1e293b';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (kind) {
    case 'hummus': {
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.ellipse(64, 72, 46, 28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.ellipse(64, 62, 38, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.arc(64, 62, 10, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'banana': {
      ctx.fillStyle = '#facc15';
      for (const rot of [-0.35, 0, 0.3]) {
        ctx.save();
        ctx.translate(64, 68);
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.moveTo(-10, -34);
        ctx.quadraticCurveTo(32, 0, -6, 38);
        ctx.quadraticCurveTo(10, 2, -10, -34);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      break;
    }
    case 'eggplant': {
      ctx.fillStyle = '#7e22ce';
      ctx.beginPath();
      ctx.ellipse(64, 72, 30, 38, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.ellipse(72, 34, 18, 10, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'beans': {
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.roundRect(34, 34, 60, 70, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(36, 56, 56, 28);
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.ellipse(64, 36, 27, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'fish': {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.ellipse(60, 66, 36, 22, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(88, 56);
      ctx.lineTo(114, 38);
      ctx.lineTo(106, 78);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0f2942';
      ctx.beginPath();
      ctx.arc(42, 62, 5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  ctx.restore();
  return c;
}

function buildFallbackItemsWithBounds(): {
  items: Record<CollectibleKind, HTMLCanvasElement>;
  bounds: SliceBound[];
} {
  const items = {} as Record<CollectibleKind, HTMLCanvasElement>;
  const bounds: SliceBound[] = [];
  for (const kind of COLLECTIBLE_ORDER) {
    items[kind] = createFallbackItem(kind);
    bounds.push({ kind, x: 0, y: 0, w: 128, h: 128 });
  }
  return { items, bounds };
}

function cropSkinAligned(rawCanvas: HTMLCanvasElement): {
  canvas: HTMLCanvasElement;
  anchorX: number;
} {
  ensureTransparency(rawCanvas);
  if (rawCanvas.width === 1024 && rawCanvas.height === 1024) {
    const sx = 48;
    const sy = 24;
    const sw = 864;
    const sh = 968;
    const out = createCanvas(sw, sh);
    const outCtx = out.getContext('2d');
    if (outCtx) {
      outCtx.drawImage(rawCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
    }
    return { canvas: out, anchorX: 0.5405 };
  }
  return { canvas: cropTight(rawCanvas, 6, 12), anchorX: 0.5 };
}

export function createPlaceholderAssets(): GameAssets {
  const fallback = buildFallbackItemsWithBounds();
  const itemDataUrls = {} as Record<CollectibleKind, string>;
  for (const kind of COLLECTIBLE_ORDER) {
    itemDataUrls[kind] = fallback.items[kind].toDataURL('image/png');
  }
  const coinSprite = createCoinSprite();
  const leroy = createFallbackLeroy();
  const skins = {} as Record<SkinId, SkinSprite>;
  for (const skinId of SKIN_IDS) {
    skins[skinId] = {
      canvas: leroy,
      width: leroy.width,
      height: leroy.height,
      anchorX: 0.5,
      fromFile: false,
      dataUrl: SKIN_ASSET_PATHS[skinId],
    };
  }
  return {
    loaded: false,
    splashUrl: '/assets/splash.png',
    splashLoaded: false,
    leroy,
    leroyRig: buildLeroyRig(leroy, true),
    leroyFromFile: false,
    skins,
    items: fallback.items,
    itemDataUrls,
    coinSprite,
    coinDataUrl: coinSprite.toDataURL('image/png'),
    itemsFromFile: false,
    sliceBounds: fallback.bounds,
  };
}

export async function loadGameAssets(options?: LoadAssetsOptions): Promise<GameAssets> {
  const assets = createPlaceholderAssets();

  const tasks: Array<Promise<HTMLImageElement>> = [
    loadImage('/assets/splash.png'),
    loadImage('/assets/items-sheet.png'),
    ...SKIN_IDS.map((id) => loadImage(SKIN_ASSET_PATHS[id])),
  ];
  if (options?.spriteSheetUrl) {
    tasks.push(loadImage(options.spriteSheetUrl));
  }

  const results = await Promise.allSettled(tasks);
  const splashRes = results[0];
  const sheetRes = results[1];
  const skinResults = results.slice(2, 2 + SKIN_IDS.length);
  const optSheetRes = options?.spriteSheetUrl ? results[2 + SKIN_IDS.length] : undefined;

  if (splashRes.status === 'fulfilled') {
    assets.splashLoaded = true;
  }

  // First process default skin, then non-default skins (falling back to default if any fails)
  const defaultIdx = SKIN_IDS.indexOf(DEFAULT_SKIN_ID);
  const defaultRes = skinResults[defaultIdx];
  if (defaultRes && defaultRes.status === 'fulfilled') {
    const img = defaultRes.value;
    const rawCanvas = createCanvas(img.naturalWidth || img.width, img.naturalHeight || img.height);
    const ctx = rawCanvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(img, 0, 0);
      const { canvas: aligned, anchorX } = cropSkinAligned(rawCanvas);
      assets.skins.skin_default = {
        canvas: aligned,
        width: aligned.width,
        height: aligned.height,
        anchorX,
        fromFile: true,
        dataUrl: SKIN_ASSET_PATHS.skin_default,
      };
      assets.leroy = aligned;
      assets.leroyRig = buildLeroyRig(aligned, false);
      assets.leroyFromFile = true;
    }
  }

  SKIN_IDS.forEach((skinId, idx) => {
    if (skinId === DEFAULT_SKIN_ID) return;
    const res = skinResults[idx];
    if (res && res.status === 'fulfilled') {
      const img = res.value;
      const rawCanvas = createCanvas(img.naturalWidth || img.width, img.naturalHeight || img.height);
      const ctx = rawCanvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        const { canvas: aligned, anchorX } = cropSkinAligned(rawCanvas);
        assets.skins[skinId] = {
          canvas: aligned,
          width: aligned.width,
          height: aligned.height,
          anchorX,
          fromFile: true,
          dataUrl: SKIN_ASSET_PATHS[skinId],
        };
        return;
      }
    }
    assets.skins[skinId] = {
      ...assets.skins.skin_default,
      fromFile: false,
      dataUrl: SKIN_ASSET_PATHS[skinId],
    };
  });

  if (optSheetRes && optSheetRes.status === 'fulfilled' && options?.spriteSheetFrames) {
    const sImg = optSheetRes.value;
    const sCanvas = createCanvas(sImg.naturalWidth || sImg.width, sImg.naturalHeight || sImg.height);
    const sCtx = sCanvas.getContext('2d');
    if (sCtx) {
      sCtx.drawImage(sImg, 0, 0);
      ensureTransparency(sCanvas);
      const frameCount = Math.max(1, options.spriteSheetFrames);
      assets.leroyRig.spriteSheet = {
        image: sCanvas,
        frameCount,
        frameWidth: sCanvas.width / frameCount,
        frameHeight: sCanvas.height,
      };
    }
  }

  if (sheetRes.status === 'fulfilled') {
    const { items, bounds } = sliceItemsSheet(sheetRes.value);
    assets.items = items;
    assets.sliceBounds = bounds;
    assets.itemsFromFile = true;
    for (const kind of COLLECTIBLE_ORDER) {
      assets.itemDataUrls[kind] = items[kind].toDataURL('image/png');
    }
  }

  assets.loaded = true;
  return assets;
}

export function getAssetsSummary(assets: GameAssets): AssetsSummary {
  const loadedSkins = SKIN_IDS.filter((id) => assets.skins[id]?.fromFile);
  return {
    loaded: assets.loaded,
    splashLoaded: assets.splashLoaded,
    leroyFromFile: assets.leroyFromFile,
    itemsFromFile: assets.itemsFromFile,
    leroySize: { w: assets.leroy.width, h: assets.leroy.height },
    hasRigLayers: assets.leroyRig.hasLayers,
    loadedSkins,
    sliceBounds: assets.sliceBounds,
  };
}

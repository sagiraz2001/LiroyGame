import { COLLECTIBLE_ORDER, CollectibleKind, SliceBound, AssetsSummary } from './types';

export interface GameAssets {
  loaded: boolean;
  splashUrl: string;
  splashLoaded: boolean;
  leroy: HTMLCanvasElement;
  leroyFromFile: boolean;
  items: Record<CollectibleKind, HTMLCanvasElement>;
  itemDataUrls: Record<CollectibleKind, string>;
  itemsFromFile: boolean;
  sliceBounds: SliceBound[];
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

/**
 * Checks whether corners are already transparent. If opaque near-white background
 * is detected (e.g. saved as JPG/opaque PNG), runs a BFS flood-fill from all
 * border pixels matching near-white, followed by a 1px edge fringe cleanup.
 */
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

  // Already has proper alpha transparency — leave interior whites untouched!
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

  // 1px soft fringe feather on border pixels touching cleared background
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

  // X-projection: detect columns with non-transparent pixels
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

  // Merge tiny internal gaps (e.g. stray splash droplet next to fish)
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

  // Discard tiny noise speckles (< 8px wide)
  segments = merged.filter((s) => s.end - s.start + 1 >= 8);

  // If more than 5 segments, iteratively merge closest adjacent pair until 5 remain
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

  // Fallback to equal 5 horizontal strips if detection did not yield 5 items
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

  // Fishing rod
  ctx.beginPath();
  ctx.moveTo(45, 130);
  ctx.lineTo(195, 42);
  ctx.stroke();

  // Legs
  ctx.fillStyle = '#3b82f6';
  ctx.fillRect(72, 165, 28, 42);
  ctx.strokeRect(72, 165, 28, 42);
  ctx.fillRect(114, 165, 28, 42);
  ctx.strokeRect(114, 165, 28, 42);

  // Shoes
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.ellipse(78, 224, 24, 13, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(134, 226, 24, 13, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Torso (black shirt + khaki vest)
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

  // Head
  ctx.fillStyle = '#f5c7a3';
  ctx.beginPath();
  ctx.arc(108, 66, 36, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hair
  ctx.fillStyle = '#5c3a21';
  ctx.beginPath();
  ctx.arc(108, 56, 36, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Eyes & smile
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

export function createPlaceholderAssets(): GameAssets {
  const fallback = buildFallbackItemsWithBounds();
  const itemDataUrls = {} as Record<CollectibleKind, string>;
  for (const kind of COLLECTIBLE_ORDER) {
    itemDataUrls[kind] = fallback.items[kind].toDataURL('image/png');
  }
  return {
    loaded: false,
    splashUrl: '/assets/splash.png',
    splashLoaded: false,
    leroy: createFallbackLeroy(),
    leroyFromFile: false,
    items: fallback.items,
    itemDataUrls,
    itemsFromFile: false,
    sliceBounds: fallback.bounds,
  };
}

export async function loadGameAssets(): Promise<GameAssets> {
  const assets = createPlaceholderAssets();

  const [splashRes, leroyRes, sheetRes] = await Promise.allSettled([
    loadImage('/assets/splash.png'),
    loadImage('/assets/leroy.png'),
    loadImage('/assets/items-sheet.png'),
  ]);

  if (splashRes.status === 'fulfilled') {
    assets.splashLoaded = true;
  }

  if (leroyRes.status === 'fulfilled') {
    const img = leroyRes.value;
    const rawCanvas = createCanvas(img.naturalWidth || img.width, img.naturalHeight || img.height);
    const ctx = rawCanvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(img, 0, 0);
      ensureTransparency(rawCanvas);
      assets.leroy = cropTight(rawCanvas, 6, 12);
      assets.leroyFromFile = true;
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
  return {
    loaded: assets.loaded,
    splashLoaded: assets.splashLoaded,
    leroyFromFile: assets.leroyFromFile,
    itemsFromFile: assets.itemsFromFile,
    leroySize: { w: assets.leroy.width, h: assets.leroy.height },
    sliceBounds: assets.sliceBounds,
  };
}

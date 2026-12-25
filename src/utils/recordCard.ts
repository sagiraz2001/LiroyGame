import { DEFAULT_SKIN_ID, isSkinId } from '../game/shopCatalog';
import { GameAssets } from '../game/assets';
import { PlayerProfile, RunStats } from '../game/types';
import { getRankInfo } from '../services/rankService';

function loadSameOriginImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function generateRecordCardPng(params: {
  assets: GameAssets;
  profile: PlayerProfile;
  stats: RunStats;
  globalRankText?: string | null;
}): Promise<{ blob: Blob; dataUrl: string }> {
  const { assets, profile, stats, globalRankText } = params;
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  // Deep obsidian-to-coastal gradient
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0B0F17');
  bg.addColorStop(0.55, '#102136');
  bg.addColorStop(1, '#0B1726');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle geometric grid texture
  ctx.strokeStyle = 'rgba(0, 212, 255, 0.06)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= W; x += 60) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 0; y <= H; y += 60) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Gold bevel frame
  ctx.strokeStyle = '#FFB800';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(28, 28, W - 56, H - 56, 36);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(0, 212, 255, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(44, 44, W - 88, H - 88, 26);
  ctx.stroke();

  // Header Title (RTL)
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFB800';
  ctx.font = '900 66px system-ui, -apple-system, sans-serif';
  ctx.fillText('לירוי ראן', W / 2, 130);

  ctx.fillStyle = '#7DD3FC';
  ctx.font = '700 32px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    stats.isNewHighScore ? 'שיא אישי חדש על המזח!' : 'מרוץ החומוס והדגים',
    W / 2,
    182
  );

  // Center radial glow behind Leroy
  const glow = ctx.createRadialGradient(W / 2, 470, 40, W / 2, 470, 290);
  glow.addColorStop(0, 'rgba(0, 212, 255, 0.35)');
  glow.addColorStop(0.55, 'rgba(255, 184, 0, 0.14)');
  glow.addColorStop(1, 'rgba(11, 15, 23, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(W / 2, 470, 290, 0, Math.PI * 2);
  ctx.fill();

  // Same-origin Leroy PNG sprite ONLY (zero CORS taint!)
  const skinKey =
    profile.equipped.skin && isSkinId(profile.equipped.skin)
      ? profile.equipped.skin
      : DEFAULT_SKIN_ID;
  const skinDataUrl =
    assets.skins[skinKey]?.dataUrl ?? assets.skins[DEFAULT_SKIN_ID]?.dataUrl ?? '';
  if (skinDataUrl) {
    const img = await loadSameOriginImage(skinDataUrl);
    if (img) {
      const targetH = 430;
      const targetW = (img.width / Math.max(1, img.height)) * targetH;
      ctx.drawImage(img, (W - targetW) / 2, 240, targetW, targetH);
    }
  }

  // @username (LTR) + Rank
  const rank = getRankInfo(profile.xp ?? 0);
  ctx.direction = 'ltr';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 44px system-ui, -apple-system, sans-serif';
  ctx.fillText(`@${profile.username}`, W / 2, 735);

  ctx.direction = 'rtl';
  ctx.fillStyle = '#FFB800';
  ctx.font = '800 30px system-ui, -apple-system, sans-serif';
  const rankLine = globalRankText
    ? `דרגה ${rank.tier} · ${rank.title} · ${globalRankText}`
    : `דרגה ${rank.tier} · ${rank.title}`;
  ctx.fillText(rankLine, W / 2, 788);

  // 3 Stat Cards
  const cardY = 845;
  const cardW = 290;
  const cardH = 210;
  const gap = 30;
  const startX = (W - (cardW * 3 + gap * 2)) / 2;

  const cards = [
    { label: 'ניקוד', value: stats.score.toLocaleString('en-US'), color: '#FFB800' },
    { label: 'מרחק (מ׳)', value: stats.distance.toLocaleString('en-US'), color: '#00D4FF' },
    { label: 'דגים בריצה', value: String(stats.fishEarned ?? stats.counts.fish), color: '#7DD3FC' },
  ];

  cards.forEach((c, idx) => {
    const cx = startX + idx * (cardW + gap);
    ctx.fillStyle = '#131A26';
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(cx, cardY, cardW, cardH, 24);
    ctx.fill();
    ctx.stroke();

    ctx.direction = 'rtl';
    ctx.fillStyle = '#94A3B8';
    ctx.font = '800 28px system-ui, -apple-system, sans-serif';
    ctx.fillText(c.label, cx + cardW / 2, cardY + 66);

    ctx.direction = 'ltr';
    ctx.fillStyle = c.color;
    ctx.font = '900 58px system-ui, -apple-system, sans-serif';
    ctx.fillText(c.value, cx + cardW / 2, cardY + 150);
  });

  // Footer URL
  ctx.direction = 'ltr';
  ctx.fillStyle = '#64748B';
  ctx.font = '700 28px system-ui, -apple-system, sans-serif';
  ctx.fillText('liroygame.razzsagi2001.workers.dev', W / 2, 1255);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/png');
  });
  const dataUrl = canvas.toDataURL('image/png');
  return { blob, dataUrl };
}

export async function shareOrDownloadRecordCard(
  blob: Blob,
  dataUrl: string,
  shareText: string
): Promise<'shared' | 'cancelled' | 'downloaded'> {
  try {
    const file = new File([blob], 'liroy-run-record.png', { type: 'image/png' });
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [file] }) &&
      typeof navigator.share === 'function'
    ) {
      await navigator.share({
        files: [file],
        title: 'לירוי ראן',
        text: shareText,
      });
      return 'shared';
    }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return 'cancelled';
    }
  }

  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = 'liroy-run-record.png';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  return 'downloaded';
}

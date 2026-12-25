import { DuelTarget } from '../game/types';

export const PRODUCTION_BASE_URL = 'https://liroygame.razzsagi2001.workers.dev';
const USERNAME_REGEX = /^[a-zA-Z0-9_]{2,20}$/;

export function buildDuelChallengeUrl(username: string, score: number, distance: number): string {
  const safeUser = USERNAME_REGEX.test(username) ? username : 'Liroy_Player';
  const safeScore = Math.max(100, Math.min(50_000_000, Math.round(score)));
  const safeDist = Math.max(50, Math.min(100_000, Math.round(distance)));
  return `${PRODUCTION_BASE_URL}/?duel=${encodeURIComponent(safeUser)}&score=${safeScore}&dist=${safeDist}`;
}

export function buildDuelWhatsAppHref(username: string, score: number, distance: number): string {
  const link = buildDuelChallengeUrl(username, score, distance);
  const text = `שברתי ${Math.round(score).toLocaleString('he-IL')} נק׳ (${Math.round(distance)} מ׳) בלירוי ראן! בוא נראה אם אתה מצליח לעקוף אותי 👇\n${link}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function parseIncomingDuelFromUrl(): DuelTarget | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const duelRaw = params.get('duel');
    const scoreRaw = params.get('score');
    const distRaw = params.get('dist');
    if (!duelRaw || !scoreRaw || !distRaw) return null;

    const username = duelRaw.trim();
    if (!USERNAME_REGEX.test(username)) return null;

    const scoreNum = Number(scoreRaw);
    const distNum = Number(distRaw);
    if (!Number.isFinite(scoreNum) || !Number.isFinite(distNum)) return null;

    const targetScore = Math.floor(scoreNum);
    const targetDistance = Math.floor(distNum);
    if (targetScore < 100 || targetScore > 50_000_000) return null;
    if (targetDistance < 50 || targetDistance > 100_000) return null;

    return {
      uid: `duel_${username.toLowerCase()}`,
      username,
      displayName: `@${username}`,
      targetScore,
      targetDistance,
    };
  } catch {
    return null;
  }
}

export function clearDuelQueryFromUrl(): void {
  if (typeof window === 'undefined') return;
  try {
    window.history.replaceState({}, '', window.location.pathname);
  } catch {
    // ignore
  }
}

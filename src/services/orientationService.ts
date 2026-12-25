import type { CameraZoomMode } from '../game/types';

export const CAMERA_ZOOM_KEY = 'liroy_camera_zoom_v1';

export function loadCameraZoom(): CameraZoomMode {
  try {
    const raw = localStorage.getItem(CAMERA_ZOOM_KEY);
    return raw === 'normal' ? 'normal' : 'compact';
  } catch {
    return 'compact';
  }
}

export function saveCameraZoom(mode: CameraZoomMode): void {
  try {
    localStorage.setItem(CAMERA_ZOOM_KEY, mode);
  } catch {
    // ignore storage errors
  }
}

export interface OrientationToggleResult {
  ok: boolean;
  lockedTo?: 'landscape' | 'portrait';
  fallbackHint?: string;
}

interface ScreenOrientationWithLock extends ScreenOrientation {
  lock?: (orientation: 'landscape' | 'portrait' | 'any') => Promise<void>;
}

export async function toggleOrientationMode(
  currentlyLandscape: boolean
): Promise<OrientationToggleResult> {
  const target: 'landscape' | 'portrait' = currentlyLandscape ? 'portrait' : 'landscape';
  const fallbackHint = currentlyLandscape
    ? 'סובב את הטלפון לאורך — המשחק יתאים את עצמו אוטומטית 📱↕️'
    : 'סובב את הטלפון לרוחב — המשחק יתאים את עצמו אוטומטית 📱↪️';

  if (typeof window === 'undefined' || typeof screen === 'undefined') {
    return { ok: false, fallbackHint };
  }

  const orient = screen.orientation as ScreenOrientationWithLock | undefined;
  if (!orient || typeof orient.lock !== 'function') {
    return { ok: false, fallbackHint };
  }

  try {
    if (target === 'landscape') {
      const docEl = document.documentElement;
      if (!document.fullscreenElement && typeof docEl.requestFullscreen === 'function') {
        await docEl.requestFullscreen().catch(() => undefined);
      }
      await orient.lock('landscape');
      return { ok: true, lockedTo: 'landscape' };
    } else {
      if (typeof orient.unlock === 'function') {
        orient.unlock();
      } else {
        await orient.lock('portrait').catch(() => undefined);
      }
      if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
        await document.exitFullscreen().catch(() => undefined);
      }
      return { ok: true, lockedTo: 'portrait' };
    }
  } catch {
    return { ok: false, fallbackHint };
  }
}

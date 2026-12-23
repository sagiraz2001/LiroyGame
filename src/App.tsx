import { useEffect, useRef, useState } from 'react';
import { createPlaceholderAssets, GameAssets, loadGameAssets } from './game/assets';
import { SoundEngine } from './game/audio';
import { GameEngine } from './game/engine';
import { HudSnapshot, InputAction } from './game/types';
import { GameOverModal } from './components/GameOverModal';
import { HUD } from './components/HUD';
import { PauseOverlay } from './components/PauseOverlay';
import { StartScreen } from './components/StartScreen';

const INITIAL_HUD: HudSnapshot = {
  phase: 'start',
  score: 0,
  distance: 0,
  highScore: 0,
  comboCount: 0,
  multiplier: 1,
  hasShield: false,
  turboCharge: 0,
  turboActive: false,
  turboRemainingRatio: 0,
  muted: false,
  stats: {
    score: 0,
    distance: 0,
    highScore: 0,
    isNewHighScore: false,
    maxCombo: 0,
    obstaclesSmashed: 0,
    counts: { hummus: 0, banana: 0, eggplant: 0, beans: 0, fish: 0 },
  },
};

const SWIPE_THRESHOLD = 22;

export function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);
  const [assets, setAssets] = useState<GameAssets>(() => createPlaceholderAssets());
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const sound = new SoundEngine();
    soundRef.current = sound;

    const engine = new GameEngine(canvas, assets, sound, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    engine.startLoop();

    let cancelled = false;
    void loadGameAssets().then((loadedAssets) => {
      if (cancelled) return;
      engine.setAssets(loadedAssets);
      setAssets(loadedAssets);
    });

    const onResize = () => engine.handleResize();
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);

    const onVisibility = () => {
      if (document.hidden) {
        engine.pauseIfPlaying();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    // Keyboard controls: Arrows, WASD, Spacebar, Pause (P/Esc), Mute (M)
    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight' ||
        e.key === 'ArrowUp' ||
        e.key === 'ArrowDown' ||
        e.key === ' '
      ) {
        e.preventDefault();
      }

      if (key === 'm') {
        engine.toggleMute();
        return;
      }

      if (key === 'p' || e.key === 'Escape') {
        engine.togglePause();
        return;
      }

      let action: InputAction | null = null;
      if (e.key === 'ArrowLeft' || key === 'a') action = 'left';
      else if (e.key === 'ArrowRight' || key === 'd') action = 'right';
      else if (e.key === 'ArrowUp' || key === 'w' || e.key === ' ') action = 'jump';
      else if (e.key === 'ArrowDown' || key === 's') action = 'slide';

      if (action) {
        engine.handleAction(action);
      }
    };
    window.addEventListener('keydown', onKeyDown, { passive: false });

    // Responsive Touch Swipe Controls (iOS Safari + Android Chrome) with passive:false
    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let gestureHandled = false;
    let activeTouchId: number | null = null;

    const handleSwipeCheck = (curX: number, curY: number, isEnd: boolean) => {
      if (gestureHandled) return;
      const dx = curX - startX;
      const dy = curY - startY;
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);
      const threshold = isEnd ? 18 : SWIPE_THRESHOLD;

      if (absX < threshold && absY < threshold) return;

      gestureHandled = true;
      if (absX > absY) {
        engine.handleAction(dx < 0 ? 'left' : 'right');
      } else {
        engine.handleAction(dy < 0 ? 'jump' : 'slide');
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      // Allow UI buttons/modals to receive clean clicks
      const target = e.target as HTMLElement | null;
      if (target && target.closest('button')) return;

      if (window.__LIROY_GAME__?.phase === 'playing') {
        e.preventDefault();
      }
      if (activeTouchId !== null || e.changedTouches.length === 0) return;
      const touch = e.changedTouches[0];
      activeTouchId = touch.identifier;
      startX = touch.clientX;
      startY = touch.clientY;
      startTime = performance.now();
      gestureHandled = false;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (window.__LIROY_GAME__?.phase === 'playing') {
        e.preventDefault();
      }
      if (activeTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const touch = e.changedTouches[i];
        if (touch.identifier === activeTouchId) {
          handleSwipeCheck(touch.clientX, touch.clientY, false);
          break;
        }
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (activeTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const touch = e.changedTouches[i];
        if (touch.identifier === activeTouchId) {
          const elapsed = performance.now() - startTime;
          if (!gestureHandled && elapsed < 380) {
            handleSwipeCheck(touch.clientX, touch.clientY, true);
          }
          activeTouchId = null;
          gestureHandled = false;
          break;
        }
      }
    };

    const onTouchCancel = () => {
      activeTouchId = null;
      gestureHandled = false;
    };

    // Prevent pinch zoom on older iOS Safari versions
    const onGestureStart = (e: Event) => e.preventDefault();

    canvas.addEventListener('touchstart', onTouchStart, { passive: false });
    canvas.addEventListener('touchmove', onTouchMove, { passive: false });
    canvas.addEventListener('touchend', onTouchEnd, { passive: false });
    canvas.addEventListener('touchcancel', onTouchCancel, { passive: false });
    document.addEventListener('gesturestart', onGestureStart);

    return () => {
      cancelled = true;
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('keydown', onKeyDown);
      canvas.removeEventListener('touchstart', onTouchStart);
      canvas.removeEventListener('touchmove', onTouchMove);
      canvas.removeEventListener('touchend', onTouchEnd);
      canvas.removeEventListener('touchcancel', onTouchCancel);
      document.removeEventListener('gesturestart', onGestureStart);
      engine.destroy();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleStart = () => {
    soundRef.current?.unlock();
    engineRef.current?.startGame();
  };

  const handleToggleMute = () => {
    soundRef.current?.unlock();
    engineRef.current?.toggleMute();
  };

  const handlePause = () => {
    engineRef.current?.togglePause();
  };

  const handleHome = () => {
    engineRef.current?.goToStart();
  };

  return (
    <main className="app-shell">
      <canvas ref={canvasRef} className="game-canvas" id="game-canvas" aria-label="לוח המשחק לירוי ראן" />

      {hud.phase === 'start' && (
        <StartScreen
          splashUrl={assets.splashUrl}
          itemDataUrls={assets.itemDataUrls}
          highScore={hud.highScore}
          muted={hud.muted}
          onStart={handleStart}
          onToggleMute={handleToggleMute}
        />
      )}

      {(hud.phase === 'playing' || hud.phase === 'paused') && (
        <HUD
          hud={hud}
          hummusIconUrl={assets.itemDataUrls.hummus}
          beansIconUrl={assets.itemDataUrls.beans}
          onPause={handlePause}
          onToggleMute={handleToggleMute}
        />
      )}

      {hud.phase === 'paused' && (
        <PauseOverlay
          onResume={handlePause}
          onRestart={handleStart}
          onHome={handleHome}
        />
      )}

      {hud.phase === 'gameover' && (
        <GameOverModal
          stats={hud.stats}
          itemDataUrls={assets.itemDataUrls}
          onReplay={handleStart}
          onHome={handleHome}
        />
      )}
    </main>
  );
}

export default App;

import { useEffect, useRef, useState } from 'react';
import { initAnalytics } from './firebase';
import { createPlaceholderAssets, GameAssets, loadGameAssets } from './game/assets';
import { SoundEngine } from './game/audio';
import { GameEngine } from './game/engine';
import { MusicTrackId, UpgradeId } from './game/shopCatalog';
import { HudSnapshot, InputAction, PlayerProfile, RunStats } from './game/types';
import { hasClaimableMission } from './services/missionsService';
import {
  claimDailyMission,
  grantDebugCoins,
  loadLocalProfile,
  purchaseShopItem,
  purchaseUpgrade,
  recordRunToProfile,
  signInWithGoogle,
  signOutUser,
  subscribeAuthState,
  toggleEquipItem,
} from './services/profileService';
import { FriendsModal } from './components/FriendsModal';
import { GameOverModal } from './components/GameOverModal';
import { HUD } from './components/HUD';
import { MissionsModal } from './components/MissionsModal';
import { PauseOverlay } from './components/PauseOverlay';
import { ProfileModal } from './components/ProfileModal';
import { ShopModal } from './components/ShopModal';
import { StartScreen } from './components/StartScreen';

type ActiveModal = 'none' | 'shop' | 'friends' | 'missions' | 'profile';

const INITIAL_HUD: HudSnapshot = {
  phase: 'start',
  score: 0,
  distance: 0,
  highScore: 0,
  coinsEarned: 0,
  totalCoins: 0,
  speedMetersPerSec: 18,
  difficultyPhase: 1,
  comboCount: 0,
  multiplier: 1,
  hasShield: false,
  invulnRemaining: 0,
  magnetLevel: 0,
  turboCharge: 0,
  turboActive: false,
  turboRemainingRatio: 0,
  feverProgress: 0,
  feverActive: false,
  feverRemainingRatio: 0,
  muted: false,
  musicMuted: false,
  activeTrack: 'track_hummus_groove',
  stats: {
    score: 0,
    distance: 0,
    highScore: 0,
    bestDistance: 0,
    isNewHighScore: false,
    coinsEarned: 0,
    totalCoins: 0,
    maxCombo: 0,
    obstaclesSmashed: 0,
    obstaclesJumped: 0,
    counts: { hummus: 0, banana: 0, eggplant: 0, beans: 0, fish: 0 },
  },
};

const SWIPE_THRESHOLD = 20;

export function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);

  const [assets, setAssets] = useState<GameAssets>(() => createPlaceholderAssets());
  const [profile, setProfile] = useState<PlayerProfile>(() => loadLocalProfile());
  const profileRef = useRef<PlayerProfile>(profile);
  profileRef.current = profile;

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [activeModal, setActiveModal] = useState<ActiveModal>('none');
  const activeModalRef = useRef<ActiveModal>('none');
  activeModalRef.current = activeModal;

  const [previewingTrackId, setPreviewingTrackId] = useState<MusicTrackId | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Initialize Analytics safely (no-op on localhost/SSR) and subscribe to Auth state
  useEffect(() => {
    void initAnalytics();
    const unsubscribe = subscribeAuthState((nextProfile) => {
      setProfile(nextProfile);
      engineRef.current?.syncProfile({
        highScore: nextProfile.highScore,
        bestDistance: nextProfile.bestDistance,
        coinsBalance: nextProfile.coinsBalance,
        equipped: nextProfile.equipped,
        upgrades: nextProfile.upgrades,
      });
      if (!nextProfile.isGuest && nextProfile.needsUsernameSetup) {
        setActiveModal('profile');
      }
    });
    return unsubscribe;
  }, []);

  // Keep engine synced whenever profile changes (shop purchase/equip, username, coins)
  useEffect(() => {
    engineRef.current?.syncProfile({
      highScore: profile.highScore,
      bestDistance: profile.bestDistance,
      coinsBalance: profile.coinsBalance,
      equipped: profile.equipped,
      upgrades: profile.upgrades,
    });
  }, [profile]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const sound = new SoundEngine();
    soundRef.current = sound;
    void sound.loadCustomAudioManifest();

    const engine = new GameEngine(canvas, assets, sound, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onRunComplete: (stats: RunStats) => {
        const updated = recordRunToProfile(profileRef.current, stats);
        setProfile(updated);
      },
      onDebugAddCoins: (amount: number) => {
        const updated = grantDebugCoins(profileRef.current, amount);
        setProfile(updated);
      },
    });
    engine.syncProfile({
      highScore: profileRef.current.highScore,
      bestDistance: profileRef.current.bestDistance,
      coinsBalance: profileRef.current.coinsBalance,
      equipped: profileRef.current.equipped,
      upgrades: profileRef.current.upgrades,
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

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');
      if (inInput) return;

      const key = e.key.toLowerCase();
      if (
        activeModalRef.current !== 'none' &&
        e.key === 'Escape'
      ) {
        setActiveModal('none');
        return;
      }
      if (activeModalRef.current !== 'none') return;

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

    // Responsive Touch Swipe Controls (iOS Safari + Android Chrome)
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
      const threshold = isEnd ? 16 : SWIPE_THRESHOLD;

      if (absX < threshold && absY < threshold) return;

      gestureHandled = true;
      if (absX > absY) {
        engine.handleAction(dx < 0 ? 'left' : 'right');
      } else {
        engine.handleAction(dy < 0 ? 'jump' : 'slide');
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (activeModalRef.current !== 'none') return;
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
    soundRef.current?.stopPreview();
    setPreviewingTrackId(null);
    setActiveModal('none');
    soundRef.current?.unlock();
    engineRef.current?.startGame();
  };

  const handleToggleMute = () => {
    soundRef.current?.unlock();
    engineRef.current?.toggleMute();
  };

  const handleToggleMusicMute = () => {
    soundRef.current?.unlock();
    engineRef.current?.toggleMusicMute();
  };

  const handlePause = () => {
    engineRef.current?.togglePause();
  };

  const handleHome = () => {
    soundRef.current?.stopPreview();
    setPreviewingTrackId(null);
    setActiveModal('none');
    engineRef.current?.goToStart();
  };

  const handleGoogleSignIn = async () => {
    soundRef.current?.unlock();
    setAuthNotice(null);
    const res = await signInWithGoogle();
    if (res.ok) {
      if (res.profile) {
        setProfile(res.profile);
        setAuthNotice('התחברת בהצלחה! הנתונים מסונכרנים בענן ☁️');
      }
    } else {
      setAuthNotice(res.message);
      setActiveModal('profile');
    }
  };

  const handleSignOut = async () => {
    const next = await signOutUser(profileRef.current);
    setProfile(next);
    setAuthNotice('התנתקת מחשבון Google — המשחק ממשיך במצב אורח.');
  };

  const handleBuyItem = (itemId: string): { ok: true } | { ok: false; error: string } => {
    const res = purchaseShopItem(profileRef.current, itemId);
    if (res.ok) {
      soundRef.current?.unlock();
      soundRef.current?.playBuy();
      setProfile(res.profile);
      return { ok: true };
    }
    return res;
  };

  const handleBuyUpgrade = (upgradeId: UpgradeId): { ok: true } | { ok: false; error: string } => {
    const res = purchaseUpgrade(profileRef.current, upgradeId);
    if (res.ok) {
      soundRef.current?.unlock();
      soundRef.current?.playBuy();
      setProfile(res.profile);
      return { ok: true };
    }
    return res;
  };

  const handleToggleEquip = (itemId: string) => {
    soundRef.current?.unlock();
    soundRef.current?.playEquip();
    const updated = toggleEquipItem(profileRef.current, itemId);
    setProfile(updated);
  };

  const handlePreviewTrack = (trackId: MusicTrackId) => {
    soundRef.current?.unlock();
    soundRef.current?.previewTrack(trackId);
    setPreviewingTrackId(trackId);
  };

  const handleStopPreview = () => {
    soundRef.current?.stopPreview();
    setPreviewingTrackId(null);
  };

  const handleClaimMission = (missionId: string): number => {
    const res = claimDailyMission(profileRef.current, missionId);
    if (res.reward > 0) {
      soundRef.current?.unlock();
      soundRef.current?.playBuy();
      setProfile(res.profile);
    }
    return res.reward;
  };

  const claimableMissions = hasClaimableMission(profile.dailyMissions);

  return (
    <main className="app-shell">
      <canvas
        ref={canvasRef}
        className="game-canvas"
        id="game-canvas"
        aria-label="לוח המשחק לירוי ראן"
      />

      {hud.phase === 'start' && activeModal === 'none' && (
        <StartScreen
          splashUrl={assets.splashUrl}
          coinDataUrl={assets.coinDataUrl}
          itemDataUrls={assets.itemDataUrls}
          profile={profile}
          muted={hud.muted}
          musicMuted={hud.musicMuted}
          hasClaimableMissions={claimableMissions}
          onStart={handleStart}
          onOpenShop={() => setActiveModal('shop')}
          onOpenFriends={() => setActiveModal('friends')}
          onOpenMissions={() => setActiveModal('missions')}
          onOpenProfile={() => {
            setAuthNotice(null);
            setActiveModal('profile');
          }}
          onGoogleSignIn={handleGoogleSignIn}
          onToggleMute={handleToggleMute}
          onToggleMusicMute={handleToggleMusicMute}
        />
      )}

      {(hud.phase === 'playing' || hud.phase === 'paused') && (
        <HUD
          hud={hud}
          hummusIconUrl={assets.itemDataUrls.hummus}
          beansIconUrl={assets.itemDataUrls.beans}
          coinDataUrl={assets.coinDataUrl}
          onPause={handlePause}
          onToggleMute={handleToggleMute}
          onToggleMusicMute={handleToggleMusicMute}
        />
      )}

      {hud.phase === 'paused' && activeModal === 'none' && (
        <PauseOverlay onResume={handlePause} onRestart={handleStart} onHome={handleHome} />
      )}

      {hud.phase === 'gameover' && activeModal === 'none' && (
        <GameOverModal
          stats={hud.stats}
          itemDataUrls={assets.itemDataUrls}
          isGuest={profile.isGuest}
          onReplay={handleStart}
          onOpenShop={() => setActiveModal('shop')}
          onOpenFriends={() => setActiveModal('friends')}
          onGoogleSignIn={handleGoogleSignIn}
          onHome={handleHome}
        />
      )}

      {activeModal === 'shop' && (
        <ShopModal
          assets={assets}
          profile={profile}
          previewingTrackId={previewingTrackId}
          onBuy={handleBuyItem}
          onBuyUpgrade={handleBuyUpgrade}
          onToggleEquip={handleToggleEquip}
          onPreviewTrack={handlePreviewTrack}
          onStopPreview={handleStopPreview}
          onClose={() => {
            handleStopPreview();
            setActiveModal('none');
          }}
        />
      )}

      {activeModal === 'missions' && (
        <MissionsModal
          profile={profile}
          coinDataUrl={assets.coinDataUrl}
          onClaimMission={handleClaimMission}
          onClose={() => setActiveModal('none')}
        />
      )}

      {activeModal === 'friends' && (
        <FriendsModal
          profile={profile}
          onProfileChange={setProfile}
          onGoogleSignIn={handleGoogleSignIn}
          onClose={() => setActiveModal('none')}
        />
      )}

      {activeModal === 'profile' && (
        <ProfileModal
          profile={profile}
          authNotice={authNotice}
          onProfileChange={setProfile}
          onGoogleSignIn={handleGoogleSignIn}
          onSignOut={handleSignOut}
          onClose={() => setActiveModal('none')}
        />
      )}
    </main>
  );
}

export default App;

import { useEffect, useRef, useState } from 'react';
import { initAnalytics } from './firebase';
import { createPlaceholderAssets, GameAssets, loadGameAssets } from './game/assets';
import { SoundEngine } from './game/audio';
import { GameEngine } from './game/engine';
import {
  COIN_REVIVE_COST,
  DEFAULT_SKIN_ID,
  DEFAULT_TRACK_ID,
  FISH_REVIVE_COST,
  FISH_TITLE_LEGEND_LABEL,
  isSkinId,
  MusicTrackId,
  UpgradeId,
} from './game/shopCatalog';
import { DEFAULT_WORLD_ID, WorldId } from './game/worlds';
import {
  CameraZoomMode,
  ConsumableId,
  DuelTarget,
  FishExclusiveId,
  HoverboardId,
  HudSnapshot,
  InputAction,
  PlayerProfile,
  RunStats,
} from './game/types';
import { clearDuelQueryFromUrl, parseIncomingDuelFromUrl } from './utils/duelLink';
import {
  ACHIEVEMENTS,
  getClaimedTier,
  hasClaimableAchievement,
  TIER_REWARDS,
} from './services/achievementsService';
import { canClaimDailyReward } from './services/dailyRewardService';
import {
  ensureCurrentWeeklyMissions,
  ensureTodayMissions,
  getClosestMissionHint,
  hasClaimableMission,
} from './services/missionsService';
import {
  loadCameraZoom,
  saveCameraZoom,
  toggleOrientationMode,
} from './services/orientationService';
import {
  buyConsumableWithFish,
  buyFishExclusive,
  buyHoverboardCharge,
  buyHoverboardSkin,
  buyReviveTokenWithFish,
  claimAchievement,
  claimDailyMission,
  claimDailyStreakReward,
  claimWeeklyMission,
  collectWordHuntLetter,
  consumeArmedConsumablesForRun,
  consumeHoverboardCharge,
  consumePendingFreeShield,
  equipHoverboardSkin,
  equipProfileTitle,
  equipWorld,
  grantDebugCoins,
  loadLocalProfile,
  openMysteryChest,
  openPierLootChest,
  pickShuffledLoadout,
  purchaseShopItem,
  purchaseUpgrade,
  purchaseWorld,
  recordRunToProfile,
  signInWithGoogle,
  signOutUser,
  spendReviveCoins,
  spendReviveFish,
  subscribeAuthState,
  syncProfileToFirestore,
  toggleArmedConsumable,
  toggleEquipItem,
  toggleGhostRival,
  toggleLyricsTicker,
  toggleMusicShuffle,
  toggleShuffleLoadout,
  useReviveToken,
} from './services/profileService';
import { AnimatedPresence, useModalMotionClass } from './components/AnimatedModal';
import { DailyChallengeModal } from './components/DailyChallengeModal';
import { DailyRewardModal } from './components/DailyRewardModal';
import { FriendsModal } from './components/FriendsModal';
import { GameOverModal } from './components/GameOverModal';
import { HUD } from './components/HUD';
import { MissionsModal } from './components/MissionsModal';
import { MysteryChestModal } from './components/MysteryChestModal';
import { PauseOverlay } from './components/PauseOverlay';
import { ProfileModal } from './components/ProfileModal';
import { ReviveModal } from './components/ReviveModal';
import { ShopModal } from './components/ShopModal';
import { StartScreen } from './components/StartScreen';

type ActiveModal =
  | 'none'
  | 'shop'
  | 'friends'
  | 'missions'
  | 'daily'
  | 'daily_challenge'
  | 'chest'
  | 'profile';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const PWA_DISMISS_KEY = 'liroy_pwa_hint_dismissed_v1';

const INITIAL_HUD: HudSnapshot = {
  phase: 'start',
  mode: 'normal',
  score: 0,
  distance: 0,
  highScore: 0,
  coinsEarned: 0,
  totalCoins: 0,
  fishEarned: 0,
  fishDeltaPopup: 0,
  speedMetersPerSec: 17,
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
  goldenRushActive: false,
  goldenRushRemainingRatio: 0,
  hoverRemainingRatio: 0,
  giantBananaRemainingRatio: 0,
  magnetRemainingRatio: 0,
  openingX2RemainingRatio: 0,
  headstartActive: false,
  headstartRemainingRatio: 0,
  seagullActive: false,
  seagullWarningLane: null,
  tutorialPrompt: null,
  rivalName: null,
  rivalRemainingMeters: null,
  duelTargetScore: null,
  beatPulse: 0,
  reviveTimeLeft: 0,
  muted: false,
  musicMuted: false,
  activeTrack: DEFAULT_TRACK_ID,
  currentLyric: null,
  boostExpiring: false,
  boostCooldownActive: false,
  eventBanner: null,
  scoreDeltaPopup: 0,
  coinDeltaPopup: 0,
  floatingTextCount: 0,
  stormWaveActive: false,
  stormWaveWarningLane: null,
  hoverboardActive: false,
  hoverboardRemainingRatio: 0,
  hoverboardCount: 2,
  hoverboardCooldownRatio: 0,
  skyPierActive: false,
  skyPierRemainingRatio: 0,
  wordHuntPopup: null,
  stats: {
    score: 0,
    distance: 0,
    highScore: 0,
    bestDistance: 0,
    isNewHighScore: false,
    coinsEarned: 0,
    totalCoins: 0,
    fishEarned: 0,
    maxCombo: 0,
    obstaclesSmashed: 0,
    obstaclesJumped: 0,
    nearMisses: 0,
    feverCount: 0,
    seagullsSurvived: 0,
    counts: { hummus: 0, banana: 0, eggplant: 0, beans: 0, fish: 0 },
  },
};

export function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);
  const countdownTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [assets, setAssets] = useState<GameAssets>(() => createPlaceholderAssets());
  const [profile, setProfile] = useState<PlayerProfile>(() => loadLocalProfile());
  const profileRef = useRef<PlayerProfile>(profile);
  profileRef.current = profile;

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [activeModal, setActiveModal] = useState<ActiveModal>('none');
  const activeModalRef = useRef<ActiveModal>('none');
  activeModalRef.current = activeModal;
  const [incomingDuel, setIncomingDuel] = useState<DuelTarget | null>(() => parseIncomingDuelFromUrl());

  const [previewingTrackId, setPreviewingTrackId] = useState<MusicTrackId | null>(null);
  const previewingTrackIdRef = useRef<MusicTrackId | null>(null);
  previewingTrackIdRef.current = previewingTrackId;
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
  const [previewLyric, setPreviewLyric] = useState<string | null>(null);
  const [qaAudioDiag, setQaAudioDiag] = useState<import('./game/audio').AudioDiagnostics | null>(null);
  const isQaAudioEnabled =
    typeof window !== 'undefined' &&
    (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost') &&
    new URLSearchParams(window.location.search).get('qaAudio') === '1';

  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [resumeCountdown, setResumeCountdown] = useState<number | null>(null);
  const [cameraZoom, setCameraZoom] = useState<CameraZoomMode>(() => loadCameraZoom());
  const cameraZoomRef = useRef<CameraZoomMode>(cameraZoom);
  cameraZoomRef.current = cameraZoom;

  const [viewport, setViewport] = useState(() => {
    const w = typeof window !== 'undefined' ? window.innerWidth : 390;
    const h = typeof window !== 'undefined' ? window.innerHeight : 844;
    const isLandscape = w > h * 1.05;
    return {
      width: w,
      height: h,
      isLandscape,
      isCompactPhone: !isLandscape && (w <= 385 || h <= 700),
    };
  });
  const [orientationHint, setOrientationHint] = useState<string | null>(null);
  const orientationTimerRef = useRef<number | null>(null);

  const [achievementToast, setAchievementToast] = useState<{
    icon: string;
    title: string;
    reward: number;
  } | null>(null);
  const [deferredInstall, setDeferredInstall] = useState<BeforeInstallPromptEvent | null>(null);
  const [installHintDismissed, setInstallHintDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(PWA_DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });

  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as { standalone?: boolean }).standalone));
  const isIosBrowser =
    typeof navigator !== 'undefined' && /iPhone|iPad|iPod/i.test(navigator.userAgent);
  const isMobileBrowser =
    typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  const showInstallHint =
    !isStandalone && !installHintDismissed && (Boolean(deferredInstall) || isMobileBrowser);
  const installHintText = deferredInstall
    ? 'לחצו להוספה למסך הבית'
    : isIosBrowser
      ? 'לחצו שיתוף ⬆️ ← הוסף למסך הבית'
      : 'בתפריט הדפדפן ← הוסף למסך הבית';

  const showAchievementToast = (prev: PlayerProfile, next: PlayerProfile) => {
    const prevSet = new Set(prev.unlockedAchievements ?? []);
    const newly = ACHIEVEMENTS.filter(
      (a) => (next.unlockedAchievements ?? []).includes(a.id) && !prevSet.has(a.id)
    );
    if (newly.length === 0) return;
    const first = newly[0];
    setAchievementToast({
      icon: '🏆',
      title: `${first.title} (${TIER_REWARDS[1].label})`,
      reward: TIER_REWARDS[1].coins,
    });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setAchievementToast(null);
      toastTimerRef.current = null;
    }, 3600);
  };

  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  // Continuous synchronous WebAudio unlock on every user gesture (recovers iOS Safari suspended & interrupted states)
  useEffect(() => {
    const unlockOnGesture = () => {
      soundRef.current?.unlock();
    };
    window.addEventListener('pointerdown', unlockOnGesture, { passive: true });
    window.addEventListener('touchstart', unlockOnGesture, { passive: true });
    window.addEventListener('click', unlockOnGesture, { passive: true });
    window.addEventListener('keydown', unlockOnGesture, { passive: true });

    const onOnline = () => {
      setIsOffline(false);
      void syncProfileToFirestore(profileRef.current);
    };
    const onOffline = () => {
      setIsOffline(true);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredInstall(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);

    return () => {
      window.removeEventListener('pointerdown', unlockOnGesture);
      window.removeEventListener('touchstart', unlockOnGesture);
      window.removeEventListener('click', unlockOnGesture);
      window.removeEventListener('keydown', unlockOnGesture);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      if (countdownTimerRef.current !== null) window.clearInterval(countdownTimerRef.current);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const syncEngineFromProfile = (p: PlayerProfile) => {
    engineRef.current?.setEquippedWorld(p.equippedWorld ?? DEFAULT_WORLD_ID);
    engineRef.current?.syncProfile({
      highScore: p.highScore,
      bestDistance: p.bestDistance,
      coinsBalance: p.coinsBalance,
      equipped: { ...p.equipped, music: p.selectedTrack },
      upgrades: p.upgrades,
      ownedTracks: p.ownedTracks,
      musicShuffle: p.shuffleTracks,
      recordGateDistance: p.bestDistance,
      recordGateLabel: '🏆 שער השיא שלך!',
      hoverboards: p.hoverboards ?? 2,
      equippedHoverboard: p.equippedHoverboard,
      wordHuntState: p.wordHuntState,
    });
  };

  // Poll honest preview playing state & live synced lyric line while previewing inside Shop
  useEffect(() => {
    if (activeModal !== 'shop' || !previewingTrackId) {
      setIsPreviewPlaying(false);
      setPreviewLyric(null);
      return;
    }
    const syncPreview = () => {
      const snd = soundRef.current;
      const actuallyPlaying = Boolean(snd?.isPreviewActuallyPlaying(previewingTrackId));
      setIsPreviewPlaying(actuallyPlaying);
      setPreviewLyric(actuallyPlaying ? (snd?.getCurrentLyricLine(previewingTrackId) ?? null) : null);
    };
    syncPreview();
    const id = window.setInterval(syncPreview, 180);
    return () => window.clearInterval(id);
  }, [activeModal, previewingTrackId]);

  // Localhost-only QA AnalyserNode telemetry poll when ?qaAudio=1
  useEffect(() => {
    if (!isQaAudioEnabled) return;
    const poll = () => {
      const diag = soundRef.current?.getAudioDiagnostics() ?? null;
      setQaAudioDiag(diag);
    };
    poll();
    const id = window.setInterval(poll, 80);
    return () => window.clearInterval(id);
  }, [isQaAudioEnabled]);

  // Initialize Analytics safely (no-op on localhost/SSR) and subscribe to Auth state
  useEffect(() => {
    void initAnalytics();
    const unsubscribe = subscribeAuthState((nextProfile) => {
      setProfile(nextProfile);
      syncEngineFromProfile(nextProfile);
      if (!nextProfile.isGuest && nextProfile.needsUsernameSetup) {
        setActiveModal('profile');
      }
    });
    return unsubscribe;
  }, []);

  // Keep engine synced whenever profile changes (shop purchase/equip, username, coins)
  useEffect(() => {
    syncEngineFromProfile(profile);
    engineRef.current?.setShowGhost(profile.showGhost !== false);
  }, [profile]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const sound = new SoundEngine();
    soundRef.current = sound;
    void sound.loadCustomAudioManifest();
    const unsubAudio = sound.subscribeState(() => {
      if (activeModalRef.current === 'shop' && previewingTrackIdRef.current) {
        setIsPreviewPlaying(sound.isPreviewActuallyPlaying(previewingTrackIdRef.current));
      }
    });

    const engine = new GameEngine(canvas, assets, sound, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onRunComplete: (stats: RunStats) => {
        const prev = profileRef.current;
        const updated = recordRunToProfile(prev, stats);
        setProfile(updated);
        showAchievementToast(prev, updated);
      },
      onDebugAddCoins: (amount: number) => {
        const updated = grantDebugCoins(profileRef.current, amount);
        setProfile(updated);
      },
      onHoverboardConsumed: () => {
        const updated = consumeHoverboardCharge(profileRef.current);
        setProfile(updated);
      },
      onWordHuntLetterCollected: (slotIdx: number) => {
        const res = collectWordHuntLetter(profileRef.current, slotIdx);
        setProfile(res.profile);
        return res;
      },
    });
    engineRef.current = engine;
    engine.setCameraZoom(cameraZoomRef.current);
    syncEngineFromProfile(profileRef.current);
    engine.startLoop();

    let cancelled = false;
    void loadGameAssets().then((loadedAssets) => {
      if (cancelled) return;
      engine.setAssets(loadedAssets);
      setAssets(loadedAssets);
    });

    let resizeTimerA: number | null = null;
    let resizeTimerB: number | null = null;
    const syncViewportAndCanvas = () => {
      const w = window.visualViewport?.width ?? window.innerWidth;
      const h = window.visualViewport?.height ?? window.innerHeight;
      const isLandscape = w > h * 1.05;
      setViewport((prev) => {
        if (prev.isLandscape !== isLandscape) {
          setOrientationHint(null);
        }
        return {
          width: w,
          height: h,
          isLandscape,
          isCompactPhone: !isLandscape && (w <= 385 || h <= 700),
        };
      });
      engine.handleResize();
    };

    const onResize = () => {
      syncViewportAndCanvas();
      if (resizeTimerA !== null) window.clearTimeout(resizeTimerA);
      if (resizeTimerB !== null) window.clearTimeout(resizeTimerB);
      resizeTimerA = window.setTimeout(syncViewportAndCanvas, 120);
      resizeTimerB = window.setTimeout(syncViewportAndCanvas, 300);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    window.visualViewport?.addEventListener('resize', onResize);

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

      if (e.key === ' ' || key === 'e' || e.key === 'Shift') {
        if (window.__LIROY_GAME__?.phase === 'playing') {
          engine.activateHoverboard();
        }
        return;
      }

      let action: InputAction | null = null;
      if (e.key === 'ArrowLeft' || key === 'a') action = 'left';
      else if (e.key === 'ArrowRight' || key === 'd') action = 'right';
      else if (e.key === 'ArrowUp' || key === 'w') action = 'jump';
      else if (e.key === 'ArrowDown' || key === 's') action = 'slide';

      if (action) {
        engine.handleAction(action);
      }
    };
    window.addEventListener('keydown', onKeyDown, { passive: false });

    // Responsive Touch Swipe Controls (iOS Safari + Android Chrome, Portrait + Landscape calibrated)
    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let gestureHandled = false;
    let activeTouchId: number | null = null;
    let lastTapTime = 0;
    let lastTapX = 0;
    let lastTapY = 0;

    const handleSwipeCheck = (curX: number, curY: number, isEnd: boolean) => {
      if (gestureHandled) return;
      const dx = curX - startX;
      const dy = curY - startY;
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);
      const minDim = Math.min(window.innerWidth, window.innerHeight);
      const dynamicThresh = Math.max(15, Math.min(24, Math.round(minDim * 0.045)));
      const threshold = isEnd ? Math.min(16, dynamicThresh) : dynamicThresh;

      if (absX < threshold && absY < threshold) return;

      gestureHandled = true;
      lastTapTime = 0;
      if (absX > absY) {
        engine.handleAction(dx < 0 ? 'left' : 'right');
      } else {
        engine.handleAction(dy < 0 ? 'jump' : 'slide');
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (activeModalRef.current !== 'none') return;
      if (e.target !== canvas) return;
      if (window.__LIROY_GAME__?.phase !== 'playing') return;
      const target = e.target as HTMLElement | null;
      if (target && target.closest('button, a, input, [role="button"]')) return;

      e.preventDefault();
      if (activeTouchId !== null || e.changedTouches.length === 0) return;
      const touch = e.changedTouches[0];
      activeTouchId = touch.identifier;
      startX = touch.clientX;
      startY = touch.clientY;
      startTime = performance.now();
      gestureHandled = false;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (window.__LIROY_GAME__?.phase !== 'playing') return;
      if (e.target !== canvas) return;
      e.preventDefault();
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
          const now = performance.now();
          const elapsed = now - startTime;
          if (!gestureHandled && elapsed < 380) {
            handleSwipeCheck(touch.clientX, touch.clientY, true);
          }
          if (!gestureHandled && elapsed < 220) {
            const moved = Math.hypot(touch.clientX - startX, touch.clientY - startY);
            if (moved < 14) {
              if (
                lastTapTime > 0 &&
                now - lastTapTime <= 320 &&
                Math.hypot(touch.clientX - lastTapX, touch.clientY - lastTapY) < 42
              ) {
                engine.activateHoverboard();
                lastTapTime = 0;
              } else {
                lastTapTime = now;
                lastTapX = touch.clientX;
                lastTapY = touch.clientY;
              }
            } else {
              lastTapTime = 0;
            }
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
      if (resizeTimerA !== null) window.clearTimeout(resizeTimerA);
      if (resizeTimerB !== null) window.clearTimeout(resizeTimerB);
      if (orientationTimerRef.current !== null) window.clearTimeout(orientationTimerRef.current);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      window.visualViewport?.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('keydown', onKeyDown);
      canvas.removeEventListener('touchstart', onTouchStart);
      canvas.removeEventListener('touchmove', onTouchMove);
      canvas.removeEventListener('touchend', onTouchEnd);
      canvas.removeEventListener('touchcancel', onTouchCancel);
      document.removeEventListener('gesturestart', onGestureStart);
      unsubAudio();
      engine.destroy();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const clearResumeCountdown = () => {
    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    setResumeCountdown(null);
  };

  const handleStart = () => {
    clearResumeCountdown();
    soundRef.current?.stopPreview();
    setPreviewingTrackId(null);
    setActiveModal('none');
    soundRef.current?.unlock();
    let curr = profileRef.current;
    if (curr.shuffleLoadout) {
      curr = pickShuffledLoadout(curr);
    }
    const hadFreeShield = Boolean(curr.pendingFreeShield);
    if (hadFreeShield) {
      curr = consumePendingFreeShield(curr);
    }
    const consumed = consumeArmedConsumablesForRun(curr, 'normal');
    setProfile(consumed.profile);
    syncEngineFromProfile(consumed.profile);
    engineRef.current?.startGame(hadFreeShield, false, {
      mode: 'normal',
      armedConsumables: consumed.active,
    });
  };

  const handleStartDailyChallenge = () => {
    clearResumeCountdown();
    soundRef.current?.stopPreview();
    setPreviewingTrackId(null);
    setActiveModal('none');
    soundRef.current?.unlock();
    engineRef.current?.startGame(false, false, { mode: 'daily_challenge' });
  };

  const handleStartDuel = (target: DuelTarget) => {
    clearResumeCountdown();
    soundRef.current?.stopPreview();
    setPreviewingTrackId(null);
    setActiveModal('none');
    soundRef.current?.unlock();
    const consumed = consumeArmedConsumablesForRun(profileRef.current, 'duel');
    setProfile(consumed.profile);
    engineRef.current?.startGame(false, false, {
      mode: 'duel',
      duelTarget: target,
      armedConsumables: consumed.active,
    });
  };

  const handleReplayTutorial = () => {
    clearResumeCountdown();
    soundRef.current?.stopPreview();
    setPreviewingTrackId(null);
    setActiveModal('none');
    soundRef.current?.unlock();
    engineRef.current?.startGame(false, true);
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
    if (hud.phase === 'paused') {
      handleResumeWithCountdown();
    } else {
      clearResumeCountdown();
      engineRef.current?.togglePause();
    }
  };

  const handleResumeWithCountdown = () => {
    if (countdownTimerRef.current !== null) return;
    soundRef.current?.unlock();
    let count = 3;
    setResumeCountdown(count);
    countdownTimerRef.current = window.setInterval(() => {
      count -= 1;
      if (count <= 0) {
        clearResumeCountdown();
        engineRef.current?.togglePause();
      } else {
        setResumeCountdown(count);
      }
    }, 650);
  };

  const handleHome = () => {
    clearResumeCountdown();
    soundRef.current?.stopPreview();
    setPreviewingTrackId(null);
    setActiveModal('none');
    engineRef.current?.goToStart();
  };

  const handleReviveWithToken = () => {
    const tokens = profileRef.current.reviveTokens ?? 0;
    if (tokens <= 0) return;
    soundRef.current?.unlock();
    setProfile(useReviveToken(profileRef.current));
    engineRef.current?.revivePlayer();
    handleResumeWithCountdown();
  };

  const handleReviveWithFish = () => {
    const res = spendReviveFish(profileRef.current, FISH_REVIVE_COST);
    if (!res.ok) return;
    soundRef.current?.unlock();
    setProfile(res.profile);
    engineRef.current?.revivePlayer();
    handleResumeWithCountdown();
  };

  const handleReviveWithCoins = () => {
    if (hud.totalCoins < COIN_REVIVE_COST) return;
    soundRef.current?.unlock();
    const updated = spendReviveCoins(profileRef.current, COIN_REVIVE_COST);
    setProfile(updated);
    engineRef.current?.revivePlayer();
    handleResumeWithCountdown();
  };

  const handleToggleArmConsumable = (id: ConsumableId) => {
    soundRef.current?.unlock();
    soundRef.current?.playEquip();
    setProfile(toggleArmedConsumable(profileRef.current, id));
  };

  const handleBuyConsumable = (id: ConsumableId) => {
    soundRef.current?.unlock();
    const res = buyConsumableWithFish(profileRef.current, id);
    if (res.ok) {
      soundRef.current?.playBuy();
      setProfile(res.profile);
    }
    return res;
  };

  const handleBuyReviveToken = () => {
    soundRef.current?.unlock();
    const res = buyReviveTokenWithFish(profileRef.current);
    if (res.ok) {
      soundRef.current?.playBuy();
      setProfile(res.profile);
    }
    return res;
  };

  const handleBuyFishExclusive = (id: FishExclusiveId) => {
    soundRef.current?.unlock();
    const res = buyFishExclusive(profileRef.current, id);
    if (res.ok) {
      soundRef.current?.playBuy();
      setProfile(res.profile);
    }
    return res;
  };

  const handleOpenPierChest = () => {
    soundRef.current?.unlock();
    const res = openPierLootChest(profileRef.current);
    if (res.ok) {
      soundRef.current?.playBuy();
      setProfile(res.profile);
    }
    return res;
  };

  const handleEquipLegendTitle = () => {
    soundRef.current?.unlock();
    soundRef.current?.playEquip();
    setProfile(equipProfileTitle(profileRef.current, FISH_TITLE_LEGEND_LABEL));
  };

  const handleBuyHoverboardCharge = (currency: 'coins' | 'fish') => {
    soundRef.current?.unlock();
    const res = buyHoverboardCharge(profileRef.current, currency);
    if (res.ok) {
      soundRef.current?.playBuy();
      setProfile(res.profile);
    }
    return res;
  };

  const handleBuyHoverboardSkin = (id: HoverboardId) => {
    soundRef.current?.unlock();
    const res = buyHoverboardSkin(profileRef.current, id);
    if (res.ok) {
      soundRef.current?.playBuy();
      setProfile(res.profile);
    }
    return res;
  };

  const handleEquipHoverboardSkin = (id: HoverboardId) => {
    soundRef.current?.unlock();
    soundRef.current?.playEquip();
    setProfile(equipHoverboardSkin(profileRef.current, id));
  };

  const handleToggleShuffleLoadout = () => {
    soundRef.current?.unlock();
    soundRef.current?.playEquip();
    setProfile(toggleShuffleLoadout(profileRef.current));
  };

  const handleOpenChest = () => {
    const res = openMysteryChest(profileRef.current);
    if (!res) return null;
    soundRef.current?.unlock();
    soundRef.current?.playBuy();
    setProfile(res.profile);
    return res.reward;
  };

  const handleReviveDecline = () => {
    engineRef.current?.declineRevive();
  };

  const handleToggleShuffle = () => {
    soundRef.current?.unlock();
    const updated = toggleMusicShuffle(profileRef.current);
    setProfile(updated);
  };

  const handleToggleLyricsTicker = () => {
    soundRef.current?.unlock();
    const updated = toggleLyricsTicker(profileRef.current);
    setProfile(updated);
  };

  const handleSelectTrackMidRun = (trackId: MusicTrackId) => {
    soundRef.current?.unlock();
    soundRef.current?.playEquip();
    const updated = toggleEquipItem(profileRef.current, trackId);
    setProfile(updated);
  };

  const handleBuyWorld = (worldId: WorldId) => {
    soundRef.current?.unlock();
    const res = purchaseWorld(profileRef.current, worldId);
    if (res.ok) {
      soundRef.current?.playBuy();
      setProfile(res.profile);
    }
    return res;
  };

  const handleEquipWorld = (worldId: WorldId) => {
    soundRef.current?.unlock();
    soundRef.current?.playEquip();
    const updated = equipWorld(profileRef.current, worldId);
    setProfile(updated);
  };

  const handleClaimDailyReward = () => {
    soundRef.current?.unlock();
    const res = claimDailyStreakReward(profileRef.current);
    if (res.claimed) {
      soundRef.current?.playBuy();
      setProfile(res.profile);
    }
    setActiveModal('none');
  };

  const handleTriggerInstall = async () => {
    if (deferredInstall) {
      await deferredInstall.prompt();
      const choice = await deferredInstall.userChoice.catch(() => ({ outcome: 'dismissed' as const }));
      if (choice.outcome === 'accepted') {
        setDeferredInstall(null);
      }
      return;
    }
    setAuthNotice(
      isIosBrowser
        ? 'להתקנה באייפון: לחצו על כפתור השיתוף ⬆️ בספארי ובחרו "הוסף למסך הבית".'
        : 'להתקנה באנדרואיד: פתחו את תפריט הדפדפן (⋮) ובחרו "הוסף למסך הבית".'
    );
  };

  const handleDismissInstallHint = () => {
    setInstallHintDismissed(true);
    try {
      localStorage.setItem(PWA_DISMISS_KEY, '1');
    } catch {
      // ignore
    }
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
    const prev = profileRef.current;
    const res = purchaseShopItem(prev, itemId);
    if (res.ok) {
      soundRef.current?.unlock();
      soundRef.current?.playBuy();
      setProfile(res.profile);
      showAchievementToast(prev, res.profile);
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
    // 100% synchronous unlock & preview start inside tap handler for iOS Safari
    soundRef.current?.unlock();
    soundRef.current?.previewTrack(trackId);
    setPreviewingTrackId(trackId);
    setIsPreviewPlaying(Boolean(soundRef.current?.isPreviewActuallyPlaying(trackId)));
  };

  const handleStopPreview = () => {
    soundRef.current?.stopPreview();
    setPreviewingTrackId(null);
    setIsPreviewPlaying(false);
    setPreviewLyric(null);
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

  const handleClaimWeeklyMission = (missionId: string) => {
    const res = claimWeeklyMission(profileRef.current, missionId);
    if (res.reward > 0 || res.xpReward > 0) {
      soundRef.current?.unlock();
      soundRef.current?.playBuy();
      setProfile(res.profile);
    }
  };

  const handleClaimAchievement = (achievementId: string) => {
    const res = claimAchievement(profileRef.current, achievementId);
    if (res.coins > 0 || res.xp > 0) {
      soundRef.current?.unlock();
      soundRef.current?.playBuy();
      setProfile(res.profile);
    }
  };

  const handleToggleGhost = () => {
    const next = toggleGhostRival(profileRef.current);
    setProfile(next);
  };

  const handleToggleCameraZoom = () => {
    const next: CameraZoomMode = cameraZoom === 'compact' ? 'normal' : 'compact';
    setCameraZoom(next);
    saveCameraZoom(next);
    engineRef.current?.setCameraZoom(next);
  };

  useEffect(() => {
    setOrientationHint(null);
  }, [viewport.isLandscape]);

  const handleToggleOrientation = async () => {
    const res = await toggleOrientationMode(viewport.isLandscape);
    if (!res.ok && res.fallbackHint) {
      setOrientationHint(res.fallbackHint);
      if (orientationTimerRef.current !== null) {
        window.clearTimeout(orientationTimerRef.current);
      }
      orientationTimerRef.current = window.setTimeout(() => {
        setOrientationHint(null);
        orientationTimerRef.current = null;
      }, 6000);
    }
  };

  const claimableDailyCount = ensureTodayMissions(profile.dailyMissions).missions.filter(
    (m) => m.progress >= m.target && !m.claimed
  ).length;
  const claimableWeeklyCount = ensureCurrentWeeklyMissions(profile.weeklyMissions).missions.filter(
    (m) => m.progress >= m.target && !m.claimed
  ).length;
  const claimableAchievementsCount = ACHIEVEMENTS.filter((a) => {
    const claimed = getClaimedTier(profile, a.id);
    return claimed < 3 && a.getProgress(profile) >= a.tiers[claimed];
  }).length;
  const claimableMissionsCount =
    claimableDailyCount + claimableWeeklyCount + claimableAchievementsCount;

  const claimableMissions =
    claimableMissionsCount > 0 ||
    hasClaimableMission(profile.dailyMissions, profile.weeklyMissions) ||
    hasClaimableAchievement(profile);
  const claimableDaily = canClaimDailyReward(profile);

  const activeSkinKey =
    profile.equipped.skin && isSkinId(profile.equipped.skin)
      ? profile.equipped.skin
      : DEFAULT_SKIN_ID;
  const equippedSkinDataUrl =
    assets.skins[activeSkinKey]?.dataUrl ?? assets.skins[DEFAULT_SKIN_ID]?.dataUrl ?? null;

  return (
    <main
      className="app-shell"
      data-orientation={viewport.isLandscape ? 'landscape' : 'portrait'}
      data-compact-phone={viewport.isCompactPhone ? 'true' : 'false'}
    >
      <canvas
        ref={canvasRef}
        className="game-canvas"
        id="game-canvas"
        aria-label="לוח המשחק לירוי ראן"
      />

      {orientationHint && (
        <div
          className="orientation-toast"
          id="orientation-toast"
          role="status"
          dir="rtl"
        >
          <span>{orientationHint}</span>
          <div className="orientation-toast-actions">
            <button
              type="button"
              id="orientation-toast-zoom-btn"
              className="orientation-toast-zoom-btn"
              onClick={() => {
                handleToggleCameraZoom();
              }}
            >
              {cameraZoom === 'compact' ? 'מעבר לתצוגה רגילה' : 'מעבר לתצוגה רחבה'}
            </button>
            <button
              type="button"
              className="orientation-toast-close-btn"
              onClick={() => setOrientationHint(null)}
            >
              הבנתי
            </button>
          </div>
        </div>
      )}

      {achievementToast && (
        <div className="achievement-toast" id="achievement-toast" role="status">
          <span className="achievement-toast-icon">{achievementToast.icon}</span>
          <div className="achievement-toast-text">
            <strong>הישג נפתח: {achievementToast.title}!</strong>
            <span>בונוס +{achievementToast.reward} מטבעות</span>
          </div>
        </div>
      )}

      <AnimatedPresence isOpen={hud.phase === 'start' && activeModal === 'none'} exitMs={240}>
        <StartScreen
          coinDataUrl={assets.coinDataUrl}
          profile={profile}
          muted={hud.muted}
          musicMuted={hud.musicMuted}
          isLandscape={viewport.isLandscape}
          isOffline={isOffline}
          hasClaimableMissions={claimableMissions}
          claimableMissionsCount={claimableMissionsCount}
          canClaimDaily={claimableDaily}
          pendingChests={profile.pendingChests ?? 0}
          showInstallHint={showInstallHint}
          installHintText={installHintText}
          onTriggerInstall={() => void handleTriggerInstall()}
          onDismissInstallHint={handleDismissInstallHint}
          onStart={handleStart}
          onStartDailyChallenge={() => setActiveModal('daily_challenge')}
          onReplayTutorial={handleReplayTutorial}
          onToggleOrientation={() => void handleToggleOrientation()}
          onOpenShop={() => setActiveModal('shop')}
          onOpenFriends={() => setActiveModal('friends')}
          onOpenMissions={() => setActiveModal('missions')}
          onOpenDailyReward={() => setActiveModal('daily')}
          onOpenChest={() => setActiveModal('chest')}
          onOpenProfile={() => {
            setAuthNotice(null);
            setActiveModal('profile');
          }}
          onGoogleSignIn={handleGoogleSignIn}
          onToggleMute={handleToggleMute}
          onToggleMusicMute={handleToggleMusicMute}
          onToggleArmConsumable={handleToggleArmConsumable}
        />
      </AnimatedPresence>

      {(hud.phase === 'playing' || hud.phase === 'paused') && (
        <HUD
          hud={hud}
          coinDataUrl={assets.coinDataUrl}
          isLandscape={viewport.isLandscape}
          onPause={handlePause}
          onToggleMute={handleToggleMute}
          onToggleMusicMute={handleToggleMusicMute}
        />
      )}

      <AnimatedPresence isOpen={hud.phase === 'paused' && resumeCountdown === null && activeModal === 'none'}>
        <PauseOverlay
          muted={hud.muted}
          musicMuted={hud.musicMuted}
          activeTrack={hud.activeTrack}
          ownedTracks={profile.ownedTracks}
          musicShuffle={profile.shuffleTracks}
          cameraZoom={cameraZoom}
          isLandscape={viewport.isLandscape}
          showGhost={profile.showGhost !== false}
          closestMissionHint={getClosestMissionHint(profile)}
          onSelectTrack={handleSelectTrackMidRun}
          onToggleShuffle={handleToggleShuffle}
          onToggleCameraZoom={handleToggleCameraZoom}
          onToggleOrientation={() => void handleToggleOrientation()}
          onToggleGhost={handleToggleGhost}
          onResume={handleResumeWithCountdown}
          onRestart={handleStart}
          onToggleMute={handleToggleMute}
          onToggleMusicMute={handleToggleMusicMute}
          onHome={handleHome}
        />
      </AnimatedPresence>

      <AnimatedPresence isOpen={hud.phase === 'revive' && activeModal === 'none'}>
        <ReviveModal
          timeLeft={hud.reviveTimeLeft}
          totalCoins={hud.totalCoins}
          fishBalance={(profile.fishBalance ?? 0) + hud.fishEarned}
          reviveTokens={profile.reviveTokens ?? 0}
          coinCost={COIN_REVIVE_COST}
          fishCost={FISH_REVIVE_COST}
          coinDataUrl={assets.coinDataUrl}
          onReviveWithToken={handleReviveWithToken}
          onReviveWithFish={handleReviveWithFish}
          onReviveWithCoins={handleReviveWithCoins}
          onDecline={handleReviveDecline}
        />
      </AnimatedPresence>

      {resumeCountdown !== null && (
        <div className="countdown-overlay" id="resume-countdown" role="status" aria-live="assertive">
          <div className="countdown-number" key={resumeCountdown}>
            {resumeCountdown}
          </div>
          <div className="countdown-label">מתכוננים לרוץ...</div>
        </div>
      )}

      <AnimatedPresence isOpen={hud.phase === 'gameover' && activeModal === 'none'}>
        <GameOverModal
          stats={hud.stats}
          profile={profile}
          assets={assets}
          itemDataUrls={assets.itemDataUrls}
          onReplay={handleStart}
          onOpenShop={() => setActiveModal('shop')}
          onOpenFriends={() => setActiveModal('friends')}
          onOpenChest={() => setActiveModal('chest')}
          onGoogleSignIn={handleGoogleSignIn}
          onHome={handleHome}
        />
      </AnimatedPresence>

      <AnimatedPresence isOpen={activeModal === 'shop'}>
        <ShopModal
          assets={assets}
          profile={profile}
          previewingTrackId={isPreviewPlaying ? previewingTrackId : null}
          audioNeedsTap={Boolean(previewingTrackId && !isPreviewPlaying)}
          previewLyric={isPreviewPlaying ? previewLyric : null}
          hasVocalTrack={(trackId) => soundRef.current?.hasVocalTrack(trackId) ?? false}
          onBuy={handleBuyItem}
          onBuyUpgrade={handleBuyUpgrade}
          onBuyWorld={handleBuyWorld}
          onEquipWorld={handleEquipWorld}
          onToggleEquip={handleToggleEquip}
          onToggleShuffle={handleToggleShuffle}
          onToggleLyricsTicker={handleToggleLyricsTicker}
          onPreviewTrack={handlePreviewTrack}
          onStopPreview={handleStopPreview}
          onBuyConsumable={handleBuyConsumable}
          onToggleArmConsumable={handleToggleArmConsumable}
          onBuyReviveToken={handleBuyReviveToken}
          onBuyFishExclusive={handleBuyFishExclusive}
          onOpenPierChest={handleOpenPierChest}
          onEquipLegendTitle={handleEquipLegendTitle}
          onBuyHoverboardCharge={handleBuyHoverboardCharge}
          onBuyHoverboardSkin={handleBuyHoverboardSkin}
          onEquipHoverboardSkin={handleEquipHoverboardSkin}
          onToggleShuffleLoadout={handleToggleShuffleLoadout}
          onClose={() => {
            handleStopPreview();
            setActiveModal('none');
          }}
        />
      </AnimatedPresence>

      <AnimatedPresence isOpen={activeModal === 'daily'}>
        <DailyRewardModal
          profile={profile}
          coinDataUrl={assets.coinDataUrl}
          onClaim={handleClaimDailyReward}
          onClose={() => setActiveModal('none')}
        />
      </AnimatedPresence>

      <AnimatedPresence isOpen={activeModal === 'daily_challenge'}>
        <DailyChallengeModal
          profile={profile}
          coinDataUrl={assets.coinDataUrl}
          onStartRun={handleStartDailyChallenge}
          onClose={() => setActiveModal('none')}
        />
      </AnimatedPresence>

      <AnimatedPresence isOpen={activeModal === 'chest'}>
        <MysteryChestModal
          pendingChests={profile.pendingChests ?? 0}
          coinDataUrl={assets.coinDataUrl}
          onOpenChest={handleOpenChest}
          onClose={() => setActiveModal('none')}
        />
      </AnimatedPresence>

      <AnimatedPresence isOpen={activeModal === 'missions'}>
        <MissionsModal
          profile={profile}
          onClaimMission={handleClaimMission}
          onClaimWeeklyMission={handleClaimWeeklyMission}
          onClaimAchievement={handleClaimAchievement}
          onClose={() => setActiveModal('none')}
        />
      </AnimatedPresence>

      <AnimatedPresence isOpen={activeModal === 'friends'}>
        <FriendsModal
          profile={profile}
          onProfileUpdated={setProfile}
          onStartDuel={handleStartDuel}
          onStartDailyChallenge={handleStartDailyChallenge}
          onClose={() => setActiveModal('none')}
        />
      </AnimatedPresence>

      <AnimatedPresence isOpen={activeModal === 'profile'}>
        <ProfileModal
          profile={profile}
          equippedSkinDataUrl={equippedSkinDataUrl}
          authNotice={authNotice}
          onProfileUpdated={setProfile}
          onSignInGoogle={handleGoogleSignIn}
          onSignOut={handleSignOut}
          onClose={() => setActiveModal('none')}
        />
      </AnimatedPresence>

      <AnimatedPresence isOpen={Boolean(incomingDuel && activeModal === 'none' && hud.phase === 'start')}>
        <IncomingDuelOverlay
          incomingDuel={incomingDuel}
          onDismiss={() => {
            clearDuelQueryFromUrl();
            setIncomingDuel(null);
          }}
          onAccept={() => {
            if (!incomingDuel) return;
            const target = incomingDuel;
            clearDuelQueryFromUrl();
            setIncomingDuel(null);
            handleStartDuel(target);
          }}
        />
      </AnimatedPresence>

      {isQaAudioEnabled && qaAudioDiag && (
        <div
          id="qa-audio-telemetry"
          dir="ltr"
          style={{
            position: 'fixed',
            bottom: 2,
            left: 2,
            zIndex: 9999,
            pointerEvents: 'none',
            fontSize: '9px',
            lineHeight: 1.2,
            opacity: 0.85,
            background: 'rgba(0,0,0,0.68)',
            color: '#67e8f9',
            padding: '2px 5px',
            borderRadius: '4px',
            fontFamily: 'monospace',
          }}
          data-state={qaAudioDiag.state}
          data-time={String(qaAudioDiag.currentTime)}
          data-rms={String(qaAudioDiag.rms)}
          data-peak={String(qaAudioDiag.peak)}
          data-peak-hold={String(qaAudioDiag.peakHold)}
          data-freq={String(qaAudioDiag.freqEnergy)}
          data-track={qaAudioDiag.activeTrack}
          data-preview={qaAudioDiag.previewingTrack ?? ''}
          data-playing={String(qaAudioDiag.isPlaybackActive)}
          data-muted={String(qaAudioDiag.sfxMuted)}
          data-music-muted={String(qaAudioDiag.musicMuted)}
          data-failed-custom={String(qaAudioDiag.customAudioFailed)}
          data-floating-count={String(hud.floatingTextCount ?? 0)}
          data-speed={String(hud.speedMetersPerSec)}
        >
          {qaAudioDiag.state} t={qaAudioDiag.currentTime} rms={qaAudioDiag.rms} pk={qaAudioDiag.peak} ph={qaAudioDiag.peakHold} fr={qaAudioDiag.freqEnergy} ft={hud.floatingTextCount ?? 0} spd={hud.speedMetersPerSec}
        </div>
      )}
    </main>
  );
}

export default App;

function IncomingDuelOverlay({
  incomingDuel,
  onDismiss,
  onAccept,
}: {
  incomingDuel: DuelTarget | null;
  onDismiss: () => void;
  onAccept: () => void;
}) {
  const motionClass = useModalMotionClass();
  if (!incomingDuel) return null;
  return (
    <div
      className={`modal-backdrop ${motionClass}`}
      id="incoming-duel-modal"
      role="dialog"
      aria-modal="true"
      aria-label="אתגר חדש"
      onClick={onDismiss}
    >
      <div className="modal-card modal-card-compact" dir="rtl" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-wrap">
            <h2 className="modal-title">אתגר ישיר מחבר</h2>
            <p className="modal-subtitle">
              <span dir="ltr">@{incomingDuel.username}</span> מאתגר אותך! 🎯
            </p>
          </div>
          <button
            type="button"
            className="close-btn"
            aria-label="סגור"
            onClick={onDismiss}
          >
            ✕
          </button>
        </div>

        <div className="modal-body" style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: '10px 12px', borderRadius: 12, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
              <span style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.68)' }}>ניקוד יעד</span>
              <strong className="num tabular-nums" style={{ fontSize: '1.08rem', color: '#FFB800' }}>{incomingDuel.targetScore.toLocaleString('he-IL')}</strong>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: '10px 12px', borderRadius: 12, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
              <span style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.68)' }}>מרחק יעד</span>
              <strong className="num tabular-nums" style={{ fontSize: '1.08rem', color: '#00D4FF' }}>{incomingDuel.targetDistance.toLocaleString('he-IL')} מ׳</strong>
            </div>
          </div>
          <button
            type="button"
            className="btn-primary btn-gold"
            id="accept-duel-btn"
            onClick={onAccept}
          >
            קבל אתגר וצא לרוץ!
          </button>
          <button
            type="button"
            className="btn-secondary"
            id="dismiss-duel-btn"
            onClick={onDismiss}
          >
            אולי אחר כך
          </button>
        </div>
      </div>
    </div>
  );
}


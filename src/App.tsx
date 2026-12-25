import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { audioManager } from '@/src/core/audio-manager';
import { GameManager } from '@/src/core/game-manager';
import {
  equipCosmetic,
  grantSessionRewards,
  purchaseCosmetic,
} from '@/src/core/rewards-manager';
import { saveManager } from '@/src/core/save-manager';
import { ATTRACTIONS } from '@/src/game-config';
import type {
  RunnerAction,
  RunnerEndSummary,
  RunnerHudSnapshot,
} from '@/src/games/santa-run/types';
import type {
  DeliveryEndSummary,
  DeliveryHudSnapshot,
} from '@/src/games/gift-delivery/types';
import type {
  ShowdownEndSummary,
  ShowdownHudSnapshot,
} from '@/src/games/snowball-showdown/types';
import {
  AchievementsModal,
  type AchievementsModalTab,
} from '@/src/ui/AchievementsModal';
import { AchievementToast } from '@/src/ui/AchievementToast';
import { AttractionModal } from '@/src/ui/AttractionModal';
import { GiftDeliveryOverlay } from '@/src/ui/GiftDeliveryOverlay';
import { InstructionsModal } from '@/src/ui/InstructionsModal';
import { LoadingScreen } from '@/src/ui/LoadingScreen';
import { LobbyScreen } from '@/src/ui/LobbyScreen';
import { MenuScreen } from '@/src/ui/MenuScreen';
import { PuzzleQuestScreen } from '@/src/ui/PuzzleQuestScreen';
import { SantaRunOverlay } from '@/src/ui/SantaRunOverlay';
import { SettingsModal } from '@/src/ui/SettingsModal';
import { SnowballShowdownOverlay } from '@/src/ui/SnowballShowdownOverlay';
import type {
  AppScreen,
  GameId,
  LobbyViewMode,
  PlayerProgress,
  PlayerSettings,
} from '@/src/types/game';

type ActiveModal =
  | { type: 'none' }
  | { type: 'settings' }
  | { type: 'instructions' }
  | { type: 'achievements'; initialTab: AchievementsModalTab }
  | { type: 'attraction'; gameId: GameId };

function createInitialRunnerHud(bestScore: number): RunnerHudSnapshot {
  return {
    phase: 'ready',
    score: 0,
    distance: 0,
    presents: 0,
    bestScore,
    speedPercent: 0,
    activePowerUps: [],
    milestoneText: null,
  };
}

function createInitialShowdownHud(bestScore: number): ShowdownHudSnapshot {
  return {
    phase: 'ready',
    score: 0,
    eliminations: 0,
    wave: 1,
    survivalSeconds: 0,
    hp: 5,
    maxHp: 5,
    bestScore,
    dodgeReadyRatio: 1,
    shieldCharges: 0,
    activePowerUps: [],
    waveBanner: null,
  };
}

function createInitialDeliveryHud(bestScore: number): DeliveryHudSnapshot {
  return {
    phase: 'ready',
    score: 0,
    deliveries: 0,
    giftsDelivered: 0,
    streak: 0,
    timeRemaining: 75,
    bestScore,
    carrying: [],
    activePowerUps: [],
    feedbackText: null,
    feedbackTone: 'info',
  };
}

export default function App() {
  const phaserHostRef = useRef<HTMLDivElement | null>(null);
  const managerRef = useRef<GameManager | null>(null);

  const [screen, setScreen] = useState<AppScreen>('loading');
  const [loadProgress, setLoadProgress] = useState(0.05);
  const [loadLabel, setLoadLabel] = useState('Starting Christmas Wonderland…');
  const [lobbyView, setLobbyView] = useState<LobbyViewMode>('attractions');
  const [modal, setModal] = useState<ActiveModal>({ type: 'none' });

  const [settings, setSettings] = useState<PlayerSettings>(() => saveManager.getSettings());
  const [progress, setProgress] = useState<PlayerProgress>(() => saveManager.getProgress());

  const [runnerHud, setRunnerHud] = useState<RunnerHudSnapshot>(() =>
    createInitialRunnerHud(saveManager.getProgress().games['santa-run'].bestScore),
  );
  const [runnerSummary, setRunnerSummary] = useState<RunnerEndSummary | null>(null);
  const [snowHud, setSnowHud] = useState<ShowdownHudSnapshot>(() =>
    createInitialShowdownHud(saveManager.getProgress().games['snowball-showdown'].bestScore),
  );
  const [snowSummary, setSnowSummary] = useState<ShowdownEndSummary | null>(null);
  const [deliveryHud, setDeliveryHud] = useState<DeliveryHudSnapshot>(() =>
    createInitialDeliveryHud(saveManager.getProgress().games['gift-delivery'].bestScore),
  );
  const [deliverySummary, setDeliverySummary] = useState<DeliveryEndSummary | null>(null);
  const [toastQueue, setToastQueue] = useState<string[]>([]);

  const enqueueAchievements = useCallback((ids: string[]) => {
    if (ids.length === 0) return;
    audioManager.playAchievementUnlock();
    setToastQueue((prev) => {
      const next = [...prev];
      for (const id of ids) {
        if (!next.includes(id)) next.push(id);
      }
      return next;
    });
  }, []);

  // Sync audio manager with initial saved settings
  useEffect(() => {
    audioManager.applySettings(settings);
    const updatedProgress = saveManager.recordSessionStart();
    setProgress(updatedProgress);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Mount single Phaser 3 instance once
  useEffect(() => {
    const container = phaserHostRef.current;
    if (!container) return;

    const manager = new GameManager();
    managerRef.current = manager;

    manager.mount(container, {
      onLoadProgress: ({ progress: p, label }) => {
        setLoadProgress(p);
        setLoadLabel(label);
      },
      onLoadComplete: () => {
        setLoadProgress(1);
        setScreen('menu');
      },
      onSelectAttraction: (gameId) => {
        audioManager.playPortalSelect();
        audioManager.triggerHaptic(saveManager.getSettings().vibrationEnabled, 14);
        setModal({ type: 'attraction', gameId });
      },
      santaRun: {
        onHudUpdate: (snapshot) => {
          setRunnerHud(snapshot);
        },
        onPauseToggle: () => {
          // Handled through HUD phase state emitted from scene
        },
        onGameOver: (summary) => {
          const rewardResult = grantSessionRewards({
            sessionId: summary.sessionId,
            gameId: 'santa-run',
            presentsEarned: summary.totalPresentsEarned,
            score: summary.score,
            bestDistance: summary.distance,
          });
          setProgress(rewardResult.progress);
          enqueueAchievements(rewardResult.newlyUnlockedAchievements);
          setRunnerSummary({
            ...summary,
            bestScore: rewardResult.progress.games['santa-run'].bestScore,
            newlyUnlockedAchievements: rewardResult.newlyUnlockedAchievements,
          });
        },
      },
      snowballShowdown: {
        onHudUpdate: (snapshot) => {
          setSnowHud(snapshot);
        },
        onGameOver: (summary) => {
          const rewardResult = grantSessionRewards({
            sessionId: summary.sessionId,
            gameId: 'snowball-showdown',
            presentsEarned: summary.presentsEarned,
            score: summary.score,
            bestEliminations: summary.eliminations,
          });
          setProgress(rewardResult.progress);
          enqueueAchievements(rewardResult.newlyUnlockedAchievements);
          setSnowSummary({
            ...summary,
            bestScore: rewardResult.progress.games['snowball-showdown'].bestScore,
            newlyUnlockedAchievements: rewardResult.newlyUnlockedAchievements,
          });
        },
      },
      giftDelivery: {
        onHudUpdate: (snapshot) => {
          setDeliveryHud(snapshot);
        },
        onGameOver: (summary) => {
          const rewardResult = grantSessionRewards({
            sessionId: summary.sessionId,
            gameId: 'gift-delivery',
            presentsEarned: summary.presentsEarned,
            score: summary.score,
            bestDeliveries: summary.deliveries,
          });
          setProgress(rewardResult.progress);
          enqueueAchievements(rewardResult.newlyUnlockedAchievements);
          setDeliverySummary({
            ...summary,
            bestScore: rewardResult.progress.games['gift-delivery'].bestScore,
            newlyUnlockedAchievements: rewardResult.newlyUnlockedAchievements,
          });
        },
      },
    });

    // Safety fallback so a slow environment never locks the loading overlay
    const failSafeTimer = window.setTimeout(() => {
      setScreen((prev) => (prev === 'loading' ? 'menu' : prev));
    }, 6000);

    return () => {
      window.clearTimeout(failSafeTimer);
      manager.destroy();
      managerRef.current = null;
    };
  }, [enqueueAchievements]);

  // Keyboard Escape handler to close modals cleanly
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && modal.type !== 'none') {
        audioManager.playClick();
        setModal({ type: 'none' });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modal.type]);

  const handlePlay = useCallback(() => {
    audioManager.unlock();
    audioManager.playEnterVillage();
    audioManager.triggerHaptic(settings.vibrationEnabled, 16);
    setScreen('lobby');
    managerRef.current?.showLobby(lobbyView === 'map');
  }, [lobbyView, settings.vibrationEnabled]);

  const handleBackToMenu = useCallback(() => {
    audioManager.playClick();
    setModal({ type: 'none' });
    setRunnerSummary(null);
    setSnowSummary(null);
    setDeliverySummary(null);
    setScreen('menu');
    managerRef.current?.showMenu();
  }, []);

  const handleReturnToLobby = useCallback(() => {
    audioManager.playClick();
    setModal({ type: 'none' });
    setRunnerSummary(null);
    setSnowSummary(null);
    setDeliverySummary(null);
    setScreen('lobby');
    managerRef.current?.showLobby(lobbyView === 'map');
  }, [lobbyView]);

  const handleChangeViewMode = useCallback((mode: LobbyViewMode) => {
    audioManager.playClick();
    setLobbyView(mode);
    managerRef.current?.setLobbyPortalsVisible(mode === 'map');
  }, []);

  const handleSelectAttraction = useCallback(
    (gameId: GameId) => {
      audioManager.playPortalSelect();
      audioManager.triggerHaptic(settings.vibrationEnabled, 12);
      setModal({ type: 'attraction', gameId });
    },
    [settings.vibrationEnabled],
  );

  const handleLaunchGame = useCallback(
    (gameId: GameId) => {
      if (gameId === 'santa-run') {
        audioManager.unlock();
        audioManager.playEnterVillage();
        audioManager.triggerHaptic(settings.vibrationEnabled, 16);
        setModal({ type: 'none' });
        setRunnerSummary(null);
        setRunnerHud(createInitialRunnerHud(saveManager.getProgress().games['santa-run'].bestScore));
        setScreen('santa-run');
        managerRef.current?.startSantaRunScene();
        return;
      }
      if (gameId === 'puzzle-quest') {
        audioManager.unlock();
        audioManager.playEnterVillage();
        audioManager.triggerHaptic(settings.vibrationEnabled, 16);
        setModal({ type: 'none' });
        setScreen('puzzle-quest');
        managerRef.current?.showAmbientVillage();
        return;
      }
      if (gameId === 'snowball-showdown') {
        audioManager.unlock();
        audioManager.playEnterVillage();
        audioManager.triggerHaptic(settings.vibrationEnabled, 16);
        setModal({ type: 'none' });
        setSnowSummary(null);
        setSnowHud(
          createInitialShowdownHud(saveManager.getProgress().games['snowball-showdown'].bestScore),
        );
        setScreen('snowball-showdown');
        managerRef.current?.startSnowballScene();
        return;
      }
      if (gameId === 'gift-delivery') {
        audioManager.unlock();
        audioManager.playEnterVillage();
        audioManager.triggerHaptic(settings.vibrationEnabled, 16);
        setModal({ type: 'none' });
        setDeliverySummary(null);
        setDeliveryHud(
          createInitialDeliveryHud(saveManager.getProgress().games['gift-delivery'].bestScore),
        );
        setScreen('gift-delivery');
        managerRef.current?.startGiftDeliveryScene();
        return;
      }
      setModal({ type: 'attraction', gameId });
    },
    [settings.vibrationEnabled],
  );

  const handleUpdateSettings = useCallback((partial: Partial<PlayerSettings>) => {
    const next = saveManager.updateSettings(partial);
    setSettings(next);
    audioManager.applySettings(next);

    if (typeof partial.musicEnabled === 'boolean') {
      audioManager.playToggle(partial.musicEnabled);
    } else if (typeof partial.sfxEnabled === 'boolean') {
      audioManager.playToggle(partial.sfxEnabled);
    }

    if (partial.graphicsQuality) {
      managerRef.current?.updateGraphicsQuality(partial.graphicsQuality);
    }
  }, []);

  const handleToggleSound = useCallback(() => {
    audioManager.unlock();
    const currentlyOn = settings.musicEnabled || settings.sfxEnabled;
    const nextEnabled = !currentlyOn;
    const next = saveManager.updateSettings({
      musicEnabled: nextEnabled,
      sfxEnabled: nextEnabled,
    });
    setSettings(next);
    audioManager.applySettings(next);
    if (nextEnabled) {
      audioManager.playToggle(true);
    }
  }, [settings.musicEnabled, settings.sfxEnabled]);

  const handleResetProgress = useCallback(() => {
    const fresh = saveManager.resetProgress();
    try {
      window.localStorage.removeItem('christmas_wonderland_puzzle_max_level');
      window.localStorage.removeItem('christmas_wonderland_puzzle_level_stars');
    } catch {
      // Ignore storage errors
    }
    setProgress(fresh.progress);
    setRunnerHud(createInitialRunnerHud(0));
    setSnowHud(createInitialShowdownHud(0));
    setDeliveryHud(createInitialDeliveryHud(0));
    setToastQueue([]);
    audioManager.playClick();
  }, []);

  const handlePurchaseCosmetic = useCallback(
    (cosmeticId: string): boolean => {
      const res = purchaseCosmetic(cosmeticId);
      setProgress(res.progress);
      if (res.ok) {
        audioManager.playCosmeticEquip();
        audioManager.triggerHaptic(settings.vibrationEnabled, 18);
      }
      return res.ok;
    },
    [settings.vibrationEnabled],
  );

  const handleEquipCosmetic = useCallback(
    (cosmeticId: string): boolean => {
      const res = equipCosmetic(cosmeticId);
      setProgress(res.progress);
      if (res.ok) {
        audioManager.playCosmeticEquip();
        audioManager.triggerHaptic(settings.vibrationEnabled, 10);
      }
      return res.ok;
    },
    [settings.vibrationEnabled],
  );

  const handleDismissToast = useCallback(() => {
    setToastQueue((prev) => prev.slice(1));
  }, []);

  const handleRunnerAction = useCallback((action: RunnerAction) => {
    managerRef.current?.triggerSantaAction(action);
  }, []);

  const selectedAttraction = useMemo(() => {
    if (modal.type !== 'attraction') return null;
    return ATTRACTIONS.find((a) => a.id === modal.gameId) ?? null;
  }, [modal]);

  return (
    <div className="relative h-full min-h-screen w-full overflow-hidden bg-[#0A1726]">
      {/* Persistent full-viewport Phaser 3 canvas host */}
      <div
        ref={phaserHostRef}
        className="fixed inset-0 z-0 h-full w-full"
        aria-label="Christmas Wonderland interactive game viewport"
      />

      {screen === 'loading' ? <LoadingScreen progress={loadProgress} label={loadLabel} /> : null}

      {screen === 'menu' ? (
        <MenuScreen
          settings={settings}
          progress={progress}
          onPlay={handlePlay}
          onOpenSettings={() => {
            audioManager.playClick();
            setModal({ type: 'settings' });
          }}
          onOpenInstructions={() => {
            audioManager.playClick();
            setModal({ type: 'instructions' });
          }}
          onToggleSound={handleToggleSound}
        />
      ) : null}

      {screen === 'lobby' ? (
        <LobbyScreen
          settings={settings}
          progress={progress}
          viewMode={lobbyView}
          onChangeViewMode={handleChangeViewMode}
          onSelectAttraction={handleSelectAttraction}
          onPlayAttraction={handleLaunchGame}
          onBackToMenu={handleBackToMenu}
          onOpenSettings={() => {
            audioManager.playClick();
            setModal({ type: 'settings' });
          }}
          onOpenInstructions={() => {
            audioManager.playClick();
            setModal({ type: 'instructions' });
          }}
          onOpenAchievements={() => {
            audioManager.playClick();
            setModal({ type: 'achievements', initialTab: 'achievements' });
          }}
          onOpenWardrobe={() => {
            audioManager.playClick();
            setModal({ type: 'achievements', initialTab: 'wardrobe' });
          }}
          onToggleSound={handleToggleSound}
        />
      ) : null}

      {screen === 'santa-run' ? (
        <SantaRunOverlay
          hud={runnerHud}
          summary={runnerSummary}
          settings={settings}
          onStart={() => {
            setRunnerSummary(null);
            managerRef.current?.beginSantaRun();
          }}
          onRestart={() => {
            setRunnerSummary(null);
            managerRef.current?.restartSantaRun();
          }}
          onPauseToggle={(paused) => managerRef.current?.setSantaRunPaused(paused)}
          onExitToLobby={handleReturnToLobby}
          onAction={handleRunnerAction}
          onToggleSound={handleToggleSound}
        />
      ) : null}

      {screen === 'puzzle-quest' ? (
        <PuzzleQuestScreen
          settings={settings}
          progress={progress}
          onProgressUpdate={(next) => setProgress(next)}
          onAchievementsUnlocked={enqueueAchievements}
          onExitToLobby={handleReturnToLobby}
          onToggleSound={handleToggleSound}
        />
      ) : null}

      {screen === 'snowball-showdown' ? (
        <SnowballShowdownOverlay
          hud={snowHud}
          summary={snowSummary}
          settings={settings}
          onStart={() => {
            setSnowSummary(null);
            managerRef.current?.beginSnowballMatch();
          }}
          onRestart={() => {
            setSnowSummary(null);
            managerRef.current?.restartSnowballMatch();
          }}
          onPauseToggle={(paused) => managerRef.current?.setSnowballPaused(paused)}
          onExitToLobby={handleReturnToLobby}
          onJoystickMove={(dx, dy) => managerRef.current?.setSnowballJoystick(dx, dy)}
          onMobileFireChange={(firing) => managerRef.current?.setSnowballMobileFiring(firing)}
          onDodge={() => managerRef.current?.triggerSnowballDodge()}
          onToggleSound={handleToggleSound}
        />
      ) : null}

      {screen === 'gift-delivery' ? (
        <GiftDeliveryOverlay
          hud={deliveryHud}
          summary={deliverySummary}
          settings={settings}
          onStart={() => {
            setDeliverySummary(null);
            managerRef.current?.beginGiftDeliveryShift();
          }}
          onRestart={() => {
            setDeliverySummary(null);
            managerRef.current?.restartGiftDeliveryShift();
          }}
          onPauseToggle={(paused) => managerRef.current?.setGiftDeliveryPaused(paused)}
          onExitToLobby={handleReturnToLobby}
          onJoystickMove={(dx, dy) => managerRef.current?.setGiftDeliveryJoystick(dx, dy)}
          onInteract={() => managerRef.current?.triggerGiftDeliveryInteract()}
          onToggleSound={handleToggleSound}
        />
      ) : null}

      {modal.type === 'settings' ? (
        <SettingsModal
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onResetProgress={handleResetProgress}
          onClose={() => {
            audioManager.playClick();
            setModal({ type: 'none' });
          }}
        />
      ) : null}

      {modal.type === 'instructions' ? (
        <InstructionsModal
          onClose={() => {
            audioManager.playClick();
            setModal({ type: 'none' });
          }}
        />
      ) : null}

      {modal.type === 'achievements' ? (
        <AchievementsModal
          progress={progress}
          initialTab={modal.initialTab}
          onPurchaseCosmetic={handlePurchaseCosmetic}
          onEquipCosmetic={handleEquipCosmetic}
          onClose={() => {
            audioManager.playClick();
            setModal({ type: 'none' });
          }}
        />
      ) : null}

      {selectedAttraction ? (
        <AttractionModal
          attraction={selectedAttraction}
          onPlay={
            selectedAttraction.status === 'playable'
              ? () => handleLaunchGame(selectedAttraction.id)
              : undefined
          }
          onClose={() => {
            audioManager.playClick();
            setModal({ type: 'none' });
          }}
        />
      ) : null}

      {toastQueue.length > 0 ? (
        <AchievementToast
          key={toastQueue[0]}
          achievementId={toastQueue[0]}
          onDismiss={handleDismissToast}
        />
      ) : null}
    </div>
  );
}

import Phaser from 'phaser';
import { createPhaserConfig, SCENE_KEYS } from '@/src/game-config';
import { saveManager } from '@/src/core/save-manager';
import { SantaRunScene, type SantaRunCallbacks } from '@/src/games/santa-run/santa-run-scene';
import type { RunnerAction } from '@/src/games/santa-run/types';
import {
  SnowballShowdownScene,
  type SnowballShowdownCallbacks,
} from '@/src/games/snowball-showdown/snowball-showdown-scene';
import {
  GiftDeliveryScene,
  type GiftDeliveryCallbacks,
} from '@/src/games/gift-delivery/gift-delivery-scene';
import { BootScene } from '@/src/scenes/boot-scene';
import { LobbyScene } from '@/src/scenes/lobby-scene';
import { MenuScene } from '@/src/scenes/menu-scene';
import { PreloadScene } from '@/src/scenes/preload-scene';
import type { GameId, GraphicsQuality, LoadProgressPayload } from '@/src/types/game';

export interface GameManagerCallbacks {
  onLoadProgress: (payload: LoadProgressPayload) => void;
  onLoadComplete: () => void;
  onSelectAttraction: (id: GameId) => void;
  santaRun: SantaRunCallbacks;
  snowballShowdown: SnowballShowdownCallbacks;
  giftDelivery: GiftDeliveryCallbacks;
}

/**
 * Coordinates the single Phaser instance lifecycle and bridges events to the UI layer.
 */
export class GameManager {
  private game: Phaser.Game | null = null;
  private menuScene: MenuScene | null = null;
  private lobbyScene: LobbyScene | null = null;
  private santaRunScene: SantaRunScene | null = null;
  private snowballScene: SnowballShowdownScene | null = null;
  private giftDeliveryScene: GiftDeliveryScene | null = null;

  public mount(container: HTMLElement, callbacks: GameManagerCallbacks): void {
    if (this.game) {
      return;
    }

    const getQuality = () => saveManager.getSettings().graphicsQuality;

    const preloadScene = new PreloadScene(callbacks.onLoadProgress, callbacks.onLoadComplete);
    this.menuScene = new MenuScene(getQuality);
    this.lobbyScene = new LobbyScene(getQuality, callbacks.onSelectAttraction);
    this.santaRunScene = new SantaRunScene(callbacks.santaRun);
    this.snowballScene = new SnowballShowdownScene(callbacks.snowballShowdown);
    this.giftDeliveryScene = new GiftDeliveryScene(callbacks.giftDelivery);

    const config = createPhaserConfig(Phaser, container, []);
    this.game = new Phaser.Game(config);

    // Register destination scenes before starting BootScene so transitions never race
    this.game.scene.add(SCENE_KEYS.PRELOAD, preloadScene, false);
    this.game.scene.add(SCENE_KEYS.MENU, this.menuScene, false);
    this.game.scene.add(SCENE_KEYS.LOBBY, this.lobbyScene, false);
    this.game.scene.add(SCENE_KEYS.SANTA_RUN, this.santaRunScene, false);
    this.game.scene.add(SCENE_KEYS.SNOWBALL_SHOWDOWN, this.snowballScene, false);
    this.game.scene.add(SCENE_KEYS.GIFT_DELIVERY, this.giftDeliveryScene, false);
    this.game.scene.add(SCENE_KEYS.BOOT, new BootScene(), true);
  }

  private stopAllExcept(keepKey: string): void {
    if (!this.game) return;
    const keys = [
      SCENE_KEYS.MENU,
      SCENE_KEYS.LOBBY,
      SCENE_KEYS.SANTA_RUN,
      SCENE_KEYS.SNOWBALL_SHOWDOWN,
      SCENE_KEYS.GIFT_DELIVERY,
    ];
    for (const k of keys) {
      if (k !== keepKey && this.game.scene.isActive(k)) {
        this.game.scene.stop(k);
      }
    }
  }

  public showMenu(): void {
    if (!this.game) return;
    this.stopAllExcept(SCENE_KEYS.MENU);
    if (!this.game.scene.isActive(SCENE_KEYS.MENU)) {
      this.game.scene.start(SCENE_KEYS.MENU);
    }
  }

  public showLobby(showPortals: boolean): void {
    if (!this.game) return;
    this.stopAllExcept(SCENE_KEYS.LOBBY);
    if (!this.game.scene.isActive(SCENE_KEYS.LOBBY)) {
      this.game.scene.start(SCENE_KEYS.LOBBY, { showPortals });
    } else {
      this.lobbyScene?.setShowPortals(showPortals);
    }
  }

  public showAmbientVillage(): void {
    if (!this.game) return;
    this.stopAllExcept(SCENE_KEYS.MENU);
    if (!this.game.scene.isActive(SCENE_KEYS.MENU)) {
      this.game.scene.start(SCENE_KEYS.MENU);
    }
  }

  public startSantaRunScene(): void {
    if (!this.game) return;
    this.stopAllExcept(SCENE_KEYS.SANTA_RUN);
    if (!this.game.scene.isActive(SCENE_KEYS.SANTA_RUN)) {
      this.game.scene.start(SCENE_KEYS.SANTA_RUN);
    }
  }

  public beginSantaRun(): void {
    this.santaRunScene?.startRun();
  }

  public restartSantaRun(): void {
    this.santaRunScene?.restartRun();
  }

  public setSantaRunPaused(paused: boolean): void {
    this.santaRunScene?.setPaused(paused);
  }

  public triggerSantaAction(action: RunnerAction): void {
    this.santaRunScene?.handleAction(action);
  }

  public startSnowballScene(): void {
    if (!this.game) return;
    this.stopAllExcept(SCENE_KEYS.SNOWBALL_SHOWDOWN);
    if (!this.game.scene.isActive(SCENE_KEYS.SNOWBALL_SHOWDOWN)) {
      this.game.scene.start(SCENE_KEYS.SNOWBALL_SHOWDOWN);
    }
  }

  public beginSnowballMatch(): void {
    this.snowballScene?.startMatch();
  }

  public restartSnowballMatch(): void {
    this.snowballScene?.restartMatch();
  }

  public setSnowballPaused(paused: boolean): void {
    this.snowballScene?.setPaused(paused);
  }

  public setSnowballJoystick(dx: number, dy: number): void {
    this.snowballScene?.setJoystickVector(dx, dy);
  }

  public setSnowballMobileFiring(firing: boolean): void {
    this.snowballScene?.setMobileFiring(firing);
  }

  public triggerSnowballDodge(): void {
    this.snowballScene?.triggerDodge();
  }

  public startGiftDeliveryScene(): void {
    if (!this.game) return;
    this.stopAllExcept(SCENE_KEYS.GIFT_DELIVERY);
    if (!this.game.scene.isActive(SCENE_KEYS.GIFT_DELIVERY)) {
      this.game.scene.start(SCENE_KEYS.GIFT_DELIVERY);
    }
  }

  public beginGiftDeliveryShift(): void {
    this.giftDeliveryScene?.startShift();
  }

  public restartGiftDeliveryShift(): void {
    this.giftDeliveryScene?.restartShift();
  }

  public setGiftDeliveryPaused(paused: boolean): void {
    this.giftDeliveryScene?.setPaused(paused);
  }

  public setGiftDeliveryJoystick(dx: number, dy: number): void {
    this.giftDeliveryScene?.setJoystickVector(dx, dy);
  }

  public triggerGiftDeliveryInteract(): void {
    this.giftDeliveryScene?.triggerInteract();
  }

  public setLobbyPortalsVisible(showPortals: boolean): void {
    if (this.game?.scene.isActive(SCENE_KEYS.LOBBY)) {
      this.lobbyScene?.setShowPortals(showPortals);
    }
  }

  public updateGraphicsQuality(quality: GraphicsQuality): void {
    if (this.game?.scene.isActive(SCENE_KEYS.MENU)) {
      this.menuScene?.setQuality(quality);
    }
    if (this.game?.scene.isActive(SCENE_KEYS.LOBBY)) {
      this.lobbyScene?.setQuality(quality);
    }
    if (this.game?.scene.isActive(SCENE_KEYS.SANTA_RUN)) {
      this.santaRunScene?.setQuality(quality);
    }
    if (this.game?.scene.isActive(SCENE_KEYS.SNOWBALL_SHOWDOWN)) {
      this.snowballScene?.setQuality(quality);
    }
    if (this.game?.scene.isActive(SCENE_KEYS.GIFT_DELIVERY)) {
      this.giftDeliveryScene?.setQuality(quality);
    }
  }

  public destroy(): void {
    if (this.game) {
      this.game.destroy(true);
      this.game = null;
      this.menuScene = null;
      this.lobbyScene = null;
      this.santaRunScene = null;
      this.snowballScene = null;
      this.giftDeliveryScene = null;
    }
  }
}

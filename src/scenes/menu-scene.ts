import Phaser from 'phaser';
import { SCENE_KEYS } from '@/src/game-config';
import { VillageBackdrop } from '@/src/scenes/village-backdrop';
import type { GraphicsQuality } from '@/src/types/game';

export class MenuScene extends Phaser.Scene {
  private backdrop: VillageBackdrop | null = null;
  private getQuality: () => GraphicsQuality;

  constructor(getQuality: () => GraphicsQuality) {
    super({ key: SCENE_KEYS.MENU });
    this.getQuality = getQuality;
  }

  create(): void {
    this.backdrop = new VillageBackdrop(this, this.getQuality());
    this.cameras.main.fadeIn(350, 10, 23, 38);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.backdrop?.destroy();
      this.backdrop = null;
    });
  }

  public setQuality(quality: GraphicsQuality): void {
    this.backdrop?.applyQuality(quality);
  }

  update(_time: number, delta: number): void {
    this.backdrop?.update(delta);
  }
}

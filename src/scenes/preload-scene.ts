import Phaser from 'phaser';
import { SCENE_KEYS, TEXTURE_KEYS, VILLAGE_HERO_IMAGE } from '@/src/game-config';
import type { LoadProgressPayload } from '@/src/types/game';

export class PreloadScene extends Phaser.Scene {
  private readonly onProgress: (payload: LoadProgressPayload) => void;
  private readonly onComplete: () => void;

  constructor(
    onProgress: (payload: LoadProgressPayload) => void,
    onComplete: () => void,
  ) {
    super({ key: SCENE_KEYS.PRELOAD });
    this.onProgress = onProgress;
    this.onComplete = onComplete;
  }

  preload(): void {
    this.onProgress({ progress: 0.08, label: 'Preparing the winter village…' });

    this.load.on('progress', (value: number) => {
      const pct = Math.min(0.88, Math.max(0.1, 0.1 + value * 0.78));
      this.onProgress({
        progress: pct,
        label: value < 0.6 ? 'Lighting the Christmas tree…' : 'Hanging village lanterns…',
      });
    });

    this.load.on('loaderror', (file: { key: string }) => {
      // Gracefully continue if an image fails to load so the loading screen never stalls
      console.warn(`Optional asset failed to load in Phaser: ${file.key}`);
    });

    this.load.image(TEXTURE_KEYS.VILLAGE_BG, VILLAGE_HERO_IMAGE);
  }

  create(): void {
    this.onProgress({ progress: 0.92, label: 'Generating snowfall particles…' });
    this.createProceduralTextures();

    this.onProgress({ progress: 1, label: 'Welcome to Christmas Wonderland' });
    this.time.delayedCall(260, () => {
      this.onComplete();
      this.scene.start(SCENE_KEYS.MENU);
    });
  }

  private createProceduralTextures(): void {
    // Soft circular snowflake texture
    if (!this.textures.exists(TEXTURE_KEYS.SNOWFLAKE)) {
      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(0xffffff, 0.25);
      g.fillCircle(10, 10, 9);
      g.fillStyle(0xffffff, 0.65);
      g.fillCircle(10, 10, 5.5);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(10, 10, 3);
      g.generateTexture(TEXTURE_KEYS.SNOWFLAKE, 20, 20);
      g.destroy();
    }

    // Soft radial glow orb for twinkling tree lights & lanterns
    if (!this.textures.exists(TEXTURE_KEYS.GLOW_ORB)) {
      const size = 64;
      const canvasTex = this.textures.createCanvas(TEXTURE_KEYS.GLOW_ORB, size, size);
      if (canvasTex) {
        const ctx = canvasTex.getContext();
        const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
        grad.addColorStop(0, 'rgba(255, 252, 232, 1)');
        grad.addColorStop(0.35, 'rgba(255, 230, 150, 0.65)');
        grad.addColorStop(1, 'rgba(255, 210, 100, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);
        canvasTex.refresh();
      }
    }

    // Four-point star sparkle
    if (!this.textures.exists(TEXTURE_KEYS.STAR_SPARKLE)) {
      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(0xfff6cc, 1);
      g.fillTriangle(12, 0, 9, 12, 15, 12);
      g.fillTriangle(12, 24, 9, 12, 15, 12);
      g.fillTriangle(0, 12, 12, 9, 12, 15);
      g.fillTriangle(24, 12, 12, 9, 12, 15);
      g.fillCircle(12, 12, 3.2);
      g.generateTexture(TEXTURE_KEYS.STAR_SPARKLE, 24, 24);
      g.destroy();
    }

    // Soft chimney smoke puff
    if (!this.textures.exists(TEXTURE_KEYS.SMOKE_PUFF)) {
      const size = 48;
      const canvasTex = this.textures.createCanvas(TEXTURE_KEYS.SMOKE_PUFF, size, size);
      if (canvasTex) {
        const ctx = canvasTex.getContext();
        const grad = ctx.createRadialGradient(24, 24, 2, 24, 24, 22);
        grad.addColorStop(0, 'rgba(226, 238, 250, 0.65)');
        grad.addColorStop(0.55, 'rgba(200, 220, 240, 0.25)');
        grad.addColorStop(1, 'rgba(200, 220, 240, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);
        canvasTex.refresh();
      }
    }
  }
}

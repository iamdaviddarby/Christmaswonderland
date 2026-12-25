import Phaser from 'phaser';
import { TEXTURE_KEYS } from '@/src/game-config';
import type { GraphicsQuality } from '@/src/types/game';

interface TwinkleDef {
  nx: number;
  ny: number;
  radius: number;
  color: number;
  speed: number;
  phase: number;
  tier: 'low' | 'medium' | 'high';
}

// Normalized coordinates aligned to the grand Christmas tree, lanterns, and cottages
const TWINKLES: TwinkleDef[] = [
  // Grand tree star & crown
  { nx: 0.545, ny: 0.135, radius: 52, color: 0xffe28a, speed: 1.6, phase: 0, tier: 'low' },
  { nx: 0.545, ny: 0.135, radius: 22, color: 0xfff8d6, speed: 2.8, phase: 1.1, tier: 'low' },
  // Tree lights
  { nx: 0.525, ny: 0.30, radius: 14, color: 0xffd166, speed: 2.3, phase: 0.4, tier: 'low' },
  { nx: 0.565, ny: 0.35, radius: 15, color: 0xffe599, speed: 2.7, phase: 1.7, tier: 'low' },
  { nx: 0.515, ny: 0.44, radius: 16, color: 0xffd166, speed: 1.9, phase: 2.2, tier: 'medium' },
  { nx: 0.585, ny: 0.48, radius: 15, color: 0xffdf80, speed: 2.5, phase: 0.9, tier: 'medium' },
  { nx: 0.50, ny: 0.55, radius: 16, color: 0xffe07d, speed: 2.1, phase: 3.1, tier: 'medium' },
  { nx: 0.59, ny: 0.58, radius: 14, color: 0xffcc5c, speed: 2.8, phase: 1.5, tier: 'high' },
  // Cottage lanterns & windows
  { nx: 0.32, ny: 0.625, radius: 24, color: 0xffbe55, speed: 1.4, phase: 0.7, tier: 'medium' },
  { nx: 0.75, ny: 0.635, radius: 24, color: 0xffbe55, speed: 1.5, phase: 2.0, tier: 'medium' },
  { nx: 0.155, ny: 0.70, radius: 22, color: 0xffb347, speed: 1.2, phase: 2.6, tier: 'high' },
  { nx: 0.875, ny: 0.70, radius: 22, color: 0xffb347, speed: 1.3, phase: 0.2, tier: 'high' },
  // Night sky stars
  { nx: 0.08, ny: 0.09, radius: 12, color: 0xdbeafe, speed: 1.7, phase: 0.3, tier: 'medium' },
  { nx: 0.22, ny: 0.14, radius: 10, color: 0xe0f2fe, speed: 2.0, phase: 1.8, tier: 'high' },
  { nx: 0.35, ny: 0.08, radius: 11, color: 0xfef3c7, speed: 1.5, phase: 2.4, tier: 'high' },
  { nx: 0.76, ny: 0.11, radius: 13, color: 0xe0f2fe, speed: 1.8, phase: 1.2, tier: 'high' },
  { nx: 0.90, ny: 0.18, radius: 11, color: 0xfef9c3, speed: 2.2, phase: 0.6, tier: 'high' },
];

const CHIMNEYS = [
  { nx: 0.068, ny: 0.415 },
  { nx: 0.432, ny: 0.33 },
  { nx: 0.955, ny: 0.42 },
];

export interface CoverBounds {
  x: number;
  y: number;
  width: number;
  height: number;
  scale: number;
}

export class VillageBackdrop {
  private readonly scene: Phaser.Scene;
  private bgImage: Phaser.GameObjects.Image | null = null;
  private fallbackGraphics: Phaser.GameObjects.Graphics | null = null;
  private twinkleSprites: Array<{ sprite: Phaser.GameObjects.Image; def: TwinkleDef }> = [];
  private snowNear: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private snowFar: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private smokeEmitters: Phaser.GameObjects.Particles.ParticleEmitter[] = [];
  private coverBounds: CoverBounds = { x: 0, y: 0, width: 1280, height: 720, scale: 1 };
  private pointerOffsetX = 0;
  private pointerOffsetY = 0;
  private targetOffsetX = 0;
  private targetOffsetY = 0;
  private quality: GraphicsQuality = 'high';
  private elapsed = 0;
  private reducedMotion = false;
  private readonly onResizeBound: (size: Phaser.Structs.Size) => void;
  private readonly onPointerMoveBound: (pointer: Phaser.Input.Pointer) => void;

  constructor(scene: Phaser.Scene, quality: GraphicsQuality) {
    this.scene = scene;
    this.quality = quality;
    this.reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.onResizeBound = () => this.layout();
    this.onPointerMoveBound = (pointer: Phaser.Input.Pointer) => {
      if (this.reducedMotion || this.quality === 'low') {
        this.targetOffsetX = 0;
        this.targetOffsetY = 0;
        return;
      }
      const w = this.scene.scale.width || 1;
      const h = this.scene.scale.height || 1;
      this.targetOffsetX = (pointer.x / w - 0.5) * -18;
      this.targetOffsetY = (pointer.y / h - 0.5) * -10;
    };

    this.build();
    this.scene.scale.on(Phaser.Scale.Events.RESIZE, this.onResizeBound);
    this.scene.input.on('pointermove', this.onPointerMoveBound);
  }

  private build(): void {
    const hasBg = this.scene.textures.exists(TEXTURE_KEYS.VILLAGE_BG);
    if (hasBg) {
      this.bgImage = this.scene.add.image(0, 0, TEXTURE_KEYS.VILLAGE_BG);
      this.bgImage.setDepth(0);
    } else {
      this.fallbackGraphics = this.scene.add.graphics();
      this.fallbackGraphics.setDepth(0);
    }

    for (const def of TWINKLES) {
      const sprite = this.scene.add.image(0, 0, TEXTURE_KEYS.GLOW_ORB);
      sprite.setTint(def.color);
      sprite.setBlendMode(Phaser.BlendModes.ADD);
      sprite.setDepth(2);
      this.twinkleSprites.push({ sprite, def });
    }

    this.createParticles();
    this.layout();
    this.applyQuality(this.quality);
  }

  private createParticles(): void {
    this.smokeEmitters = CHIMNEYS.map(() => {
      const emitter = this.scene.add.particles(0, 0, TEXTURE_KEYS.SMOKE_PUFF, {
        speedY: { min: -28, max: -14 },
        speedX: { min: 4, max: 14 },
        scale: { start: 0.25, end: 0.95 },
        alpha: { start: 0.24, end: 0 },
        lifespan: 3600,
        frequency: 480,
        quantity: 1,
      });
      emitter.setDepth(3);
      return emitter;
    });

    this.snowFar = this.scene.add.particles(0, 0, TEXTURE_KEYS.SNOWFLAKE, {
      x: { min: -40, max: 2000 },
      y: -20,
      speedY: { min: 24, max: 48 },
      speedX: { min: -12, max: 14 },
      scale: { min: 0.14, max: 0.28 },
      alpha: { start: 0.55, end: 0.18 },
      lifespan: 14000,
      frequency: 120,
      quantity: 1,
    });
    this.snowFar.setDepth(4);

    this.snowNear = this.scene.add.particles(0, 0, TEXTURE_KEYS.SNOWFLAKE, {
      x: { min: -40, max: 2000 },
      y: -20,
      speedY: { min: 52, max: 96 },
      speedX: { min: -26, max: 24 },
      scale: { min: 0.28, max: 0.58 },
      alpha: { start: 0.85, end: 0.3 },
      lifespan: 9500,
      frequency: 110,
      quantity: 1,
    });
    this.snowNear.setDepth(6);
  }

  public getCoverBounds(): CoverBounds {
    return this.coverBounds;
  }

  public normalizedToScreen(nx: number, ny: number): { x: number; y: number } {
    return {
      x: this.coverBounds.x + (nx - 0.5) * this.coverBounds.width + this.pointerOffsetX,
      y: this.coverBounds.y + (ny - 0.5) * this.coverBounds.height + this.pointerOffsetY,
    };
  }

  public layout(): void {
    const viewW = this.scene.scale.width || 1280;
    const viewH = this.scene.scale.height || 720;
    const overscan = this.reducedMotion ? 1.0 : 1.05;

    if (this.bgImage) {
      const texW = this.bgImage.width || 1600;
      const texH = this.bgImage.height || 900;
      const scale = Math.max(viewW / texW, viewH / texH) * overscan;
      const drawnW = texW * scale;
      const drawnH = texH * scale;
      this.coverBounds = {
        x: viewW * 0.5,
        y: viewH * 0.5,
        width: drawnW,
        height: drawnH,
        scale,
      };
      this.bgImage.setDisplaySize(drawnW, drawnH);
      this.bgImage.setPosition(
        this.coverBounds.x + this.pointerOffsetX,
        this.coverBounds.y + this.pointerOffsetY,
      );
    } else if (this.fallbackGraphics) {
      this.coverBounds = { x: viewW * 0.5, y: viewH * 0.5, width: viewW, height: viewH, scale: 1 };
      this.fallbackGraphics.clear();
      this.fallbackGraphics.fillGradientStyle(0x071321, 0x071321, 0x10283d, 0x0e2d24, 1);
      this.fallbackGraphics.fillRect(0, 0, viewW, viewH);
    }

    const emitZoneX = { min: -40, max: viewW + 40 };
    if (this.snowFar) {
      this.snowFar.updateConfig({
        x: emitZoneX,
        y: -20,
        lifespan: Math.max(8000, (viewH / 32) * 1000),
      });
    }
    if (this.snowNear) {
      this.snowNear.updateConfig({
        x: emitZoneX,
        y: -20,
        lifespan: Math.max(5500, (viewH / 64) * 1000),
      });
    }

    this.positionOverlays();
  }

  private positionOverlays(): void {
    for (const item of this.twinkleSprites) {
      const pos = this.normalizedToScreen(item.def.nx, item.def.ny);
      item.sprite.setPosition(pos.x, pos.y);
      const scaleFactor = Math.max(0.7, Math.min(1.4, this.coverBounds.scale));
      item.sprite.setDisplaySize(
        item.def.radius * 2 * scaleFactor,
        item.def.radius * 2 * scaleFactor,
      );
    }

    this.smokeEmitters.forEach((emitter, idx) => {
      const c = CHIMNEYS[idx];
      const pos = this.normalizedToScreen(c.nx, c.ny);
      emitter.setPosition(pos.x, pos.y);
    });
  }

  public applyQuality(quality: GraphicsQuality): void {
    this.quality = quality;
    const allowTier = (tier: TwinkleDef['tier']): boolean => {
      if (quality === 'high') return true;
      if (quality === 'medium') return tier === 'low' || tier === 'medium';
      return tier === 'low';
    };

    for (const item of this.twinkleSprites) {
      item.sprite.setVisible(allowTier(item.def.tier));
    }

    if (this.snowFar) {
      this.snowFar.emitting = quality !== 'low' && !this.reducedMotion;
      this.snowFar.frequency = quality === 'high' ? 110 : 220;
    }
    if (this.snowNear) {
      this.snowNear.emitting = !this.reducedMotion;
      this.snowNear.frequency = quality === 'high' ? 95 : quality === 'medium' ? 190 : 340;
    }
    for (const emitter of this.smokeEmitters) {
      emitter.emitting = quality !== 'low' && !this.reducedMotion;
    }
  }

  public update(deltaMs: number): void {
    this.elapsed += deltaMs * 0.001;

    // Smooth parallax lerp
    const lerp = Math.min(1, deltaMs * 0.004);
    this.pointerOffsetX += (this.targetOffsetX - this.pointerOffsetX) * lerp;
    this.pointerOffsetY += (this.targetOffsetY - this.pointerOffsetY) * lerp;

    if (this.bgImage) {
      this.bgImage.setPosition(
        this.coverBounds.x + this.pointerOffsetX,
        this.coverBounds.y + this.pointerOffsetY,
      );
    }

    this.positionOverlays();

    for (const item of this.twinkleSprites) {
      if (!item.sprite.visible) continue;
      if (this.reducedMotion) {
        item.sprite.setAlpha(0.35);
      } else {
        const wave = 0.5 + 0.5 * Math.sin(this.elapsed * item.def.speed + item.def.phase);
        item.sprite.setAlpha(0.18 + wave * 0.52);
      }
    }
  }

  public destroy(): void {
    this.scene.scale.off(Phaser.Scale.Events.RESIZE, this.onResizeBound);
    this.scene.input.off('pointermove', this.onPointerMoveBound);
    this.bgImage?.destroy();
    this.fallbackGraphics?.destroy();
    this.twinkleSprites.forEach((t) => t.sprite.destroy());
    this.twinkleSprites = [];
    this.snowFar?.destroy();
    this.snowNear?.destroy();
    this.smokeEmitters.forEach((e) => e.destroy());
    this.smokeEmitters = [];
  }
}

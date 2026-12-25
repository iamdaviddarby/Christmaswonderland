import Phaser from 'phaser';
import { ATTRACTIONS, SCENE_KEYS, TEXTURE_KEYS } from '@/src/game-config';
import { VillageBackdrop } from '@/src/scenes/village-backdrop';
import type { AttractionDefinition, GameId, GraphicsQuality } from '@/src/types/game';

interface PortalNode {
  attraction: AttractionDefinition;
  container: Phaser.GameObjects.Container;
  outerRing: Phaser.GameObjects.Arc;
  innerGlow: Phaser.GameObjects.Image;
  hitZone: Phaser.GameObjects.Arc;
  labelBg: Phaser.GameObjects.Graphics;
  labelText: Phaser.GameObjects.Text;
  subText: Phaser.GameObjects.Text;
  hovered: boolean;
}

export class LobbyScene extends Phaser.Scene {
  private backdrop: VillageBackdrop | null = null;
  private portals: PortalNode[] = [];
  private showPortals = false;
  private elapsed = 0;
  private readonly getQuality: () => GraphicsQuality;
  private readonly onSelectAttraction: (id: GameId) => void;
  private readonly onResizeBound: () => void;

  constructor(
    getQuality: () => GraphicsQuality,
    onSelectAttraction: (id: GameId) => void,
  ) {
    super({ key: SCENE_KEYS.LOBBY });
    this.getQuality = getQuality;
    this.onSelectAttraction = onSelectAttraction;
    this.onResizeBound = () => this.layoutPortals();
  }

  init(data?: { showPortals?: boolean }): void {
    this.showPortals = Boolean(data?.showPortals);
  }

  create(): void {
    this.backdrop = new VillageBackdrop(this, this.getQuality());
    this.createPortals();
    this.setShowPortals(this.showPortals);
    this.cameras.main.fadeIn(300, 10, 23, 38);

    this.scale.on(Phaser.Scale.Events.RESIZE, this.onResizeBound);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.onResizeBound);
      this.backdrop?.destroy();
      this.backdrop = null;
      this.portals.forEach((p) => p.container.destroy());
      this.portals = [];
    });
  }

  private createPortals(): void {
    this.portals = ATTRACTIONS.map((attraction) => {
      const container = this.add.container(0, 0);
      container.setDepth(10);

      const accentInt = Phaser.Display.Color.HexStringToColor(attraction.accentColor).color;

      const innerGlow = this.add.image(0, 0, TEXTURE_KEYS.GLOW_ORB);
      innerGlow.setDisplaySize(108, 108);
      innerGlow.setTint(accentInt);
      innerGlow.setBlendMode(Phaser.BlendModes.ADD);
      innerGlow.setAlpha(0.55);

      const outerRing = this.add.circle(0, 0, 32, 0x0a1726, 0.82);
      outerRing.setStrokeStyle(3, accentInt, 0.95);

      const starIcon = this.add.image(0, 0, TEXTURE_KEYS.STAR_SPARKLE);
      starIcon.setDisplaySize(24, 24);
      starIcon.setTint(0xfef3c7);

      const labelBg = this.add.graphics();
      const labelText = this.add
        .text(0, 48, attraction.shortTitle, {
          fontFamily: 'Fraunces, Georgia, serif',
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#F8FAFC',
        })
        .setOrigin(0.5);

      const isPlayable = attraction.status === 'playable';
      const subText = this.add
        .text(0, 67, isPlayable ? 'Play Now' : 'Coming Soon', {
          fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif',
          fontSize: '11px',
          fontStyle: isPlayable ? 'bold' : 'normal',
          color: isPlayable ? '#4ADE80' : '#F4C152',
        })
        .setOrigin(0.5);

      const padX = 14;
      const boxW = Math.max(122, labelText.width + padX * 2);
      labelBg.fillStyle(0x0a1726, 0.88);
      labelBg.lineStyle(1, 0xf8fafc, 0.22);
      labelBg.fillRoundedRect(-boxW / 2, 34, boxW, 46, 10);
      labelBg.strokeRoundedRect(-boxW / 2, 34, boxW, 46, 10);

      const hitZone = this.add.circle(0, 0, 42, 0xffffff, 0.001);
      hitZone.setInteractive({ useHandCursor: true });

      const node: PortalNode = {
        attraction,
        container,
        outerRing,
        innerGlow,
        hitZone,
        labelBg,
        labelText,
        subText,
        hovered: false,
      };

      hitZone.on('pointerover', () => {
        node.hovered = true;
        this.tweens.add({
          targets: container,
          scale: 1.08,
          duration: 150,
          ease: 'Cubic.easeOut',
        });
      });

      hitZone.on('pointerout', () => {
        node.hovered = false;
        this.tweens.add({
          targets: container,
          scale: 1,
          duration: 150,
          ease: 'Cubic.easeOut',
        });
      });

      hitZone.on('pointerdown', () => {
        this.onSelectAttraction(attraction.id);
      });

      container.add([innerGlow, outerRing, starIcon, labelBg, labelText, subText, hitZone]);
      return node;
    });

    this.layoutPortals();
  }

  private layoutPortals(): void {
    if (!this.backdrop) return;
    const isNarrow = this.scale.width < 680;
    const positionsNarrow = [
      { nx: 0.26, ny: 0.42 },
      { nx: 0.74, ny: 0.42 },
      { nx: 0.26, ny: 0.68 },
      { nx: 0.74, ny: 0.68 },
    ];

    this.portals.forEach((node, idx) => {
      const pos = isNarrow
        ? {
            x: this.scale.width * positionsNarrow[idx].nx,
            y: this.scale.height * positionsNarrow[idx].ny,
          }
        : this.backdrop!.normalizedToScreen(
            node.attraction.portalPosition.xRatio,
            node.attraction.portalPosition.yRatio,
          );
      // Clamp cleanly inside safe viewport edges
      const clampedX = Phaser.Math.Clamp(pos.x, 86, Math.max(86, this.scale.width - 86));
      const clampedY = Phaser.Math.Clamp(pos.y, 130, Math.max(130, this.scale.height - 110));
      node.container.setPosition(clampedX, clampedY);
    });
  }

  public setShowPortals(show: boolean): void {
    this.showPortals = show;
    this.portals.forEach((p) => {
      p.container.setVisible(show);
    });
    if (show) {
      this.layoutPortals();
    }
  }

  public setQuality(quality: GraphicsQuality): void {
    this.backdrop?.applyQuality(quality);
  }

  update(_time: number, delta: number): void {
    this.elapsed += delta * 0.001;
    this.backdrop?.update(delta);

    if (this.showPortals) {
      this.layoutPortals();
      this.portals.forEach((node, idx) => {
        const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 2.4 + idx * 1.3);
        node.innerGlow.setAlpha(node.hovered ? 0.92 : 0.35 + pulse * 0.3);
        node.outerRing.setFillStyle(0x0a1726, node.hovered ? 0.95 : 0.78);
      });
    }
  }
}

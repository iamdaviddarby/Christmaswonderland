import type Phaser from 'phaser';
import { giftDeliveryAttraction } from '@/src/games/gift-delivery';
import { puzzleQuestAttraction } from '@/src/games/puzzle-quest';
import { santaRunAttraction } from '@/src/games/santa-run';
import { snowballShowdownAttraction } from '@/src/games/snowball-showdown';
import type { AttractionDefinition } from '@/src/types/game';

export const VILLAGE_HERO_IMAGE = '/src/assets/images/village_hero_night_1798191919226.jpg';

export const ATTRACTIONS: AttractionDefinition[] = [
  santaRunAttraction,
  puzzleQuestAttraction,
  snowballShowdownAttraction,
  giftDeliveryAttraction,
];

export const SCENE_KEYS = {
  BOOT: 'BootScene',
  PRELOAD: 'PreloadScene',
  MENU: 'MenuScene',
  LOBBY: 'LobbyScene',
  SANTA_RUN: 'SantaRunScene',
  SNOWBALL_SHOWDOWN: 'SnowballShowdownScene',
  GIFT_DELIVERY: 'GiftDeliveryScene',
} as const;

export const TEXTURE_KEYS = {
  VILLAGE_BG: 'village-bg',
  SNOWFLAKE: 'fx-snowflake',
  GLOW_ORB: 'fx-glow-orb',
  STAR_SPARKLE: 'fx-star-sparkle',
  SMOKE_PUFF: 'fx-smoke-puff',
} as const;

export function createPhaserConfig(
  PhaserLib: typeof Phaser,
  parent: HTMLElement,
  scenes: Array<typeof Phaser.Scene>,
): Phaser.Types.Core.GameConfig {
  return {
    type: PhaserLib.AUTO,
    parent,
    backgroundColor: '#0A1726',
    transparent: false,
    antialias: true,
    powerPreference: 'default',
    scale: {
      mode: PhaserLib.Scale.RESIZE,
      autoCenter: PhaserLib.Scale.CENTER_BOTH,
      width: '100%',
      height: '100%',
    },
    render: {
      pixelArt: false,
      roundPixels: false,
    },
    fps: {
      target: 60,
      forceSetTimeOut: false,
    },
    scene: scenes,
  };
}

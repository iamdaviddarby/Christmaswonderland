import type { AttractionDefinition } from '@/src/types/game';

export const santaRunAttraction: AttractionDefinition = {
  id: 'santa-run',
  title: "Santa's Christmas Run",
  shortTitle: "Santa's Run",
  genre: 'Endless Runner',
  description:
    'Sprint through snowy village lanes, leap snowmen, slide past decorations, and gather presents.',
  phase: 2,
  status: 'playable',
  image: '/src/assets/images/game_santa_run_1798191920540.jpg',
  imageAlt: "Santa Claus running joyfully down a snowy Christmas village road collecting presents",
  accentColor: '#C82832',
  portalPosition: {
    xRatio: 0.21,
    yRatio: 0.62,
  },
  objective:
    'Keep Santa running through the snow-covered village as far as possible while avoiding obstacles and grabbing presents.',
  controlsDesktop: [
    'Left / Right arrows or A / D to switch lanes',
    'Up arrow, W, or Space to jump over snowmen and logs',
    'Down arrow or S to slide under festive arches',
  ],
  controlsMobile: [
    'Swipe left or right to change lanes',
    'Swipe up to jump',
    'Swipe down to slide',
  ],
  scoring: [
    'Points grow continuously with distance travelled',
    'Standard, golden, and star collectibles add bonus score',
    'Distance milestones grant extra shared presents',
  ],
  powerUps: [
    { name: 'Present Magnet', description: 'Draws nearby presents straight to Santa.' },
    { name: 'Shield', description: 'Blocks one obstacle collision.' },
    { name: 'Speed Boost', description: 'Surges forward with brief invulnerability.' },
    { name: 'Double Presents', description: 'Doubles collectible rewards temporarily.' },
  ],
  orientationHint: 'Playable in both portrait and landscape orientations.',
};

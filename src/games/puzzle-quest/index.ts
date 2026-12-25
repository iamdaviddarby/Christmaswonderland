import type { AttractionDefinition } from '@/src/types/game';

export const puzzleQuestAttraction: AttractionDefinition = {
  id: 'puzzle-quest',
  title: 'Christmas Puzzle Quest',
  shortTitle: 'Puzzle Quest',
  genre: 'Match-Three Puzzle',
  description:
    'Match ornaments, snowflakes, stars, and candy canes to clear festive level objectives.',
  phase: 3,
  status: 'playable',
  image: '/src/assets/images/game_puzzle_quest_1798191921431.jpg',
  imageAlt: 'Wooden puzzle tray filled with red and green ornaments, snowflakes, golden stars, and candy canes',
  accentColor: '#1E8A63',
  portalPosition: {
    xRatio: 0.42,
    yRatio: 0.47,
  },
  objective:
    'Swap adjacent Christmas pieces to match three or more and complete each level objective before moves run out.',
  controlsDesktop: [
    'Click a piece, then click an adjacent piece to swap',
    'Drag directly toward a neighbouring piece',
    'Esc pauses the current level',
  ],
  controlsMobile: [
    'Tap two adjacent pieces to swap them',
    'Swipe a piece horizontally or vertically',
  ],
  scoring: [
    '3-piece match clears standard pieces for base points',
    '4-piece match creates a line-clearing special piece',
    '5-piece match creates a colour-clearing star piece',
    'T or L-shaped match creates an area-clearing bomb',
  ],
  powerUps: [
    { name: 'Line Clearer', description: 'Sweeps an entire row or column.' },
    { name: 'Area Burst', description: 'Clears a 3x3 festive zone.' },
    { name: 'Colour Star', description: 'Removes every matching object on the board.' },
  ],
  orientationHint: 'Best experienced in portrait on phones and tablets.',
};

import type { AttractionDefinition } from '@/src/types/game';

export const snowballShowdownAttraction: AttractionDefinition = {
  id: 'snowball-showdown',
  title: 'Snowball Showdown',
  shortTitle: 'Snowball Showdown',
  genre: 'Arcade Action',
  description:
    'Duck behind snow forts, aim fast, dodge incoming volleys, and outlast rival snowball throwers.',
  phase: 4,
  status: 'playable',
  image: '/src/assets/images/game_snowball_showdown_1798191920996.jpg',
  imageAlt: 'Isometric snowy battle arena with snow forts, decorated pine tree, and characters throwing snowballs',
  accentColor: '#38BDF8',
  portalPosition: {
    xRatio: 0.63,
    yRatio: 0.49,
  },
  objective:
    'Survive the winter arena against computer-controlled opponents while landing hits and racking up eliminations.',
  controlsDesktop: [
    'WASD or arrow keys to move around cover',
    'Move mouse to aim and click to throw snowballs',
    'Spacebar to dodge incoming throws',
  ],
  controlsMobile: [
    'Left virtual joystick to move',
    'Dedicated throw button to fire toward aim',
    'Quick dodge button for evasive hops',
  ],
  scoring: [
    'Points for every accurate hit and elimination',
    'Bonus points for longer survival streaks',
    'Difficulty scales gradually across waves',
  ],
  powerUps: [
    { name: 'Rapid Fire', description: 'Throws snowballs at twice the normal pace.' },
    { name: 'Snow Shield', description: 'Absorbs incoming snowball hits.' },
    { name: 'Triple Snowball', description: 'Launches a wide three-snowball spread.' },
    { name: 'Speed Boost', description: 'Increases arena movement speed.' },
  ],
  orientationHint: 'Recommended in landscape mode on smaller smartphones.',
};

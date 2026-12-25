import type { AttractionDefinition } from '@/src/types/game';

export const giftDeliveryAttraction: AttractionDefinition = {
  id: 'gift-delivery',
  title: "Santa's Gift Delivery",
  shortTitle: 'Gift Delivery',
  genre: 'Timed Navigation',
  description:
    'Collect wrapped gifts, navigate snowy bridges and lanes, and deliver every parcel to the right house.',
  phase: 5,
  status: 'playable',
  image: '/src/assets/images/game_gift_delivery_1798191922330.jpg',
  imageAlt: 'Isometric snow-covered village with arched wooden bridge and Santa carrying a sack of gifts toward a cottage',
  accentColor: '#F4C152',
  portalPosition: {
    xRatio: 0.81,
    yRatio: 0.63,
  },
  objective:
    'Pick up the requested presents, read each cottage delivery indicator, and complete as many accurate drop-offs as possible before time expires.',
  controlsDesktop: [
    'WASD or arrow keys to steer Santa through the village',
    'E or Spacebar to pick up and deliver presents',
    'Follow the glowing target indicators above houses',
  ],
  controlsMobile: [
    'Touch joystick or tap-to-move guidance',
    'Context action button for pickups and drop-offs',
  ],
  scoring: [
    'Reward points for every correctly matched delivery',
    'Streak multiplier for consecutive accurate drop-offs',
    'Remaining time converts into bonus presents',
  ],
  powerUps: [
    { name: 'Speed Boost', description: 'Helps Santa rush across longer routes.' },
    { name: 'Time Extension', description: 'Adds precious seconds to the delivery clock.' },
    { name: 'Present Magnet', description: 'Grabs nearby gifts automatically.' },
    { name: 'Route Hint', description: 'Highlights the shortest path to the next cottage.' },
  ],
  orientationHint: 'Recommended in landscape mode on smaller smartphones.',
};

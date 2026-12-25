import type { AchievementDefinition, CosmeticItem, PlayerProgress } from '@/src/types/game';

export const ACHIEVEMENTS: AchievementDefinition[] = [
  {
    id: 'first-adventure',
    name: 'First Christmas Adventure',
    description: 'Complete your very first game in Christmas Wonderland.',
    conditionLabel: 'Play 1 game',
    rewardPresents: 25,
    phaseUnlocked: 2,
  },
  {
    id: 'present-collector',
    name: 'Present Collector',
    description: 'Gather a joyful stockpile of presents across any games.',
    conditionLabel: 'Earn 250 total presents',
    rewardPresents: 50,
    phaseUnlocked: 2,
  },
  {
    id: 'puzzle-master',
    name: 'Puzzle Master',
    description: 'Complete 5 levels in Christmas Puzzle Quest.',
    conditionLabel: 'Complete 5 puzzle levels',
    rewardPresents: 75,
    phaseUnlocked: 3,
  },
  {
    id: 'snowball-champion',
    name: 'Snowball Champion',
    description: 'Defeat 15 opponents in Snowball Showdown.',
    conditionLabel: '15 eliminations in a match',
    rewardPresents: 75,
    phaseUnlocked: 4,
  },
  {
    id: 'master-delivery-elf',
    name: 'Master Delivery Elf',
    description: 'Complete 10 accurate deliveries before the timer runs out.',
    conditionLabel: '10 deliveries in one shift',
    rewardPresents: 75,
    phaseUnlocked: 5,
  },
  {
    id: 'santas-favourite',
    name: "Santa's Favourite",
    description: 'Build an impressive collection across the festive arcade.',
    conditionLabel: 'Earn 1,000 total presents',
    rewardPresents: 150,
    phaseUnlocked: 6,
  },
  {
    id: 'wonderland-explorer',
    name: 'Christmas Wonderland Explorer',
    description: 'Play at least one session in all four village attractions.',
    conditionLabel: 'Play all 4 games',
    rewardPresents: 120,
    phaseUnlocked: 6,
  },
];

export const COSMETICS: CosmeticItem[] = [
  {
    id: 'hat-classic-red',
    name: 'Classic Santa Hat',
    slot: 'hat',
    costPresents: 0,
    colorSwatch: '#C82832',
    accentSwatch: '#F8FAFC',
    isDefault: true,
  },
  {
    id: 'hat-evergreen',
    name: 'Evergreen Knit Cap',
    slot: 'hat',
    costPresents: 120,
    colorSwatch: '#166534',
    accentSwatch: '#F4C152',
  },
  {
    id: 'hat-golden-star',
    name: 'Starlight Velvet Hat',
    slot: 'hat',
    costPresents: 300,
    colorSwatch: '#B45309',
    accentSwatch: '#FDE68A',
  },
  {
    id: 'scarf-candy-cane',
    name: 'Candy Cane Scarf',
    slot: 'scarf',
    costPresents: 0,
    colorSwatch: '#DC2626',
    accentSwatch: '#F8FAFC',
    isDefault: true,
  },
  {
    id: 'scarf-frost-blue',
    name: 'Glacier Wool Scarf',
    slot: 'scarf',
    costPresents: 100,
    colorSwatch: '#38BDF8',
    accentSwatch: '#E0F2FE',
  },
  {
    id: 'scarf-holly-gold',
    name: 'Holly & Gold Scarf',
    slot: 'scarf',
    costPresents: 240,
    colorSwatch: '#0E4D3B',
    accentSwatch: '#F4C152',
  },
];

export function evaluateAchievementProgress(
  id: string,
  progress: PlayerProgress,
): { current: number; target: number; unlocked: boolean } {
  const alreadyUnlocked = progress.unlockedAchievements.includes(id);

  switch (id) {
    case 'first-adventure':
      return {
        current: Math.min(progress.totalGamesPlayed, 1),
        target: 1,
        unlocked: alreadyUnlocked || progress.totalGamesPlayed >= 1,
      };
    case 'present-collector':
      return {
        current: Math.min(progress.totalPresents, 250),
        target: 250,
        unlocked: alreadyUnlocked || progress.totalPresents >= 250,
      };
    case 'puzzle-master': {
      const levels = progress.games['puzzle-quest']?.levelsCompleted ?? 0;
      return {
        current: Math.min(levels, 5),
        target: 5,
        unlocked: alreadyUnlocked || levels >= 5,
      };
    }
    case 'snowball-champion': {
      const elims = progress.games['snowball-showdown']?.bestEliminations ?? 0;
      return {
        current: Math.min(elims, 15),
        target: 15,
        unlocked: alreadyUnlocked || elims >= 15,
      };
    }
    case 'master-delivery-elf': {
      const deliveries = progress.games['gift-delivery']?.bestDeliveries ?? 0;
      return {
        current: Math.min(deliveries, 10),
        target: 10,
        unlocked: alreadyUnlocked || deliveries >= 10,
      };
    }
    case 'santas-favourite':
      return {
        current: Math.min(progress.totalPresents, 1000),
        target: 1000,
        unlocked: alreadyUnlocked || progress.totalPresents >= 1000,
      };
    case 'wonderland-explorer': {
      const playedCount = Object.values(progress.games).filter((g) => g.gamesPlayed > 0).length;
      return {
        current: playedCount,
        target: 4,
        unlocked: alreadyUnlocked || playedCount >= 4,
      };
    }
    default:
      return { current: 0, target: 1, unlocked: alreadyUnlocked };
  }
}

export interface EquippedCosmeticPalette {
  hatId: string;
  scarfId: string;
  hatName: string;
  scarfName: string;
  hatHex: string;
  hatAccentHex: string;
  scarfHex: string;
  scarfAccentHex: string;
  hatColor: number;
  hatAccent: number;
  scarfColor: number;
  scarfAccent: number;
}

export function hexToPhaserColor(hex: string): number {
  const cleaned = hex.replace('#', '');
  const parsed = Number.parseInt(cleaned, 16);
  return Number.isFinite(parsed) ? parsed : 0xc82832;
}

export function getEquippedCosmeticColors(progress: PlayerProgress): EquippedCosmeticPalette {
  const hat =
    COSMETICS.find((c) => c.slot === 'hat' && c.id === progress.equippedCosmetics.hat) ??
    COSMETICS.find((c) => c.slot === 'hat' && c.isDefault)!;
  const scarf =
    COSMETICS.find((c) => c.slot === 'scarf' && c.id === progress.equippedCosmetics.scarf) ??
    COSMETICS.find((c) => c.slot === 'scarf' && c.isDefault)!;

  return {
    hatId: hat.id,
    scarfId: scarf.id,
    hatName: hat.name,
    scarfName: scarf.name,
    hatHex: hat.colorSwatch,
    hatAccentHex: hat.accentSwatch,
    scarfHex: scarf.colorSwatch,
    scarfAccentHex: scarf.accentSwatch,
    hatColor: hexToPhaserColor(hat.colorSwatch),
    hatAccent: hexToPhaserColor(hat.accentSwatch),
    scarfColor: hexToPhaserColor(scarf.colorSwatch),
    scarfAccent: hexToPhaserColor(scarf.accentSwatch),
  };
}

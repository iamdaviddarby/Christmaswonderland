import type { PlayerProgress, PlayerSettings, SaveData } from '@/src/types/game';

export const SAVE_VERSION = 1;

export function createDefaultSettings(): PlayerSettings {
  return {
    musicEnabled: true,
    sfxEnabled: true,
    musicVolume: 0.45,
    sfxVolume: 0.7,
    graphicsQuality: 'high',
    vibrationEnabled: true,
  };
}

export function createDefaultProgress(): PlayerProgress {
  return {
    totalPresents: 0,
    totalGamesPlayed: 0,
    totalSessions: 0,
    levelsCompleted: 0,
    unlockedAchievements: [],
    unlockedCosmetics: ['hat-classic-red', 'scarf-candy-cane'],
    equippedCosmetics: {
      hat: 'hat-classic-red',
      scarf: 'scarf-candy-cane',
    },
    games: {
      'santa-run': {
        bestScore: 0,
        gamesPlayed: 0,
        bestDistance: 0,
      },
      'puzzle-quest': {
        bestScore: 0,
        gamesPlayed: 0,
        levelsCompleted: 0,
      },
      'snowball-showdown': {
        bestScore: 0,
        gamesPlayed: 0,
        bestEliminations: 0,
      },
      'gift-delivery': {
        bestScore: 0,
        gamesPlayed: 0,
        bestDeliveries: 0,
      },
    },
    lastPlayedAt: new Date().toISOString(),
  };
}

export function createDefaultSaveData(): SaveData {
  return {
    version: SAVE_VERSION,
    settings: createDefaultSettings(),
    progress: createDefaultProgress(),
  };
}

export function sanitizeSaveData(raw: Partial<SaveData> | null): SaveData {
  const defaults = createDefaultSaveData();
  if (!raw || typeof raw !== 'object') {
    return defaults;
  }

  const rawSettings = raw.settings ?? ({} as Partial<PlayerSettings>);
  const rawProgress = raw.progress ?? ({} as Partial<PlayerProgress>);

  const clampVolume = (v: unknown, fallback: number) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : fallback;

  const validQuality =
    rawSettings.graphicsQuality === 'low' ||
    rawSettings.graphicsQuality === 'medium' ||
    rawSettings.graphicsQuality === 'high'
      ? rawSettings.graphicsQuality
      : defaults.settings.graphicsQuality;

  return {
    version: SAVE_VERSION,
    settings: {
      musicEnabled:
        typeof rawSettings.musicEnabled === 'boolean'
          ? rawSettings.musicEnabled
          : defaults.settings.musicEnabled,
      sfxEnabled:
        typeof rawSettings.sfxEnabled === 'boolean'
          ? rawSettings.sfxEnabled
          : defaults.settings.sfxEnabled,
      musicVolume: clampVolume(rawSettings.musicVolume, defaults.settings.musicVolume),
      sfxVolume: clampVolume(rawSettings.sfxVolume, defaults.settings.sfxVolume),
      graphicsQuality: validQuality,
      vibrationEnabled:
        typeof rawSettings.vibrationEnabled === 'boolean'
          ? rawSettings.vibrationEnabled
          : defaults.settings.vibrationEnabled,
    },
    progress: {
      totalPresents:
        typeof rawProgress.totalPresents === 'number' && rawProgress.totalPresents >= 0
          ? Math.floor(rawProgress.totalPresents)
          : 0,
      totalGamesPlayed:
        typeof rawProgress.totalGamesPlayed === 'number' && rawProgress.totalGamesPlayed >= 0
          ? Math.floor(rawProgress.totalGamesPlayed)
          : 0,
      totalSessions:
        typeof rawProgress.totalSessions === 'number' && rawProgress.totalSessions >= 0
          ? Math.floor(rawProgress.totalSessions)
          : 0,
      levelsCompleted:
        typeof rawProgress.levelsCompleted === 'number' && rawProgress.levelsCompleted >= 0
          ? Math.floor(rawProgress.levelsCompleted)
          : 0,
      unlockedAchievements: Array.isArray(rawProgress.unlockedAchievements)
        ? rawProgress.unlockedAchievements.filter((id): id is string => typeof id === 'string')
        : [],
      unlockedCosmetics: Array.isArray(rawProgress.unlockedCosmetics)
        ? Array.from(
            new Set([
              'hat-classic-red',
              'scarf-candy-cane',
              ...rawProgress.unlockedCosmetics.filter((id): id is string => typeof id === 'string'),
            ]),
          )
        : defaults.progress.unlockedCosmetics,
      equippedCosmetics: {
        hat:
          typeof rawProgress.equippedCosmetics?.hat === 'string'
            ? rawProgress.equippedCosmetics.hat
            : defaults.progress.equippedCosmetics.hat,
        scarf:
          typeof rawProgress.equippedCosmetics?.scarf === 'string'
            ? rawProgress.equippedCosmetics.scarf
            : defaults.progress.equippedCosmetics.scarf,
      },
      games: {
        'santa-run': {
          ...defaults.progress.games['santa-run'],
          ...(rawProgress.games?.['santa-run'] ?? {}),
        },
        'puzzle-quest': {
          ...defaults.progress.games['puzzle-quest'],
          ...(rawProgress.games?.['puzzle-quest'] ?? {}),
        },
        'snowball-showdown': {
          ...defaults.progress.games['snowball-showdown'],
          ...(rawProgress.games?.['snowball-showdown'] ?? {}),
        },
        'gift-delivery': {
          ...defaults.progress.games['gift-delivery'],
          ...(rawProgress.games?.['gift-delivery'] ?? {}),
        },
      },
      lastPlayedAt:
        typeof rawProgress.lastPlayedAt === 'string'
          ? rawProgress.lastPlayedAt
          : defaults.progress.lastPlayedAt,
    },
  };
}

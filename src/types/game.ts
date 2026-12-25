export type AppScreen =
  | 'loading'
  | 'menu'
  | 'lobby'
  | 'santa-run'
  | 'puzzle-quest'
  | 'snowball-showdown'
  | 'gift-delivery';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type GameId =
  | 'santa-run'
  | 'puzzle-quest'
  | 'snowball-showdown'
  | 'gift-delivery';

export type LobbyViewMode = 'attractions' | 'map';

export interface PlayerSettings {
  musicEnabled: boolean;
  sfxEnabled: boolean;
  musicVolume: number; // 0 to 1
  sfxVolume: number; // 0 to 1
  graphicsQuality: GraphicsQuality;
  vibrationEnabled: boolean;
}

export interface GameStats {
  bestScore: number;
  gamesPlayed: number;
  levelsCompleted?: number;
  bestDistance?: number;
  bestDeliveries?: number;
  bestEliminations?: number;
}

export interface PlayerProgress {
  totalPresents: number;
  totalGamesPlayed: number;
  totalSessions: number;
  levelsCompleted: number;
  unlockedAchievements: string[];
  unlockedCosmetics: string[];
  equippedCosmetics: {
    hat: string;
    scarf: string;
  };
  games: Record<GameId, GameStats>;
  lastPlayedAt: string;
}

export interface SaveData {
  version: number;
  settings: PlayerSettings;
  progress: PlayerProgress;
}

export interface GamePowerUpInfo {
  name: string;
  description: string;
}

export interface AttractionDefinition {
  id: GameId;
  title: string;
  shortTitle: string;
  genre: string;
  description: string;
  phase: number;
  status: 'coming-soon' | 'playable';
  image: string;
  imageAlt: string;
  accentColor: string;
  portalPosition: {
    xRatio: number;
    yRatio: number;
  };
  objective: string;
  controlsDesktop: string[];
  controlsMobile: string[];
  scoring: string[];
  powerUps: GamePowerUpInfo[];
  orientationHint: string;
}

export interface AchievementDefinition {
  id: string;
  name: string;
  description: string;
  conditionLabel: string;
  rewardPresents: number;
  phaseUnlocked: number;
}

export interface CosmeticItem {
  id: string;
  name: string;
  slot: 'hat' | 'scarf';
  costPresents: number;
  colorSwatch: string;
  accentSwatch: string;
  isDefault?: boolean;
}

export interface LoadProgressPayload {
  progress: number;
  label: string;
}

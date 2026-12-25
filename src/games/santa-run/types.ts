export type ObstacleKind =
  | 'snowman'
  | 'log'
  | 'crate'
  | 'ice-block'
  | 'snowdrift'
  | 'arch';

export type CollectibleKind = 'present' | 'golden-present' | 'star';

export type PowerUpKind = 'magnet' | 'shield' | 'speed-boost' | 'double-presents';

export type RunnerPhase = 'ready' | 'playing' | 'paused' | 'gameover';

export interface ActivePowerUpState {
  kind: PowerUpKind;
  remainingMs: number;
  durationMs: number;
}

export interface RunnerHudSnapshot {
  phase: RunnerPhase;
  score: number;
  distance: number;
  presents: number;
  bestScore: number;
  speedPercent: number;
  activePowerUps: ActivePowerUpState[];
  milestoneText: string | null;
}

export interface RunnerEndSummary {
  sessionId: string;
  score: number;
  distance: number;
  presentsCollected: number;
  milestoneBonusPresents: number;
  totalPresentsEarned: number;
  bestScore: number;
  isNewBest: boolean;
  hitBy: ObstacleKind;
  newlyUnlockedAchievements: string[];
}

export type RunnerAction = 'left' | 'right' | 'jump' | 'slide';

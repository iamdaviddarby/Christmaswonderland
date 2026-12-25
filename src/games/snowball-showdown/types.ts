export type SnowPowerUpKind =
  | 'rapid-fire'
  | 'snow-shield'
  | 'triple-snowball'
  | 'speed-boost';

export type OpponentArchetype = 'rookie' | 'slinger' | 'frost-guard';

export type ShowdownPhase = 'ready' | 'playing' | 'paused' | 'gameover';

export interface ActiveSnowPowerUp {
  kind: SnowPowerUpKind;
  remainingMs: number;
  durationMs: number;
}

export interface ShowdownHudSnapshot {
  phase: ShowdownPhase;
  score: number;
  eliminations: number;
  wave: number;
  survivalSeconds: number;
  hp: number;
  maxHp: number;
  bestScore: number;
  dodgeReadyRatio: number; // 0..1
  shieldCharges: number;
  activePowerUps: ActiveSnowPowerUp[];
  waveBanner: string | null;
}

export interface ShowdownEndSummary {
  sessionId: string;
  score: number;
  eliminations: number;
  waveReached: number;
  survivalSeconds: number;
  presentsEarned: number;
  bestScore: number;
  isNewBest: boolean;
  newlyUnlockedAchievements: string[];
}

export type GiftColor = 'red' | 'green' | 'blue' | 'gold';

export type DeliveryPowerUpKind =
  | 'speed-boost'
  | 'time-extension'
  | 'present-magnet'
  | 'route-hint';

export type DeliveryPhase = 'ready' | 'playing' | 'paused' | 'gameover';

export interface ActiveDeliveryPowerUp {
  kind: DeliveryPowerUpKind;
  remainingMs: number;
  durationMs: number;
}

export interface DeliveryHudSnapshot {
  phase: DeliveryPhase;
  score: number;
  deliveries: number;
  giftsDelivered: number;
  streak: number;
  timeRemaining: number;
  bestScore: number;
  carrying: GiftColor[];
  activePowerUps: ActiveDeliveryPowerUp[];
  feedbackText: string | null;
  feedbackTone: 'good' | 'warn' | 'info';
}

export interface DeliveryEndSummary {
  sessionId: string;
  score: number;
  deliveries: number;
  giftsDelivered: number;
  bestStreak: number;
  presentsEarned: number;
  bestScore: number;
  isNewBest: boolean;
  newlyUnlockedAchievements: string[];
}

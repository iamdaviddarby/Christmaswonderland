export type PieceKind =
  | 'red-ornament'
  | 'green-ornament'
  | 'snowflake'
  | 'star'
  | 'candy-cane'
  | 'present';

export type SpecialKind = 'none' | 'line-h' | 'line-v' | 'bomb' | 'color-star';

export interface BoardTile {
  id: number;
  kind: PieceKind;
  special: SpecialKind;
  active: boolean; // false for cutout cells on shaped boards
}

export interface CellPos {
  row: number;
  col: number;
}

export interface CollectibleObjective {
  type: 'collect';
  piece: PieceKind;
  target: number;
}

export interface ScoreObjective {
  type: 'score';
  target: number;
}

export type LevelObjective = CollectibleObjective | ScoreObjective;

export interface LevelConfig {
  levelNumber: number;
  title: string;
  rows: number;
  cols: number;
  moves: number;
  starThresholds: [number, number, number];
  rewardPresents: number;
  objectives: LevelObjective[];
  cutouts: CellPos[];
}

export interface MatchGroup {
  cells: CellPos[];
  kind: PieceKind;
  spawnSpecial: SpecialKind;
  spawnAt: CellPos;
}

export interface ResolutionResult {
  clearedCells: CellPos[];
  specialSpawns: Array<{ pos: CellPos; kind: PieceKind; special: SpecialKind }>;
  clearedByKind: Record<PieceKind, number>;
  triggeredSpecials: Array<{ pos: CellPos; special: SpecialKind }>;
  scoreGain: number;
}

export interface PuzzleEndSummary {
  won: boolean;
  levelNumber: number;
  levelTitle: string;
  score: number;
  starsEarned: number;
  presentsEarned: number;
  bonusFromMoves: number;
  isNewBest: boolean;
  hasNextLevel: boolean;
  newlyUnlockedAchievements: string[];
}

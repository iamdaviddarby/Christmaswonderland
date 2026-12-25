import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  Check,
  Gift,
  Grid3X3,
  Lightbulb,
  RotateCcw,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { audioManager } from '@/src/core/audio-manager';
import { grantSessionRewards } from '@/src/core/rewards-manager';
import { saveManager } from '@/src/core/save-manager';
import {
  applyClearAndGravity,
  cloneBoard,
  collectAllActiveCells,
  collectColorCells,
  createBoard,
  createEmptyClearedMap,
  findMatchGroups,
  findValidMove,
  isAdjacent,
  resolveMatchGroups,
  shuffleActiveTiles,
} from '@/src/games/puzzle-quest/engine';
import { PIECE_LABELS, PUZZLE_LEVELS } from '@/src/games/puzzle-quest/levels';
import { PieceArtwork } from '@/src/games/puzzle-quest/piece-artwork';
import type {
  BoardTile,
  CellPos,
  LevelConfig,
  PieceKind,
  PuzzleEndSummary,
} from '@/src/games/puzzle-quest/types';
import { ACHIEVEMENTS } from '@/src/systems/achievements';
import type { PlayerProgress, PlayerSettings } from '@/src/types/game';

interface PuzzleQuestScreenProps {
  settings: PlayerSettings;
  progress: PlayerProgress;
  onProgressUpdate: (next: PlayerProgress) => void;
  onAchievementsUnlocked?: (ids: string[]) => void;
  onExitToLobby: () => void;
  onToggleSound: () => void;
}

const MAX_UNLOCKED_KEY = 'puzzle_max_level';
const STARS_KEY = 'puzzle_level_stars';

function loadMaxUnlockedLevel(fallbackCompleted: number): number {
  try {
    const raw = window.localStorage.getItem(`christmas_wonderland_${MAX_UNLOCKED_KEY}`);
    const parsed = raw ? Number(raw) : 1;
    const fromCompleted = Math.min(PUZZLE_LEVELS.length, Math.max(1, fallbackCompleted + 1));
    return Number.isFinite(parsed)
      ? Math.min(PUZZLE_LEVELS.length, Math.max(1, parsed, fromCompleted))
      : fromCompleted;
  } catch {
    return Math.min(PUZZLE_LEVELS.length, Math.max(1, fallbackCompleted + 1));
  }
}

function loadLevelStars(): Record<number, number> {
  try {
    const raw = window.localStorage.getItem(`christmas_wonderland_${STARS_KEY}`);
    return raw ? (JSON.parse(raw) as Record<number, number>) : {};
  } catch {
    return {};
  }
}

function savePuzzleProgress(maxUnlocked: number, starsMap: Record<number, number>): void {
  try {
    window.localStorage.setItem(
      `christmas_wonderland_${MAX_UNLOCKED_KEY}`,
      String(maxUnlocked),
    );
    window.localStorage.setItem(
      `christmas_wonderland_${STARS_KEY}`,
      JSON.stringify(starsMap),
    );
  } catch {
    // Ignore storage write errors
  }
}

function posKey(r: number, c: number): string {
  return `${r},${c}`;
}

export function PuzzleQuestScreen({
  settings,
  progress,
  onProgressUpdate,
  onAchievementsUnlocked,
  onExitToLobby,
  onToggleSound,
}: PuzzleQuestScreenProps) {
  const [maxUnlocked, setMaxUnlocked] = useState<number>(() =>
    loadMaxUnlockedLevel(progress.games['puzzle-quest'].levelsCompleted ?? 0),
  );
  const [starsByLevel, setStarsByLevel] = useState<Record<number, number>>(() =>
    loadLevelStars(),
  );
  const [levelIdx, setLevelIdx] = useState<number>(0);
  const [showLevelPicker, setShowLevelPicker] = useState(false);

  const level: LevelConfig = PUZZLE_LEVELS[levelIdx];

  const [board, setBoard] = useState<Array<Array<BoardTile | null>>>(() =>
    createBoard(PUZZLE_LEVELS[0]),
  );
  const [movesLeft, setMovesLeft] = useState<number>(PUZZLE_LEVELS[0].moves);
  const [score, setScore] = useState<number>(0);
  const [collected, setCollected] = useState<Record<PieceKind, number>>(() =>
    createEmptyClearedMap(),
  );
  const [selected, setSelected] = useState<CellPos | null>(null);
  const [clearingKeys, setClearingKeys] = useState<Set<string>>(() => new Set());
  const [invalidKeys, setInvalidKeys] = useState<Set<string>>(() => new Set());
  const [hintKeys, setHintKeys] = useState<Set<string>>(() => new Set());
  const [isBusy, setIsBusy] = useState(false);
  const [callout, setCallout] = useState<string | null>(null);
  const [summary, setSummary] = useState<PuzzleEndSummary | null>(null);

  const dragStartRef = useRef<{ pos: CellPos; x: number; y: number } | null>(null);
  const timersRef = useRef<number[]>([]);
  const sessionIdRef = useRef<string>(`puzzle-1-${Date.now()}`);
  const scoreRef = useRef(0);
  const collectedRef = useRef<Record<PieceKind, number>>(createEmptyClearedMap());
  const movesRef = useRef(PUZZLE_LEVELS[0].moves);
  const mountedRef = useRef(true);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      if (mountedRef.current) fn();
    }, ms);
    timersRef.current.push(id);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearTimers();
    };
  }, [clearTimers]);

  const startLevel = useCallback(
    (targetIndex: number) => {
      clearTimers();
      const targetLevel = PUZZLE_LEVELS[targetIndex];
      const freshBoard = createBoard(targetLevel);
      const freshCollected = createEmptyClearedMap();

      setLevelIdx(targetIndex);
      setShowLevelPicker(false);
      setBoard(freshBoard);
      setMovesLeft(targetLevel.moves);
      setScore(0);
      setCollected(freshCollected);
      setSelected(null);
      setClearingKeys(new Set());
      setInvalidKeys(new Set());
      setHintKeys(new Set());
      setIsBusy(false);
      setCallout(null);
      setSummary(null);

      sessionIdRef.current = `puzzle-${targetLevel.levelNumber}-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
      scoreRef.current = 0;
      collectedRef.current = freshCollected;
      movesRef.current = targetLevel.moves;
    },
    [clearTimers],
  );

  const areObjectivesMet = useCallback(
    (cfg: LevelConfig, curScore: number, curCollected: Record<PieceKind, number>) => {
      return cfg.objectives.every((obj) => {
        if (obj.type === 'score') return curScore >= obj.target;
        return curCollected[obj.piece] >= obj.target;
      });
    },
    [],
  );

  const finishLevel = useCallback(
    (won: boolean, finalScore: number, remainingMoves: number) => {
      setIsBusy(true);
      const prevBest = saveManager.getProgress().games['puzzle-quest'].bestScore;
      const bonusFromMoves = won ? remainingMoves * 2 : 0;
      const presentsEarned = won
        ? level.rewardPresents + bonusFromMoves
        : Math.max(4, Math.floor(finalScore / 280));

      let starsEarned = 0;
      if (won) {
        if (finalScore >= level.starThresholds[2]) starsEarned = 3;
        else if (finalScore >= level.starThresholds[1]) starsEarned = 2;
        else starsEarned = 1;
      }

      const prevStarsForLevel = starsByLevel[level.levelNumber] ?? 0;
      const isFirstCompletion = won && prevStarsForLevel === 0;

      if (won) {
        audioManager.playPuzzleWin();
        const nextStars = {
          ...starsByLevel,
          [level.levelNumber]: Math.max(prevStarsForLevel, starsEarned),
        };
        const nextUnlocked = Math.min(
          PUZZLE_LEVELS.length,
          Math.max(maxUnlocked, level.levelNumber + 1),
        );
        setStarsByLevel(nextStars);
        setMaxUnlocked(nextUnlocked);
        savePuzzleProgress(nextUnlocked, nextStars);
      } else {
        audioManager.playPuzzleFail();
      }

      const rewardRes = grantSessionRewards({
        sessionId: sessionIdRef.current,
        gameId: 'puzzle-quest',
        presentsEarned,
        score: finalScore,
        levelsCompletedDelta: isFirstCompletion ? 1 : 0,
      });
      onProgressUpdate(rewardRes.progress);
      if (rewardRes.newlyUnlockedAchievements.length > 0) {
        onAchievementsUnlocked?.(rewardRes.newlyUnlockedAchievements);
      }

      setSummary({
        won,
        levelNumber: level.levelNumber,
        levelTitle: level.title,
        score: finalScore,
        starsEarned,
        presentsEarned,
        bonusFromMoves,
        isNewBest: finalScore > prevBest,
        hasNextLevel: levelIdx < PUZZLE_LEVELS.length - 1,
        newlyUnlockedAchievements: rewardRes.newlyUnlockedAchievements,
      });
    },
    [level, levelIdx, maxUnlocked, onAchievementsUnlocked, onProgressUpdate, starsByLevel],
  );

  const runCascadeLoop = useCallback(
    (
      startingBoard: Array<Array<BoardTile | null>>,
      preferredPositions: CellPos[],
      comboStart: number,
      extraClear: CellPos[] = [],
      forceFirstStep = false,
    ) => {
      const groups = findMatchGroups(startingBoard, preferredPositions);

      if (groups.length === 0 && !forceFirstStep) {
        // Ensure board always has at least one valid move
        let playableBoard = startingBoard;
        if (!findValidMove(playableBoard)) {
          playableBoard = shuffleActiveTiles(playableBoard);
          setBoard(playableBoard);
          setCallout('Shuffling ornaments…');
          schedule(() => setCallout(null), 900);
        }

        const won = areObjectivesMet(level, scoreRef.current, collectedRef.current);
        if (won) {
          schedule(() => finishLevel(true, scoreRef.current, movesRef.current), 260);
        } else if (movesRef.current <= 0) {
          schedule(() => finishLevel(false, scoreRef.current, 0), 260);
        } else {
          setIsBusy(false);
        }
        return;
      }

      const res = resolveMatchGroups(startingBoard, groups, comboStart, extraClear);
      const clearedSet = new Set(res.clearedCells.map((c) => posKey(c.row, c.col)));
      setClearingKeys(clearedSet);

      if (res.triggeredSpecials.length > 0 || res.specialSpawns.length > 0) {
        audioManager.playPuzzleSpecial();
        const label = res.specialSpawns.some((s) => s.special === 'color-star')
          ? 'Colour Star created!'
          : res.specialSpawns.some((s) => s.special === 'bomb')
            ? 'Area Burst created!'
            : res.triggeredSpecials.length > 0
              ? 'Special blast!'
              : 'Line Clearer created!';
        setCallout(label);
      } else {
        audioManager.playPuzzleMatch(comboStart);
        if (comboStart >= 2) {
          setCallout(`Combo ×${comboStart}`);
        }
      }

      audioManager.triggerHaptic(settings.vibrationEnabled, comboStart >= 2 ? 18 : 10);

      // Update live score & objective totals
      const nextScore = scoreRef.current + res.scoreGain;
      scoreRef.current = nextScore;
      setScore(nextScore);

      const nextCollected: Record<PieceKind, number> = { ...collectedRef.current };
      (Object.keys(res.clearedByKind) as PieceKind[]).forEach((k) => {
        nextCollected[k] += res.clearedByKind[k];
      });
      collectedRef.current = nextCollected;
      setCollected(nextCollected);

      schedule(() => {
        const refilled = applyClearAndGravity(startingBoard, res);
        setClearingKeys(new Set());
        setBoard(refilled);

        schedule(() => {
          runCascadeLoop(refilled, [], comboStart + 1);
        }, 210);
      }, 220);
    },
    [areObjectivesMet, finishLevel, level, schedule, settings.vibrationEnabled],
  );

  const attemptSwap = useCallback(
    (a: CellPos, b: CellPos) => {
      if (isBusy || summary) return;
      if (!isAdjacent(a, b)) return;

      const tileA = board[a.row]?.[a.col];
      const tileB = board[b.row]?.[b.col];
      if (!tileA?.active || !tileB?.active) return;

      setSelected(null);
      setHintKeys(new Set());
      setIsBusy(true);
      setCallout(null);
      audioManager.playPuzzleSwap();

      const swapped = cloneBoard(board);
      swapped[a.row][a.col] = tileB;
      swapped[b.row][b.col] = tileA;

      // Special Colour Star combos work with any adjacent tile!
      if (tileA.special === 'color-star' || tileB.special === 'color-star') {
        setBoard(swapped);
        const nextMoves = Math.max(0, movesRef.current - 1);
        movesRef.current = nextMoves;
        setMovesLeft(nextMoves);

        let extraCells: CellPos[];
        if (tileA.special === 'color-star' && tileB.special === 'color-star') {
          extraCells = collectAllActiveCells(swapped);
          setCallout('Wonderland Board Clear!');
        } else {
          const targetKind =
            tileA.special === 'color-star' ? tileB.kind : tileA.kind;
          extraCells = [
            ...collectColorCells(swapped, targetKind),
            a,
            b,
          ];
          setCallout('Colour Star Clear!');
        }

        audioManager.playPuzzleSpecial();
        schedule(() => {
          runCascadeLoop(swapped, [], 1, extraCells, true);
        }, 140);
        return;
      }

      const matches = findMatchGroups(swapped, [a, b]);
      if (matches.length === 0) {
        // Invalid swap — bounce back cleanly without consuming a move
        audioManager.playPuzzleInvalid();
        setBoard(swapped);
        setInvalidKeys(new Set([posKey(a.row, a.col), posKey(b.row, b.col)]));
        schedule(() => {
          setBoard(board);
          setInvalidKeys(new Set());
          setIsBusy(false);
        }, 230);
        return;
      }

      setBoard(swapped);
      const nextMoves = Math.max(0, movesRef.current - 1);
      movesRef.current = nextMoves;
      setMovesLeft(nextMoves);

      schedule(() => {
        runCascadeLoop(swapped, [a, b], 1);
      }, 150);
    },
    [board, isBusy, runCascadeLoop, schedule, summary],
  );

  const handleTilePointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    pos: CellPos,
  ) => {
    if (isBusy || summary) return;
    dragStartRef.current = { pos, x: e.clientX, y: e.clientY };

    if (!selected) {
      setSelected(pos);
      return;
    }

    if (selected.row === pos.row && selected.col === pos.col) {
      setSelected(null);
      return;
    }

    if (isAdjacent(selected, pos)) {
      attemptSwap(selected, pos);
    } else {
      setSelected(pos);
    }
  };

  const handleTilePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const start = dragStartRef.current;
    if (!start || isBusy || summary) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) > 22 || Math.abs(dy) > 22) {
      dragStartRef.current = null;
      const target: CellPos =
        Math.abs(dx) > Math.abs(dy)
          ? { row: start.pos.row, col: start.pos.col + (dx > 0 ? 1 : -1) }
          : { row: start.pos.row + (dy > 0 ? 1 : -1), col: start.pos.col };
      if (
        target.row >= 0 &&
        target.row < level.rows &&
        target.col >= 0 &&
        target.col < level.cols
      ) {
        attemptSwap(start.pos, target);
      }
    }
  };

  const handlePointerUp = () => {
    dragStartRef.current = null;
  };

  const handleHint = () => {
    if (isBusy || summary) return;
    audioManager.playClick();
    const move = findValidMove(board);
    if (move) {
      setHintKeys(new Set([posKey(move[0].row, move[0].col), posKey(move[1].row, move[1].col)]));
      schedule(() => setHintKeys(new Set()), 2200);
    } else {
      setBoard(shuffleActiveTiles(board));
      setCallout('Shuffling ornaments…');
      schedule(() => setCallout(null), 900);
    }
  };

  const isSoundOn = settings.musicEnabled || settings.sfxEnabled;

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col overflow-y-auto cw-scroll safe-top safe-bottom"
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      {/* Cozy dark backdrop scrim so wooden board shines over snowy Phaser village */}
      <div
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background:
            'linear-gradient(180deg, rgba(10, 23, 38, 0.86) 0%, rgba(14, 45, 36, 0.72) 52%, rgba(10, 23, 38, 0.90) 100%)',
        }}
      />

      {/* Compact Top Bar */}
      <header className="mx-auto flex w-full max-w-4xl items-center justify-between gap-2 px-4 pt-1 pb-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-[#F4C152]">
            <span>Level {level.levelNumber}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate text-[#E2E8F0]">{level.title}</span>
          </div>
          <h1 className="font-display text-lg sm:text-xl font-bold leading-tight text-[#F8FAFC] truncate">
            Christmas Puzzle Quest
          </h1>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              audioManager.playClick();
              setShowLevelPicker(true);
            }}
            aria-label="Choose level"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#F8FAFC]/18 bg-[#0A1726]/80 px-3 text-xs font-semibold text-[#F8FAFC] transition-colors hover:bg-[#112438] cursor-pointer"
          >
            <Grid3X3 className="h-4 w-4 text-[#F4C152]" aria-hidden="true" />
            <span className="hidden sm:inline">Levels</span>
          </button>

          <button
            type="button"
            onClick={handleHint}
            aria-label="Show hint"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#F8FAFC]/18 bg-[#0A1726]/80 px-3 text-xs font-semibold text-[#F8FAFC] transition-colors hover:bg-[#112438] cursor-pointer"
          >
            <Lightbulb className="h-4 w-4 text-[#F4C152]" aria-hidden="true" />
            <span className="hidden sm:inline">Hint</span>
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={isSoundOn ? 'Mute audio' : 'Unmute audio'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#F8FAFC]/18 bg-[#0A1726]/80 text-[#F8FAFC] transition-colors hover:bg-[#112438] cursor-pointer"
          >
            {isSoundOn ? (
              <Volume2 className="h-4 w-4 text-[#F4C152]" aria-hidden="true" />
            ) : (
              <VolumeX className="h-4 w-4 text-[#94A3B8]" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onExitToLobby}
            className="inline-flex h-10 items-center justify-center rounded-xl border border-[#F8FAFC]/18 bg-[#0A1726]/80 px-3.5 text-xs font-semibold text-[#F8FAFC] transition-colors hover:bg-[#112438] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Lobby
          </button>
        </div>
      </header>

      {/* Main Board & HUD Container */}
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center gap-3 px-3 pb-4">
        {/* Moves, Score & Objectives Bar */}
        <div className="flex w-full max-w-[540px] flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#F8FAFC]/14 bg-[#0A1726]/85 px-4 py-2.5 backdrop-blur-md">
          <div className="flex items-center gap-4 tabular-nums">
            <div>
              <p className="text-[11px] text-[#94A3B8]">Moves</p>
              <p
                className={`text-xl font-bold leading-none ${
                  movesLeft <= 5 ? 'text-[#FCA5A5]' : 'text-[#F4C152]'
                }`}
              >
                {movesLeft}
              </p>
            </div>
            <div className="h-7 w-px bg-[#F8FAFC]/12" aria-hidden="true" />
            <div>
              <p className="text-[11px] text-[#94A3B8]">Score</p>
              <p className="text-xl font-bold leading-none text-[#F8FAFC]">
                {score.toLocaleString()}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {level.objectives.map((obj, idx) => {
              if (obj.type === 'score') {
                const done = score >= obj.target;
                return (
                  <div
                    key={`score-${idx}`}
                    className="flex items-center gap-1.5 text-xs font-semibold tabular-nums"
                  >
                    {done ? (
                      <Check className="h-4 w-4 text-[#4ADE80]" aria-hidden="true" />
                    ) : (
                      <Star className="h-4 w-4 text-[#F4C152]" aria-hidden="true" />
                    )}
                    <span className={done ? 'text-[#4ADE80]' : 'text-[#E2E8F0]'}>
                      {obj.target.toLocaleString()} pts
                    </span>
                  </div>
                );
              }
              const cur = collected[obj.piece];
              const rem = Math.max(0, obj.target - cur);
              const done = rem === 0;
              return (
                <div
                  key={`${obj.piece}-${idx}`}
                  title={PIECE_LABELS[obj.piece]}
                  className="flex items-center gap-1.5 text-xs font-semibold tabular-nums"
                >
                  <span className="h-6 w-6 shrink-0">
                    <PieceArtwork kind={obj.piece} />
                  </span>
                  {done ? (
                    <Check className="h-4 w-4 text-[#4ADE80]" aria-hidden="true" />
                  ) : (
                    <span className="text-[#F8FAFC]">{rem}</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Transient combo/special callout */}
        <div className="flex h-6 items-center justify-center">
          {callout ? (
            <span className="animate-scale-in text-sm font-semibold text-[#F4C152] drop-shadow">
              {callout}
            </span>
          ) : (
            <span className="text-xs text-[#CBD5E1]/75">
              Tap or swipe adjacent pieces to match 3 or more
            </span>
          )}
        </div>

        {/* Responsive Wooden Puzzle Board */}
        <div
          className="relative w-full max-w-[540px] rounded-2xl border-2 border-[#8B5A2B]/80 bg-gradient-to-b from-[#3E2716] to-[#28180E] p-2 sm:p-3 shadow-[0_18px_48px_rgba(4,10,20,0.65)] select-none touch-none"
          style={{ maxWidth: 'min(94vw, 520px, calc(100vh - 230px))' }}
        >
          <div
            className="grid gap-1 sm:gap-1.5"
            style={{
              gridTemplateColumns: `repeat(${level.cols}, minmax(0, 1fr))`,
            }}
          >
            {board.map((row, r) =>
              row.map((tile, c) => {
                if (!tile || !tile.active) {
                  return <div key={`empty-${r}-${c}`} className="aspect-square" />;
                }

                const key = posKey(r, c);
                const isSelected = selected?.row === r && selected?.col === c;
                const isClearing = clearingKeys.has(key);
                const isInvalid = invalidKeys.has(key);
                const isHint = hintKeys.has(key);

                return (
                  <button
                    key={tile.id}
                    type="button"
                    aria-label={`${PIECE_LABELS[tile.kind]}${
                      tile.special !== 'none' ? ` (${tile.special})` : ''
                    } row ${r + 1} column ${c + 1}`}
                    onPointerDown={(e) => handleTilePointerDown(e, { row: r, col: c })}
                    onPointerMove={handleTilePointerMove}
                    className={`relative aspect-square rounded-xl p-0.5 sm:p-1 transition-transform duration-150 ease-out cursor-pointer ${
                      isSelected
                        ? 'scale-105 bg-[#F4C152]/25 ring-2 ring-[#F4C152] z-10'
                        : isHint
                          ? 'scale-105 bg-[#8ECAE6]/25 ring-2 ring-[#8ECAE6] z-10'
                          : isInvalid
                            ? 'bg-[#C82832]/35 ring-2 ring-[#FCA5A5]'
                            : 'bg-[#0A1726]/42 hover:bg-[#112438]/65'
                    } ${isClearing ? 'scale-50 opacity-0' : 'scale-100 opacity-100'}`}
                  >
                    <PieceArtwork kind={tile.kind} special={tile.special} />
                  </button>
                );
              }),
            )}
          </div>
        </div>

        {/* Quiet bottom utility */}
        <div className="flex items-center gap-4 text-xs text-[#CBD5E1]/85">
          <button
            type="button"
            onClick={() => startLevel(levelIdx)}
            className="inline-flex items-center gap-1.5 font-medium transition-colors hover:text-[#F4C152] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Restart Level
          </button>
          <span aria-hidden="true" className="text-[#64748B]">
            ·
          </span>
          <span>4-match = line · 5-match = colour star · T/L = area burst</span>
        </div>
      </main>

      {/* Level Picker Modal */}
      {showLevelPicker ? (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#040B14]/78 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="level-picker-title"
          onClick={() => setShowLevelPicker(false)}
        >
          <div
            className="animate-scale-in max-h-[85vh] w-full max-w-lg overflow-y-auto cw-scroll rounded-2xl border border-[#F8FAFC]/18 bg-[#0D1E31] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2
              id="level-picker-title"
              className="font-display text-2xl font-bold text-[#F8FAFC]"
            >
              Choose Level
            </h2>
            <p className="mt-1 text-xs text-[#CBD5E1]">
              Complete levels to unlock deeper village puzzles and earn 3 stars.
            </p>
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {PUZZLE_LEVELS.map((lv, idx) => {
                const unlocked = lv.levelNumber <= maxUnlocked;
                const earned = starsByLevel[lv.levelNumber] ?? 0;
                const isCurrent = idx === levelIdx;

                return (
                  <button
                    key={lv.levelNumber}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => startLevel(idx)}
                    className={`flex flex-col items-center justify-center rounded-xl border p-3 text-center transition-colors ${
                      !unlocked
                        ? 'cursor-not-allowed border-[#F8FAFC]/8 bg-[#0A1726]/45 opacity-45'
                        : isCurrent
                          ? 'border-[#F4C152] bg-[#F4C152]/16 cursor-pointer'
                          : 'border-[#F8FAFC]/15 bg-[#0A1726]/80 hover:border-[#F4C152]/55 cursor-pointer'
                    }`}
                  >
                    <span className="font-display text-lg font-bold text-[#F8FAFC] tabular-nums">
                      {lv.levelNumber}
                    </span>
                    <span className="mt-0.5 text-[10px] text-[#CBD5E1] line-clamp-1">
                      {lv.title}
                    </span>
                    <div className="mt-1.5 flex items-center gap-0.5">
                      {[1, 2, 3].map((n) => (
                        <Star
                          key={n}
                          className={`h-3 w-3 ${
                            n <= earned
                              ? 'fill-[#F4C152] text-[#F4C152]'
                              : 'text-[#475569]'
                          }`}
                          aria-hidden="true"
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setShowLevelPicker(false)}
                className="inline-flex min-h-[40px] items-center rounded-lg border border-[#F8FAFC]/20 px-5 text-xs font-semibold text-[#CBD5E1] hover:text-[#F8FAFC] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* End-of-Level Modal */}
      {summary ? (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#040B14]/78 p-4 backdrop-blur-sm">
          <div className="animate-scale-in max-h-[90vh] w-full max-w-md overflow-y-auto cw-scroll rounded-2xl border border-[#F8FAFC]/18 bg-[#0D1E31] p-6 text-center shadow-2xl">
            <p className="text-xs font-medium text-[#F4C152]">
              {summary.won ? `Level ${summary.levelNumber} Complete` : 'Out of Moves'}
            </p>
            <h2 className="mt-1.5 font-display text-3xl font-bold text-[#F8FAFC]">
              {summary.won ? summary.levelTitle : 'So Close!'}
            </h2>

            {summary.won ? (
              <div className="mt-4 flex items-center justify-center gap-2">
                {[1, 2, 3].map((n) => (
                  <Star
                    key={n}
                    className={`h-9 w-9 ${
                      n <= summary.starsEarned
                        ? 'fill-[#F4C152] text-[#F4C152] drop-shadow-[0_0_8px_rgba(244,193,82,0.6)]'
                        : 'text-[#334155]'
                    }`}
                    aria-hidden="true"
                  />
                ))}
              </div>
            ) : null}

            <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-[#F8FAFC]/10 bg-[#0A1726]/78 p-3.5 tabular-nums">
              <div>
                <p className="text-[11px] text-[#94A3B8]">Score</p>
                <p className="mt-0.5 text-lg font-bold text-[#F8FAFC]">
                  {summary.score.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#94A3B8]">Presents Earned</p>
                <p className="mt-0.5 inline-flex items-center gap-1 text-lg font-bold text-[#F4C152]">
                  <Gift className="h-4 w-4" aria-hidden="true" />+{summary.presentsEarned}
                </p>
              </div>
            </div>

            {summary.bonusFromMoves > 0 ? (
              <p className="mt-2.5 text-xs text-[#CBD5E1] tabular-nums">
                Includes +{summary.bonusFromMoves} bonus presents from remaining moves.
              </p>
            ) : null}

            {summary.newlyUnlockedAchievements.length > 0 ? (
              <div className="mt-4 rounded-xl border border-[#F4C152]/35 bg-[#F4C152]/10 p-3 text-left">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-[#F4C152]">
                  <Award className="h-4 w-4" aria-hidden="true" />
                  Achievement Unlocked
                </p>
                <ul className="mt-1.5 space-y-1 text-xs text-[#F5EEDD]">
                  {summary.newlyUnlockedAchievements.map((id) => {
                    const def = ACHIEVEMENTS.find((a) => a.id === id);
                    return (
                      <li key={id}>
                        <strong>{def?.name ?? id}</strong>
                        {def ? ` (+${def.rewardPresents} presents)` : ''}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}

            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
              {summary.won && summary.hasNextLevel ? (
                <button
                  type="button"
                  onClick={() => startLevel(levelIdx + 1)}
                  className="inline-flex min-h-[46px] items-center justify-center rounded-xl bg-[#C82832] px-6 text-sm font-semibold text-[#F8FAFC] transition-colors hover:bg-[#DC353F] cursor-pointer"
                >
                  Next Level
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => startLevel(levelIdx)}
                className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl bg-[#F4C152] px-5 text-sm font-semibold text-[#0A1726] transition-colors hover:bg-[#FDE68A] cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                {summary.won ? 'Replay' : 'Retry'}
              </button>
              <button
                type="button"
                onClick={onExitToLobby}
                className="inline-flex min-h-[46px] items-center justify-center rounded-xl border border-[#F8FAFC]/20 px-5 text-sm font-semibold text-[#CBD5E1] transition-colors hover:text-[#F8FAFC] cursor-pointer"
              >
                Return to Lobby
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

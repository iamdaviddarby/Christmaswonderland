import { ALL_PIECE_KINDS } from '@/src/games/puzzle-quest/levels';
import type {
  BoardTile,
  CellPos,
  LevelConfig,
  MatchGroup,
  PieceKind,
  ResolutionResult,
  SpecialKind,
} from '@/src/games/puzzle-quest/types';

let tileIdCounter = 1;

export function nextTileId(): number {
  return tileIdCounter++;
}

function randomPiece(exclude: PieceKind[] = []): PieceKind {
  const pool =
    exclude.length > 0
      ? ALL_PIECE_KINDS.filter((k) => !exclude.includes(k))
      : ALL_PIECE_KINDS;
  const pickFrom = pool.length > 0 ? pool : ALL_PIECE_KINDS;
  return pickFrom[Math.floor(Math.random() * pickFrom.length)];
}

export function createEmptyClearedMap(): Record<PieceKind, number> {
  return {
    'red-ornament': 0,
    'green-ornament': 0,
    snowflake: 0,
    star: 0,
    'candy-cane': 0,
    present: 0,
  };
}

export function isAdjacent(a: CellPos, b: CellPos): boolean {
  return Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;
}

export function cloneBoard(board: Array<Array<BoardTile | null>>): Array<Array<BoardTile | null>> {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

export function createBoard(level: LevelConfig): Array<Array<BoardTile | null>> {
  const cutoutSet = new Set(level.cutouts.map((c) => `${c.row},${c.col}`));

  for (let attempt = 0; attempt < 25; attempt++) {
    const board: Array<Array<BoardTile | null>> = [];
    for (let r = 0; r < level.rows; r++) {
      const row: Array<BoardTile | null> = [];
      for (let c = 0; c < level.cols; c++) {
        if (cutoutSet.has(`${r},${c}`)) {
          row.push({ id: nextTileId(), kind: 'red-ornament', special: 'none', active: false });
          continue;
        }
        const exclude: PieceKind[] = [];
        if (c >= 2) {
          const a = row[c - 1];
          const b = row[c - 2];
          if (a?.active && b?.active && a.kind === b.kind) {
            exclude.push(a.kind);
          }
        }
        if (r >= 2) {
          const a = board[r - 1][c];
          const b = board[r - 2][c];
          if (a?.active && b?.active && a.kind === b.kind) {
            exclude.push(a.kind);
          }
        }
        row.push({
          id: nextTileId(),
          kind: randomPiece(exclude),
          special: 'none',
          active: true,
        });
      }
      board.push(row);
    }

    if (findValidMove(board)) {
      return board;
    }
  }

  // Fallback simple board if random loop ever exhausted
  return Array.from({ length: level.rows }, (_, r) =>
    Array.from({ length: level.cols }, (_, c) => ({
      id: nextTileId(),
      kind: ALL_PIECE_KINDS[(r * 3 + c) % ALL_PIECE_KINDS.length],
      special: 'none',
      active: !cutoutSet.has(`${r},${c}`),
    })),
  );
}

interface RawRun {
  orientation: 'h' | 'v';
  kind: PieceKind;
  cells: CellPos[];
}

export function findMatchGroups(
  board: Array<Array<BoardTile | null>>,
  preferredPositions: CellPos[] = [],
): MatchGroup[] {
  const rows = board.length;
  const cols = board[0]?.length ?? 0;
  const runs: RawRun[] = [];

  // Horizontal runs
  for (let r = 0; r < rows; r++) {
    let c = 0;
    while (c < cols) {
      const tile = board[r][c];
      if (!tile || !tile.active || tile.special === 'color-star') {
        c++;
        continue;
      }
      let end = c + 1;
      while (
        end < cols &&
        board[r][end]?.active &&
        board[r][end]?.special !== 'color-star' &&
        board[r][end]?.kind === tile.kind
      ) {
        end++;
      }
      if (end - c >= 3) {
        const cells: CellPos[] = [];
        for (let k = c; k < end; k++) cells.push({ row: r, col: k });
        runs.push({ orientation: 'h', kind: tile.kind, cells });
      }
      c = end;
    }
  }

  // Vertical runs
  for (let c = 0; c < cols; c++) {
    let r = 0;
    while (r < rows) {
      const tile = board[r][c];
      if (!tile || !tile.active || tile.special === 'color-star') {
        r++;
        continue;
      }
      let end = r + 1;
      while (
        end < rows &&
        board[end][c]?.active &&
        board[end][c]?.special !== 'color-star' &&
        board[end][c]?.kind === tile.kind
      ) {
        end++;
      }
      if (end - r >= 3) {
        const cells: CellPos[] = [];
        for (let k = r; k < end; k++) cells.push({ row: k, col: c });
        runs.push({ orientation: 'v', kind: tile.kind, cells });
      }
      r = end;
    }
  }

  if (runs.length === 0) {
    return [];
  }

  // Merge intersecting runs of the same kind so T/L shapes yield bombs!
  const visited = new Array(runs.length).fill(false);
  const groups: MatchGroup[] = [];

  const shareCell = (a: RawRun, b: RawRun) =>
    a.kind === b.kind &&
    a.cells.some((ca) => b.cells.some((cb) => ca.row === cb.row && ca.col === cb.col));

  for (let i = 0; i < runs.length; i++) {
    if (visited[i]) continue;
    const queue = [i];
    visited[i] = true;
    const component: RawRun[] = [];

    while (queue.length > 0) {
      const idx = queue.pop()!;
      component.push(runs[idx]);
      for (let j = 0; j < runs.length; j++) {
        if (!visited[j] && shareCell(runs[idx], runs[j])) {
          visited[j] = true;
          queue.push(j);
        }
      }
    }

    const cellMap = new Map<string, CellPos>();
    let hasH = false;
    let hasV = false;
    let maxRunLen = 0;
    let mainOrientation: 'h' | 'v' = 'h';

    for (const run of component) {
      if (run.orientation === 'h') hasH = true;
      else hasV = true;
      if (run.cells.length > maxRunLen) {
        maxRunLen = run.cells.length;
        mainOrientation = run.orientation;
      }
      for (const cell of run.cells) {
        cellMap.set(`${cell.row},${cell.col}`, cell);
      }
    }

    const cells = Array.from(cellMap.values());
    let spawnSpecial: SpecialKind = 'none';
    if (maxRunLen >= 5) {
      spawnSpecial = 'color-star';
    } else if (hasH && hasV) {
      spawnSpecial = 'bomb';
    } else if (maxRunLen === 4) {
      spawnSpecial = mainOrientation === 'h' ? 'line-h' : 'line-v';
    }

    // Prefer spawning the special piece at the player's last swapped position
    let spawnAt = cells[Math.floor(cells.length / 2)];
    for (const pref of preferredPositions) {
      if (cells.some((c) => c.row === pref.row && c.col === pref.col)) {
        spawnAt = pref;
        break;
      }
    }

    groups.push({
      cells,
      kind: component[0].kind,
      spawnSpecial,
      spawnAt,
    });
  }

  return groups;
}

export function resolveMatchGroups(
  board: Array<Array<BoardTile | null>>,
  groups: MatchGroup[],
  comboLevel: number,
  extraCellsToClear: CellPos[] = [],
): ResolutionResult {
  const rows = board.length;
  const cols = board[0]?.length ?? 0;

  const toClear = new Map<string, CellPos>();
  const specialQueue: Array<{ pos: CellPos; special: SpecialKind }> = [];
  const specialHandled = new Set<string>();
  const triggeredSpecials: Array<{ pos: CellPos; special: SpecialKind }> = [];

  const enqueueCell = (r: number, c: number) => {
    if (r < 0 || r >= rows || c < 0 || c >= cols) return;
    const tile = board[r][c];
    if (!tile || !tile.active) return;
    const key = `${r},${c}`;
    if (!toClear.has(key)) {
      toClear.set(key, { row: r, col: c });
      if (tile.special !== 'none' && !specialHandled.has(key)) {
        specialHandled.add(key);
        specialQueue.push({ pos: { row: r, col: c }, special: tile.special });
      }
    }
  };

  for (const g of groups) {
    for (const c of g.cells) {
      enqueueCell(c.row, c.col);
    }
  }
  for (const c of extraCellsToClear) {
    enqueueCell(c.row, c.col);
  }

  // Trigger chained special pieces
  while (specialQueue.length > 0) {
    const item = specialQueue.shift()!;
    triggeredSpecials.push(item);

    if (item.special === 'line-h') {
      for (let col = 0; col < cols; col++) {
        enqueueCell(item.pos.row, col);
      }
    } else if (item.special === 'line-v') {
      for (let row = 0; row < rows; row++) {
        enqueueCell(row, item.pos.col);
      }
    } else if (item.special === 'bomb') {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          enqueueCell(item.pos.row + dr, item.pos.col + dc);
        }
      }
    }
  }

  const specialSpawns = groups
    .filter((g) => g.spawnSpecial !== 'none')
    .map((g) => ({ pos: g.spawnAt, kind: g.kind, special: g.spawnSpecial }));

  const clearedByKind = createEmptyClearedMap();
  const clearedCells = Array.from(toClear.values());
  for (const pos of clearedCells) {
    const tile = board[pos.row][pos.col];
    if (tile && tile.active) {
      clearedByKind[tile.kind] += 1;
    }
  }

  const baseScore =
    clearedCells.length * 45 +
    triggeredSpecials.length * 120 +
    specialSpawns.length * 90;
  const scoreGain = Math.round(baseScore * (1 + (comboLevel - 1) * 0.45));

  return {
    clearedCells,
    specialSpawns,
    clearedByKind,
    triggeredSpecials,
    scoreGain,
  };
}

export function applyClearAndGravity(
  board: Array<Array<BoardTile | null>>,
  result: ResolutionResult,
): Array<Array<BoardTile | null>> {
  const next = cloneBoard(board);
  const rows = next.length;
  const cols = next[0]?.length ?? 0;

  for (const pos of result.clearedCells) {
    const tile = next[pos.row][pos.col];
    if (tile && tile.active) {
      next[pos.row][pos.col] = null;
    }
  }

  // Spawn newly created special tiles in-place before dropping
  for (const sp of result.specialSpawns) {
    next[sp.pos.row][sp.pos.col] = {
      id: nextTileId(),
      kind: sp.kind,
      special: sp.special,
      active: true,
    };
  }

  // Collapse each column downward past inactive cutouts
  for (let c = 0; c < cols; c++) {
    const writeRows: number[] = [];
    const surviving: BoardTile[] = [];

    for (let r = rows - 1; r >= 0; r--) {
      const tile = next[r][c];
      if (tile && !tile.active) {
        continue;
      }
      writeRows.push(r);
      if (tile && tile.active) {
        surviving.push(tile);
      }
    }

    for (let i = 0; i < writeRows.length; i++) {
      const targetRow = writeRows[i];
      if (i < surviving.length) {
        next[targetRow][c] = surviving[i];
      } else {
        next[targetRow][c] = {
          id: nextTileId(),
          kind: randomPiece(),
          special: 'none',
          active: true,
        };
      }
    }
  }

  return next;
}

export function collectColorCells(
  board: Array<Array<BoardTile | null>>,
  targetKind: PieceKind,
): CellPos[] {
  const cells: CellPos[] = [];
  for (let r = 0; r < board.length; r++) {
    for (let c = 0; c < (board[r]?.length ?? 0); c++) {
      const tile = board[r][c];
      if (tile && tile.active && tile.kind === targetKind) {
        cells.push({ row: r, col: c });
      }
    }
  }
  return cells;
}

export function collectAllActiveCells(board: Array<Array<BoardTile | null>>): CellPos[] {
  const cells: CellPos[] = [];
  for (let r = 0; r < board.length; r++) {
    for (let c = 0; c < (board[r]?.length ?? 0); c++) {
      const tile = board[r][c];
      if (tile && tile.active) {
        cells.push({ row: r, col: c });
      }
    }
  }
  return cells;
}

export function findValidMove(
  board: Array<Array<BoardTile | null>>,
): [CellPos, CellPos] | null {
  const rows = board.length;
  const cols = board[0]?.length ?? 0;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = board[r][c];
      if (!a || !a.active) continue;

      const neighbors: CellPos[] = [
        { row: r, col: c + 1 },
        { row: r + 1, col: c },
      ];

      for (const n of neighbors) {
        if (n.row >= rows || n.col >= cols) continue;
        const b = board[n.row][n.col];
        if (!b || !b.active) continue;

        if (a.special === 'color-star' || b.special === 'color-star') {
          return [{ row: r, col: c }, n];
        }

        const test = cloneBoard(board);
        test[r][c] = b;
        test[n.row][n.col] = a;
        if (findMatchGroups(test).length > 0) {
          return [{ row: r, col: c }, n];
        }
      }
    }
  }

  return null;
}

export function shuffleActiveTiles(
  board: Array<Array<BoardTile | null>>,
): Array<Array<BoardTile | null>> {
  const next = cloneBoard(board);
  const coords: CellPos[] = [];
  const kinds: PieceKind[] = [];

  for (let r = 0; r < next.length; r++) {
    for (let c = 0; c < (next[r]?.length ?? 0); c++) {
      const tile = next[r][c];
      if (tile && tile.active && tile.special === 'none') {
        coords.push({ row: r, col: c });
        kinds.push(tile.kind);
      }
    }
  }

  for (let i = kinds.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
  }

  coords.forEach((pos, idx) => {
    const tile = next[pos.row][pos.col];
    if (tile) {
      tile.kind = kinds[idx];
    }
  });

  return next;
}

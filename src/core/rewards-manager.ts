import { ACHIEVEMENTS, COSMETICS, evaluateAchievementProgress } from '@/src/systems/achievements';
import { saveManager } from '@/src/core/save-manager';
import type { GameId, PlayerProgress } from '@/src/types/game';

const claimedRewardIds = new Set<string>();

/**
 * Shared reward & currency service.
 * Deduplicates session reward IDs so replays/double-events cannot double-grant presents.
 */
export function grantSessionRewards(params: {
  sessionId: string;
  gameId: GameId;
  presentsEarned: number;
  score: number;
  levelsCompletedDelta?: number;
  bestDistance?: number;
  bestDeliveries?: number;
  bestEliminations?: number;
}): { progress: PlayerProgress; newlyUnlockedAchievements: string[] } {
  if (claimedRewardIds.has(params.sessionId)) {
    return {
      progress: saveManager.getProgress(),
      newlyUnlockedAchievements: [],
    };
  }
  claimedRewardIds.add(params.sessionId);

  const safePresents = Math.max(0, Math.floor(params.presentsEarned));
  const safeScore = Math.max(0, Math.floor(params.score));
  const newlyUnlocked: string[] = [];

  const updated = saveManager.updateProgress((current) => {
    const prevGame = current.games[params.gameId];
    const nextGame = {
      ...prevGame,
      gamesPlayed: prevGame.gamesPlayed + 1,
      bestScore: Math.max(prevGame.bestScore, safeScore),
      levelsCompleted:
        (prevGame.levelsCompleted ?? 0) + Math.max(0, params.levelsCompletedDelta ?? 0),
      bestDistance: Math.max(prevGame.bestDistance ?? 0, params.bestDistance ?? 0),
      bestDeliveries: Math.max(prevGame.bestDeliveries ?? 0, params.bestDeliveries ?? 0),
      bestEliminations: Math.max(prevGame.bestEliminations ?? 0, params.bestEliminations ?? 0),
    };

    const next: PlayerProgress = {
      ...current,
      totalPresents: current.totalPresents + safePresents,
      totalGamesPlayed: current.totalGamesPlayed + 1,
      levelsCompleted: current.levelsCompleted + Math.max(0, params.levelsCompletedDelta ?? 0),
      games: {
        ...current.games,
        [params.gameId]: nextGame,
      },
    };

    let bonusPresents = 0;
    for (const ach of ACHIEVEMENTS) {
      if (!next.unlockedAchievements.includes(ach.id)) {
        const evalResult = evaluateAchievementProgress(ach.id, next);
        if (evalResult.unlocked) {
          next.unlockedAchievements.push(ach.id);
          bonusPresents += ach.rewardPresents;
          newlyUnlocked.push(ach.id);
        }
      }
    }

    if (bonusPresents > 0) {
      next.totalPresents += bonusPresents;
    }

    return next;
  });

  return { progress: updated, newlyUnlockedAchievements: newlyUnlocked };
}

export interface CosmeticActionResult {
  ok: boolean;
  progress: PlayerProgress;
  reason?: 'not-found' | 'already-owned' | 'insufficient-presents' | 'not-owned';
}

/**
 * Unlocks and immediately equips a cosmetic item using the shared present balance.
 */
export function purchaseCosmetic(cosmeticId: string): CosmeticActionResult {
  const item = COSMETICS.find((c) => c.id === cosmeticId);
  if (!item) {
    return { ok: false, progress: saveManager.getProgress(), reason: 'not-found' };
  }

  const current = saveManager.getProgress();
  if (current.unlockedCosmetics.includes(item.id)) {
    return { ok: false, progress: current, reason: 'already-owned' };
  }

  if (current.totalPresents < item.costPresents) {
    return { ok: false, progress: current, reason: 'insufficient-presents' };
  }

  const updated = saveManager.updateProgress((prev) => ({
    ...prev,
    totalPresents: Math.max(0, prev.totalPresents - item.costPresents),
    unlockedCosmetics: Array.from(new Set([...prev.unlockedCosmetics, item.id])),
    equippedCosmetics: {
      ...prev.equippedCosmetics,
      [item.slot]: item.id,
    },
  }));

  return { ok: true, progress: updated };
}

/**
 * Equips an already-owned cosmetic item in its matching slot.
 */
export function equipCosmetic(cosmeticId: string): CosmeticActionResult {
  const item = COSMETICS.find((c) => c.id === cosmeticId);
  if (!item) {
    return { ok: false, progress: saveManager.getProgress(), reason: 'not-found' };
  }

  const current = saveManager.getProgress();
  if (!current.unlockedCosmetics.includes(item.id)) {
    return { ok: false, progress: current, reason: 'not-owned' };
  }

  const updated = saveManager.updateProgress((prev) => ({
    ...prev,
    equippedCosmetics: {
      ...prev.equippedCosmetics,
      [item.slot]: item.id,
    },
  }));

  return { ok: true, progress: updated };
}

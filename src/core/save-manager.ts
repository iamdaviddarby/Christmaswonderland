import { createDefaultSaveData, sanitizeSaveData } from '@/src/systems/progression';
import { readStorageJSON, removeStorageKey, writeStorageJSON } from '@/src/systems/storage';
import type { PlayerProgress, PlayerSettings, SaveData } from '@/src/types/game';

const SAVE_KEY = 'save_v1';

class SaveManager {
  private data: SaveData;

  constructor() {
    const stored = readStorageJSON<Partial<SaveData>>(SAVE_KEY);
    this.data = sanitizeSaveData(stored);
  }

  public getData(): SaveData {
    return this.data;
  }

  public getSettings(): PlayerSettings {
    return { ...this.data.settings };
  }

  public getProgress(): PlayerProgress {
    return {
      ...this.data.progress,
      unlockedAchievements: [...this.data.progress.unlockedAchievements],
      unlockedCosmetics: [...this.data.progress.unlockedCosmetics],
      equippedCosmetics: { ...this.data.progress.equippedCosmetics },
      games: {
        'santa-run': { ...this.data.progress.games['santa-run'] },
        'puzzle-quest': { ...this.data.progress.games['puzzle-quest'] },
        'snowball-showdown': { ...this.data.progress.games['snowball-showdown'] },
        'gift-delivery': { ...this.data.progress.games['gift-delivery'] },
      },
    };
  }

  public updateSettings(partial: Partial<PlayerSettings>): PlayerSettings {
    this.data = sanitizeSaveData({
      ...this.data,
      settings: {
        ...this.data.settings,
        ...partial,
      },
    });
    this.persist();
    return this.getSettings();
  }

  public recordSessionStart(): PlayerProgress {
    this.data.progress.totalSessions += 1;
    this.data.progress.lastPlayedAt = new Date().toISOString();
    this.persist();
    return this.getProgress();
  }

  public updateProgress(updater: (current: PlayerProgress) => PlayerProgress): PlayerProgress {
    const updated = updater(this.getProgress());
    this.data = sanitizeSaveData({
      ...this.data,
      progress: {
        ...updated,
        lastPlayedAt: new Date().toISOString(),
      },
    });
    this.persist();
    return this.getProgress();
  }

  public resetProgress(): SaveData {
    const keptSettings = this.getSettings();
    const fresh = createDefaultSaveData();
    this.data = {
      ...fresh,
      settings: keptSettings,
    };
    removeStorageKey(SAVE_KEY);
    this.persist();
    return this.getData();
  }

  public persist(): void {
    writeStorageJSON(SAVE_KEY, this.data);
  }
}

export const saveManager = new SaveManager();

import { useEffect } from 'react';
import { Award, X } from 'lucide-react';
import { ACHIEVEMENTS } from '@/src/systems/achievements';

interface AchievementToastProps {
  achievementId: string;
  onDismiss: () => void;
}

export function AchievementToast({ achievementId, onDismiss }: AchievementToastProps) {
  const achievement = ACHIEVEMENTS.find((a) => a.id === achievementId);

  useEffect(() => {
    if (!achievement) {
      onDismiss();
      return;
    }
    const timer = window.setTimeout(onDismiss, 4200);
    return () => window.clearTimeout(timer);
  }, [achievement, onDismiss]);

  if (!achievement) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-auto animate-scale-in fixed right-4 top-4 z-50 w-[min(340px,calc(100vw-2rem))] rounded-xl border border-[#F4C152]/55 bg-[#0D1E31]/95 p-3.5 shadow-[0_14px_38px_rgba(4,10,20,0.65)] backdrop-blur-md safe-top"
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F4C152]/18 text-[#F4C152]">
          <Award className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#F4C152]">
            Achievement Unlocked
          </p>
          <p className="mt-0.5 truncate font-display text-sm font-bold text-[#F8FAFC]">
            {achievement.name}
          </p>
          <p className="mt-0.5 text-xs text-[#CBD5E1] tabular-nums">
            +{achievement.rewardPresents} bonus presents awarded
          </p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss achievement notification"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#94A3B8] transition-colors hover:bg-[#F8FAFC]/10 hover:text-[#F8FAFC] cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

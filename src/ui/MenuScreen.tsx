import { HelpCircle, Play, Settings, Volume2, VolumeX } from 'lucide-react';
import { ACHIEVEMENTS } from '@/src/systems/achievements';
import type { PlayerProgress, PlayerSettings } from '@/src/types/game';

interface MenuScreenProps {
  settings: PlayerSettings;
  progress: PlayerProgress;
  onPlay: () => void;
  onOpenSettings: () => void;
  onOpenInstructions: () => void;
  onToggleSound: () => void;
}

export function MenuScreen({
  settings,
  progress,
  onPlay,
  onOpenSettings,
  onOpenInstructions,
  onToggleSound,
}: MenuScreenProps) {
  const isSoundOn = settings.musicEnabled || settings.sfxEnabled;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between safe-top safe-bottom">
      {/* Measured scrim for crisp text legibility without hiding the illuminated village */}
      <div
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background:
            'linear-gradient(95deg, rgba(10, 23, 38, 0.86) 0%, rgba(10, 23, 38, 0.56) 44%, rgba(10, 23, 38, 0.16) 76%, rgba(10, 23, 38, 0.34) 100%)',
        }}
      />
      <div
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background:
            'linear-gradient(0deg, rgba(10, 23, 38, 0.78) 0%, rgba(10, 23, 38, 0) 42%)',
        }}
      />

      {/* Top utility row */}
      <div className="pointer-events-auto flex items-center justify-end gap-2 px-5 sm:px-8 pt-2">
        <button
          type="button"
          onClick={onToggleSound}
          aria-label={isSoundOn ? 'Mute audio' : 'Unmute audio'}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#F8FAFC]/20 bg-[#0A1726]/70 px-3 text-sm font-medium text-[#F8FAFC] backdrop-blur-sm transition-colors hover:bg-[#112438]/90 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isSoundOn ? (
            <Volume2 className="h-5 w-5 text-[#F4C152]" aria-hidden="true" />
          ) : (
            <VolumeX className="h-5 w-5 text-[#94A3B8]" aria-hidden="true" />
          )}
          <span className="ml-2 hidden sm:inline">{isSoundOn ? 'Sound On' : 'Muted'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Open settings"
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#F8FAFC]/20 bg-[#0A1726]/70 px-3 text-sm font-medium text-[#F8FAFC] backdrop-blur-sm transition-colors hover:bg-[#112438]/90 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Settings className="h-5 w-5 text-[#F8FAFC]" aria-hidden="true" />
          <span className="ml-2 hidden sm:inline">Settings</span>
        </button>
      </div>

      {/* Main focal hero */}
      <main className="pointer-events-auto mx-auto flex w-full max-w-6xl flex-col justify-center px-6 sm:px-10 py-6">
        <div className="max-w-xl animate-fade-up">
          <p className="text-sm font-medium tracking-wide text-[#F4C152]">
            Four festive attractions · One winter village
          </p>

          <h1 className="mt-3 font-display text-[clamp(2.5rem,5.4vw,4.25rem)] font-bold leading-[1.06] tracking-tight text-[#F8FAFC] [text-wrap:balance] drop-shadow-md">
            Christmas Wonderland
          </h1>

          <p className="mt-4 max-w-md text-[15px] sm:text-base leading-relaxed text-[#E2E8F0]">
            Step into a snow-covered village arcade built for phones, tablets, and desktops. Explore
            four seasonal games, collect presents, and track your festive records.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onPlay}
              className="inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-xl bg-[#C82832] px-8 py-3 text-base font-semibold text-[#F8FAFC] shadow-[0_8px_24px_rgba(200,40,50,0.42)] ring-1 ring-[#F4C152]/45 transition-all duration-150 hover:bg-[#DC353F] hover:-translate-y-0.5 active:translate-y-0 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="h-5 w-5 fill-current" aria-hidden="true" />
              Play
            </button>

            <button
              type="button"
              onClick={onOpenInstructions}
              className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl border border-[#F8FAFC]/25 bg-[#0A1726]/70 px-6 py-3 text-sm font-semibold text-[#F8FAFC] backdrop-blur-sm transition-colors hover:bg-[#112438]/90 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <HelpCircle className="h-4 w-4 text-[#F4C152]" aria-hidden="true" />
              How to Play
            </button>
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-[#CBD5E1] tabular-nums">
            <span>{progress.totalPresents.toLocaleString()} Presents</span>
            <span aria-hidden="true">·</span>
            <span>{progress.totalGamesPlayed.toLocaleString()} Games Played</span>
            <span aria-hidden="true">·</span>
            <span>
              {progress.unlockedAchievements.length}/{ACHIEVEMENTS.length} Achievements
            </span>
          </div>
        </div>
      </main>

      {/* Quiet bottom line */}
      <footer className="pointer-events-auto flex items-center justify-between gap-4 px-6 sm:px-10 pb-2 text-xs text-[#CBD5E1]/85">
        <span>No account required · Progress saves locally</span>
        <span className="hidden sm:inline">Complete Arcade Edition</span>
      </footer>
    </div>
  );
}

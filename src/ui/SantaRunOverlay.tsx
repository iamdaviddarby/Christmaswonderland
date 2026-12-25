import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Award,
  Gift,
  Magnet,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { ACHIEVEMENTS } from '@/src/systems/achievements';
import type {
  ObstacleKind,
  PowerUpKind,
  RunnerAction,
  RunnerEndSummary,
  RunnerHudSnapshot,
} from '@/src/games/santa-run/types';
import type { PlayerSettings } from '@/src/types/game';

interface SantaRunOverlayProps {
  hud: RunnerHudSnapshot;
  summary: RunnerEndSummary | null;
  settings: PlayerSettings;
  onStart: () => void;
  onRestart: () => void;
  onPauseToggle: (paused: boolean) => void;
  onExitToLobby: () => void;
  onAction: (action: RunnerAction) => void;
  onToggleSound: () => void;
}

const OBSTACLE_LABELS: Record<ObstacleKind, string> = {
  snowman: 'a snowman',
  log: 'a snow-covered log',
  crate: 'a wooden crate',
  'ice-block': 'an ice block',
  snowdrift: 'a snowdrift',
  arch: 'a festive garland arch',
};

function PowerUpIcon({ kind }: { kind: PowerUpKind }) {
  switch (kind) {
    case 'magnet':
      return <Magnet className="h-3.5 w-3.5 text-[#F472B6] shrink-0" aria-hidden="true" />;
    case 'shield':
      return <Shield className="h-3.5 w-3.5 text-[#7DD3FC] shrink-0" aria-hidden="true" />;
    case 'speed-boost':
      return <Zap className="h-3.5 w-3.5 text-[#FDE047] shrink-0" aria-hidden="true" />;
    case 'double-presents':
      return <Sparkles className="h-3.5 w-3.5 text-[#4ADE80] shrink-0" aria-hidden="true" />;
  }
}

const POWERUP_NAMES: Record<PowerUpKind, string> = {
  magnet: 'Magnet',
  shield: 'Shield',
  'speed-boost': 'Speed Boost',
  'double-presents': '2x Presents',
};

export function SantaRunOverlay({
  hud,
  summary,
  settings,
  onStart,
  onRestart,
  onPauseToggle,
  onExitToLobby,
  onAction,
  onToggleSound,
}: SantaRunOverlayProps) {
  const isSoundOn = settings.musicEnabled || settings.sfxEnabled;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between safe-top safe-bottom">
      {/* Unobtrusive Top HUD */}
      <div className="pointer-events-auto flex items-start justify-between gap-3 px-4 sm:px-6 pt-1">
        <div className="rounded-xl border border-[#F8FAFC]/15 bg-[#0A1726]/78 px-3.5 py-2 backdrop-blur-md">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs sm:text-sm tabular-nums">
            <span className="font-bold text-[#F8FAFC]">
              {hud.score.toLocaleString()} pts
            </span>
            <span aria-hidden="true" className="text-[#64748B]">
              ·
            </span>
            <span className="text-[#8ECAE6]">{hud.distance.toLocaleString()}m</span>
            <span aria-hidden="true" className="text-[#64748B]">
              ·
            </span>
            <span className="inline-flex items-center gap-1 font-medium text-[#F4C152]">
              <Gift className="h-3.5 w-3.5" aria-hidden="true" />
              {hud.presents.toLocaleString()}
            </span>
          </div>
          <div className="mt-0.5 text-[11px] text-[#94A3B8] tabular-nums">
            Best {hud.bestScore.toLocaleString()}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={isSoundOn ? 'Mute audio' : 'Unmute audio'}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#F8FAFC]/18 bg-[#0A1726]/78 text-[#F8FAFC] backdrop-blur-md transition-colors hover:bg-[#112438] cursor-pointer"
          >
            {isSoundOn ? (
              <Volume2 className="h-4 w-4 text-[#F4C152]" aria-hidden="true" />
            ) : (
              <VolumeX className="h-4 w-4 text-[#94A3B8]" aria-hidden="true" />
            )}
          </button>

          {hud.phase === 'playing' || hud.phase === 'paused' ? (
            <button
              type="button"
              onClick={() => onPauseToggle(hud.phase === 'playing')}
              aria-label={hud.phase === 'paused' ? 'Resume game' : 'Pause game'}
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#F8FAFC]/18 bg-[#0A1726]/78 text-[#F8FAFC] backdrop-blur-md transition-colors hover:bg-[#112438] cursor-pointer"
            >
              {hud.phase === 'paused' ? (
                <Play className="h-4 w-4 fill-current text-[#F4C152]" aria-hidden="true" />
              ) : (
                <Pause className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          ) : null}

          <button
            type="button"
            onClick={onExitToLobby}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#F8FAFC]/18 bg-[#0A1726]/78 px-3.5 text-xs font-semibold text-[#F8FAFC] backdrop-blur-md transition-colors hover:bg-[#112438] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Lobby
          </button>
        </div>
      </div>

      {/* Active Power-Up Timers & Milestone Callout */}
      <div className="flex flex-col items-center gap-2 px-4 pt-2">
        {hud.milestoneText ? (
          <div className="animate-scale-in rounded-xl border border-[#F4C152]/45 bg-[#0A1726]/86 px-4 py-1.5 text-xs font-semibold text-[#F4C152] backdrop-blur-sm tabular-nums">
            {hud.milestoneText}
          </div>
        ) : null}

        {hud.phase === 'playing' && hud.activePowerUps.length > 0 ? (
          <div className="flex flex-wrap items-center justify-center gap-2">
            {hud.activePowerUps.map((pu) => {
              const pct = Math.max(0, Math.min(100, (pu.remainingMs / pu.durationMs) * 100));
              return (
                <div
                  key={pu.kind}
                  className="min-w-[116px] rounded-lg border border-[#F8FAFC]/15 bg-[#0A1726]/82 px-2.5 py-1.5 backdrop-blur-sm"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#F8FAFC]">
                    <span className="inline-flex items-center gap-1.5">
                      <PowerUpIcon kind={pu.kind} />
                      {POWERUP_NAMES[pu.kind]}
                    </span>
                    <span className="tabular-nums text-[#CBD5E1]">
                      {Math.ceil(pu.remainingMs / 1000)}s
                    </span>
                  </div>
                  <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-[#F8FAFC]/15">
                    <div
                      className="h-full rounded-full bg-[#F4C152] transition-[width] duration-75"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}
      </div>

      {/* Bottom area: spacer on desktop, compact touch buttons on mobile/playing */}
      <div className="mt-auto px-4 pb-2">
        {hud.phase === 'playing' ? (
          <div className="pointer-events-auto mx-auto flex max-w-md items-center justify-between gap-3 sm:hidden">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onPointerDown={() => onAction('left')}
                aria-label="Move left"
                className="inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-[#F8FAFC]/22 bg-[#0A1726]/70 text-[#F8FAFC] backdrop-blur-sm active:scale-95 active:bg-[#112438]"
              >
                <ArrowLeft className="h-6 w-6" aria-hidden="true" />
              </button>
              <button
                type="button"
                onPointerDown={() => onAction('right')}
                aria-label="Move right"
                className="inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-[#F8FAFC]/22 bg-[#0A1726]/70 text-[#F8FAFC] backdrop-blur-sm active:scale-95 active:bg-[#112438]"
              >
                <ArrowRight className="h-6 w-6" aria-hidden="true" />
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onPointerDown={() => onAction('slide')}
                aria-label="Slide"
                className="inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-[#F8FAFC]/22 bg-[#0A1726]/70 text-[#F8FAFC] backdrop-blur-sm active:scale-95 active:bg-[#112438]"
              >
                <ArrowDown className="h-6 w-6" aria-hidden="true" />
              </button>
              <button
                type="button"
                onPointerDown={() => onAction('jump')}
                aria-label="Jump"
                className="inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-[#F4C152]/45 bg-[#C82832]/85 text-[#F8FAFC] backdrop-blur-sm active:scale-95"
              >
                <ArrowUp className="h-6 w-6" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {/* Ready Overlay */}
      {hud.phase === 'ready' ? (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#040B14]/45 p-4 backdrop-blur-[2px]">
          <div className="animate-scale-in w-full max-w-md rounded-2xl border border-[#F8FAFC]/18 bg-[#0D1E31]/94 p-6 text-center shadow-2xl">
            <p className="text-xs font-medium tracking-wide text-[#F4C152]">
              Endless Runner · Three Lanes
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold text-[#F8FAFC]">
              Santa&apos;s Christmas Run
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]">
              Dodge snowmen, jump logs, slide under garland arches, and collect as many presents as
              you can.
            </p>

            <div className="mt-4 rounded-xl border border-[#F8FAFC]/10 bg-[#0A1726]/75 p-3 text-xs text-[#CBD5E1]">
              <p>
                <strong className="text-[#F8FAFC]">Keyboard:</strong> Arrows or WASD · Space to Jump
              </p>
              <p className="mt-1">
                <strong className="text-[#F8FAFC]">Touch:</strong> Swipe or tap the on-screen buttons
              </p>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onStart}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#C82832] px-8 text-base font-semibold text-[#F8FAFC] shadow-lg ring-1 ring-[#F4C152]/40 transition-colors hover:bg-[#DC353F] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                Start Run
              </button>
              <button
                type="button"
                onClick={onExitToLobby}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[#F8FAFC]/20 px-5 text-sm font-semibold text-[#CBD5E1] transition-colors hover:text-[#F8FAFC] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Return to Lobby
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Pause Overlay */}
      {hud.phase === 'paused' ? (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#040B14]/65 p-4 backdrop-blur-sm">
          <div className="animate-scale-in w-full max-w-sm rounded-2xl border border-[#F8FAFC]/18 bg-[#0D1E31] p-6 text-center shadow-2xl">
            <h2 className="font-display text-2xl font-bold text-[#F8FAFC]">Paused</h2>
            <p className="mt-1.5 text-sm text-[#CBD5E1] tabular-nums">
              {hud.score.toLocaleString()} pts · {hud.distance.toLocaleString()}m
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => onPauseToggle(false)}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#F4C152] px-6 text-sm font-semibold text-[#0A1726] transition-colors hover:bg-[#FDE68A] cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                Resume
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#F8FAFC]/20 px-6 text-sm font-semibold text-[#F8FAFC] transition-colors hover:bg-[#112438] cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Restart Run
              </button>
              <button
                type="button"
                onClick={onExitToLobby}
                className="inline-flex min-h-[46px] items-center justify-center rounded-xl text-sm font-semibold text-[#CBD5E1] transition-colors hover:text-[#F8FAFC] cursor-pointer"
              >
                Return to Lobby
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Game Over Overlay */}
      {hud.phase === 'gameover' && summary ? (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#040B14]/72 p-4 backdrop-blur-sm">
          <div className="animate-scale-in max-h-[90vh] w-full max-w-md overflow-y-auto cw-scroll rounded-2xl border border-[#F8FAFC]/18 bg-[#0D1E31] p-6 text-center shadow-2xl">
            <p className="text-xs font-medium tracking-wide text-[#F4C152]">
              {summary.isNewBest ? 'New Best Score' : 'Run Complete'}
            </p>
            <h2 className="mt-1.5 font-display text-3xl font-bold text-[#F8FAFC]">
              {summary.score.toLocaleString()} pts
            </h2>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Santa bumped into {OBSTACLE_LABELS[summary.hitBy]}
            </p>

            <div className="mt-5 grid grid-cols-3 gap-2 rounded-xl border border-[#F8FAFC]/10 bg-[#0A1726]/78 p-3.5 text-center tabular-nums">
              <div>
                <p className="text-[11px] text-[#94A3B8]">Distance</p>
                <p className="mt-0.5 text-base font-bold text-[#8ECAE6]">
                  {summary.distance.toLocaleString()}m
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#94A3B8]">Presents</p>
                <p className="mt-0.5 text-base font-bold text-[#F4C152]">
                  +{summary.totalPresentsEarned.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#94A3B8]">Best</p>
                <p className="mt-0.5 text-base font-bold text-[#F8FAFC]">
                  {summary.bestScore.toLocaleString()}
                </p>
              </div>
            </div>

            {summary.milestoneBonusPresents > 0 ? (
              <p className="mt-2.5 text-xs text-[#CBD5E1] tabular-nums">
                Includes {summary.milestoneBonusPresents} bonus presents from distance milestones.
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

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onRestart}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#C82832] px-7 text-sm font-semibold text-[#F8FAFC] shadow-lg transition-colors hover:bg-[#DC353F] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Play Again
              </button>
              <button
                type="button"
                onClick={onExitToLobby}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[#F8FAFC]/20 px-5 text-sm font-semibold text-[#CBD5E1] transition-colors hover:text-[#F8FAFC] whitespace-nowrap shrink-0 cursor-pointer"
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

import { useRef, useState } from 'react';
import {
  Award,
  Heart,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Snowflake,
  Sparkles,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import { ACHIEVEMENTS } from '@/src/systems/achievements';
import type {
  ShowdownEndSummary,
  ShowdownHudSnapshot,
  SnowPowerUpKind,
} from '@/src/games/snowball-showdown/types';
import type { PlayerSettings } from '@/src/types/game';

interface SnowballShowdownOverlayProps {
  hud: ShowdownHudSnapshot;
  summary: ShowdownEndSummary | null;
  settings: PlayerSettings;
  onStart: () => void;
  onRestart: () => void;
  onPauseToggle: (paused: boolean) => void;
  onExitToLobby: () => void;
  onJoystickMove: (dx: number, dy: number) => void;
  onMobileFireChange: (firing: boolean) => void;
  onDodge: () => void;
  onToggleSound: () => void;
}

const POWERUP_LABELS: Record<SnowPowerUpKind, string> = {
  'rapid-fire': 'Rapid Fire',
  'snow-shield': 'Snow Shield',
  'triple-snowball': 'Triple Shot',
  'speed-boost': 'Speed Boost',
};

function SnowPowerUpIcon({ kind }: { kind: SnowPowerUpKind }) {
  switch (kind) {
    case 'rapid-fire':
      return <Zap className="h-3.5 w-3.5 text-[#F4C152]" aria-hidden="true" />;
    case 'snow-shield':
      return <Shield className="h-3.5 w-3.5 text-[#7DD3FC]" aria-hidden="true" />;
    case 'triple-snowball':
      return <Sparkles className="h-3.5 w-3.5 text-[#F472B6]" aria-hidden="true" />;
    case 'speed-boost':
      return <Wind className="h-3.5 w-3.5 text-[#4ADE80]" aria-hidden="true" />;
  }
}

export function SnowballShowdownOverlay({
  hud,
  summary,
  settings,
  onStart,
  onRestart,
  onPauseToggle,
  onExitToLobby,
  onJoystickMove,
  onMobileFireChange,
  onDodge,
  onToggleSound,
}: SnowballShowdownOverlayProps) {
  const isSoundOn = settings.musicEnabled || settings.sfxEnabled;
  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const activePointerRef = useRef<number | null>(null);

  const updateJoystick = (clientX: number, clientY: number) => {
    const el = joyBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxR = rect.width * 0.36;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const nx = dist > 0 ? (dx / dist) * (clamped / maxR) : 0;
    const ny = dist > 0 ? (dy / dist) * (clamped / maxR) : 0;
    setJoyKnob({ x: nx * maxR, y: ny * maxR });
    onJoystickMove(nx, ny);
  };

  const resetJoystick = () => {
    activePointerRef.current = null;
    setJoyKnob({ x: 0, y: 0 });
    onJoystickMove(0, 0);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between safe-top safe-bottom">
      {/* Unobtrusive Top HUD */}
      <div className="pointer-events-auto flex items-start justify-between gap-2 px-4 sm:px-6 pt-1">
        <div className="rounded-xl border border-[#F8FAFC]/15 bg-[#0A1726]/82 px-3.5 py-2 backdrop-blur-md">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs sm:text-sm tabular-nums">
            <span className="font-bold text-[#F8FAFC]">{hud.score.toLocaleString()} pts</span>
            <span aria-hidden="true" className="text-[#64748B]">
              ·
            </span>
            <span className="text-[#F4C152]">Wave {hud.wave}</span>
            <span aria-hidden="true" className="text-[#64748B]">
              ·
            </span>
            <span className="text-[#8ECAE6]">{hud.eliminations} KO</span>
            <span aria-hidden="true" className="text-[#64748B] hidden sm:inline">
              ·
            </span>
            <span className="hidden sm:inline text-[#CBD5E1]">{hud.survivalSeconds}s</span>
          </div>
          <div className="mt-1 flex items-center gap-1">
            {Array.from({ length: hud.maxHp }, (_, idx) => (
              <Heart
                key={idx}
                className={`h-3.5 w-3.5 ${
                  idx < hud.hp
                    ? 'fill-[#C82832] text-[#FCA5A5]'
                    : 'text-[#334155]'
                }`}
                aria-hidden="true"
              />
            ))}
            {hud.shieldCharges > 0 ? (
              <span className="ml-2 inline-flex items-center gap-1 text-[11px] font-medium text-[#7DD3FC] tabular-nums">
                <Shield className="h-3 w-3" aria-hidden="true" />
                {hud.shieldCharges}
              </span>
            ) : null}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={isSoundOn ? 'Mute audio' : 'Unmute audio'}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#F8FAFC]/18 bg-[#0A1726]/82 text-[#F8FAFC] backdrop-blur-md transition-colors hover:bg-[#112438] cursor-pointer"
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
              aria-label={hud.phase === 'paused' ? 'Resume match' : 'Pause match'}
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#F8FAFC]/18 bg-[#0A1726]/82 text-[#F8FAFC] backdrop-blur-md transition-colors hover:bg-[#112438] cursor-pointer"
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
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#F8FAFC]/18 bg-[#0A1726]/82 px-3.5 text-xs font-semibold text-[#F8FAFC] backdrop-blur-md transition-colors hover:bg-[#112438] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Lobby
          </button>
        </div>
      </div>

      {/* Wave Banner & Active Power-Ups */}
      <div className="flex flex-col items-center gap-2 px-4 pt-1">
        {hud.waveBanner ? (
          <div className="animate-scale-in rounded-xl border border-[#F4C152]/45 bg-[#0A1726]/88 px-4 py-1.5 text-xs font-semibold text-[#F4C152]">
            {hud.waveBanner}
          </div>
        ) : null}
        {hud.phase === 'playing' && hud.activePowerUps.length > 0 ? (
          <div className="flex flex-wrap items-center justify-center gap-2">
            {hud.activePowerUps.map((pu) => (
              <div
                key={pu.kind}
                className="flex items-center gap-1.5 rounded-lg border border-[#F8FAFC]/15 bg-[#0A1726]/84 px-2.5 py-1 text-[11px] font-semibold text-[#F8FAFC] tabular-nums"
              >
                <SnowPowerUpIcon kind={pu.kind} />
                <span>{POWERUP_LABELS[pu.kind]}</span>
                <span className="text-[#CBD5E1]">{Math.ceil(pu.remainingMs / 1000)}s</span>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      {/* Mobile Virtual Controls */}
      <div className="mt-auto px-4 pb-2">
        {hud.phase === 'playing' ? (
          <div className="pointer-events-auto mx-auto flex max-w-2xl items-end justify-between sm:hidden">
            {/* Virtual joystick */}
            <div
              ref={joyBaseRef}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                activePointerRef.current = e.pointerId;
                updateJoystick(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (activePointerRef.current === e.pointerId) {
                  updateJoystick(e.clientX, e.clientY);
                }
              }}
              onPointerUp={resetJoystick}
              onPointerCancel={resetJoystick}
              className="relative flex h-24 w-24 items-center justify-center rounded-full border-2 border-[#F8FAFC]/25 bg-[#0A1726]/68 backdrop-blur-sm touch-none"
              aria-label="Movement joystick"
            >
              <div
                className="h-10 w-10 rounded-full bg-[#F4C152]/90 shadow-md"
                style={{
                  transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)`,
                }}
              />
            </div>

            {/* Throw + Dodge buttons */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onPointerDown={onDodge}
                aria-label="Dodge"
                className={`inline-flex h-14 w-14 flex-col items-center justify-center rounded-2xl border border-[#8ECAE6]/45 bg-[#0A1726]/78 text-[10px] font-semibold text-[#8ECAE6] backdrop-blur-sm ${
                  hud.dodgeReadyRatio < 1 ? 'opacity-55' : 'opacity-100'
                }`}
              >
                <Wind className="h-5 w-5" aria-hidden="true" />
                Dodge
              </button>
              <button
                type="button"
                onPointerDown={() => onMobileFireChange(true)}
                onPointerUp={() => onMobileFireChange(false)}
                onPointerLeave={() => onMobileFireChange(false)}
                onPointerCancel={() => onMobileFireChange(false)}
                aria-label="Throw snowball"
                className="inline-flex h-20 w-20 flex-col items-center justify-center rounded-full border-2 border-[#F4C152]/65 bg-[#C82832]/90 text-xs font-bold text-[#F8FAFC] shadow-lg active:scale-95"
              >
                <Snowflake className="h-6 w-6" aria-hidden="true" />
                Throw
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {/* Ready Modal */}
      {hud.phase === 'ready' ? (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#040B14]/45 p-4 backdrop-blur-[2px]">
          <div className="animate-scale-in w-full max-w-md rounded-2xl border border-[#F8FAFC]/18 bg-[#0D1E31]/94 p-6 text-center shadow-2xl">
            <p className="text-xs font-medium tracking-wide text-[#8ECAE6]">
              Arcade Action · Survival Waves
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold text-[#F8FAFC]">
              Snowball Showdown
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]">
              Use snow forts and crates for cover, dodge incoming volleys, grab winter power-ups,
              and outlast escalating snowball waves.
            </p>

            <div className="mt-4 rounded-xl border border-[#F8FAFC]/10 bg-[#0A1726]/75 p-3 text-xs text-[#CBD5E1]">
              <p>
                <strong className="text-[#F8FAFC]">Desktop:</strong> WASD/Arrows · Mouse Aim &amp;
                Click · Space Dodge
              </p>
              <p className="mt-1">
                <strong className="text-[#F8FAFC]">Touch:</strong> Joystick · Auto-aim Throw · Dodge
              </p>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onStart}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#C82832] px-8 text-base font-semibold text-[#F8FAFC] shadow-lg ring-1 ring-[#F4C152]/40 transition-colors hover:bg-[#DC353F] cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                Start Battle
              </button>
              <button
                type="button"
                onClick={onExitToLobby}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[#F8FAFC]/20 px-5 text-sm font-semibold text-[#CBD5E1] transition-colors hover:text-[#F8FAFC] cursor-pointer"
              >
                Return to Lobby
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Pause Modal */}
      {hud.phase === 'paused' ? (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#040B14]/65 p-4 backdrop-blur-sm">
          <div className="animate-scale-in w-full max-w-sm rounded-2xl border border-[#F8FAFC]/18 bg-[#0D1E31] p-6 text-center shadow-2xl">
            <h2 className="font-display text-2xl font-bold text-[#F8FAFC]">Paused</h2>
            <p className="mt-1.5 text-sm text-[#CBD5E1] tabular-nums">
              Wave {hud.wave} · {hud.score.toLocaleString()} pts
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => onPauseToggle(false)}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#F4C152] px-6 text-sm font-semibold text-[#0A1726] hover:bg-[#FDE68A] cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                Resume
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#F8FAFC]/20 px-6 text-sm font-semibold text-[#F8FAFC] hover:bg-[#112438] cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Restart Battle
              </button>
              <button
                type="button"
                onClick={onExitToLobby}
                className="inline-flex min-h-[46px] items-center justify-center rounded-xl text-sm font-semibold text-[#CBD5E1] hover:text-[#F8FAFC] cursor-pointer"
              >
                Return to Lobby
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Game Over Modal */}
      {hud.phase === 'gameover' && summary ? (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#040B14]/72 p-4 backdrop-blur-sm">
          <div className="animate-scale-in max-h-[90vh] w-full max-w-md overflow-y-auto cw-scroll rounded-2xl border border-[#F8FAFC]/18 bg-[#0D1E31] p-6 text-center shadow-2xl">
            <p className="text-xs font-medium tracking-wide text-[#F4C152]">
              {summary.isNewBest ? 'New Best Score' : `Wave ${summary.waveReached} Reached`}
            </p>
            <h2 className="mt-1.5 font-display text-3xl font-bold text-[#F8FAFC]">
              {summary.score.toLocaleString()} pts
            </h2>

            <div className="mt-5 grid grid-cols-3 gap-2 rounded-xl border border-[#F8FAFC]/10 bg-[#0A1726]/78 p-3.5 text-center tabular-nums">
              <div>
                <p className="text-[11px] text-[#94A3B8]">Eliminations</p>
                <p className="mt-0.5 text-base font-bold text-[#8ECAE6]">{summary.eliminations}</p>
              </div>
              <div>
                <p className="text-[11px] text-[#94A3B8]">Survived</p>
                <p className="mt-0.5 text-base font-bold text-[#F8FAFC]">
                  {summary.survivalSeconds}s
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#94A3B8]">Presents</p>
                <p className="mt-0.5 text-base font-bold text-[#F4C152]">
                  +{summary.presentsEarned}
                </p>
              </div>
            </div>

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
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#C82832] px-7 text-sm font-semibold text-[#F8FAFC] shadow-lg transition-colors hover:bg-[#DC353F] cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Play Again
              </button>
              <button
                type="button"
                onClick={onExitToLobby}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[#F8FAFC]/20 px-5 text-sm font-semibold text-[#CBD5E1] hover:text-[#F8FAFC] cursor-pointer"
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

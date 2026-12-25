import { useRef, useState } from 'react';
import {
  Award,
  Clock,
  Compass,
  Gift,
  Magnet,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { ACHIEVEMENTS } from '@/src/systems/achievements';
import type {
  DeliveryEndSummary,
  DeliveryHudSnapshot,
  DeliveryPowerUpKind,
  GiftColor,
} from '@/src/games/gift-delivery/types';
import type { PlayerSettings } from '@/src/types/game';

interface GiftDeliveryOverlayProps {
  hud: DeliveryHudSnapshot;
  summary: DeliveryEndSummary | null;
  settings: PlayerSettings;
  onStart: () => void;
  onRestart: () => void;
  onPauseToggle: (paused: boolean) => void;
  onExitToLobby: () => void;
  onJoystickMove: (dx: number, dy: number) => void;
  onInteract: () => void;
  onToggleSound: () => void;
}

const GIFT_SWATCH: Record<GiftColor, string> = {
  red: '#C82832',
  green: '#16A34A',
  blue: '#0284C7',
  gold: '#EAB308',
};

const POWERUP_NAMES: Record<DeliveryPowerUpKind, string> = {
  'speed-boost': 'Speed Boost',
  'time-extension': '+12s Time',
  'present-magnet': 'Magnet',
  'route-hint': 'Route Hint',
};

function DeliveryPowerUpIcon({ kind }: { kind: DeliveryPowerUpKind }) {
  switch (kind) {
    case 'speed-boost':
      return <Wind className="h-3.5 w-3.5 text-[#4ADE80]" aria-hidden="true" />;
    case 'time-extension':
      return <Clock className="h-3.5 w-3.5 text-[#7DD3FC]" aria-hidden="true" />;
    case 'present-magnet':
      return <Magnet className="h-3.5 w-3.5 text-[#F472B6]" aria-hidden="true" />;
    case 'route-hint':
      return <Compass className="h-3.5 w-3.5 text-[#F4C152]" aria-hidden="true" />;
  }
}

export function GiftDeliveryOverlay({
  hud,
  summary,
  settings,
  onStart,
  onRestart,
  onPauseToggle,
  onExitToLobby,
  onJoystickMove,
  onInteract,
  onToggleSound,
}: GiftDeliveryOverlayProps) {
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
        <div className="rounded-xl border border-[#F8FAFC]/15 bg-[#0A1726]/84 px-3.5 py-2 backdrop-blur-md">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs sm:text-sm tabular-nums">
            <span className="font-bold text-[#F8FAFC]">{hud.score.toLocaleString()} pts</span>
            <span aria-hidden="true" className="text-[#64748B]">
              ·
            </span>
            <span
              className={`inline-flex items-center gap-1 font-semibold ${
                hud.timeRemaining <= 15 ? 'text-[#FCA5A5]' : 'text-[#8ECAE6]'
              }`}
            >
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {hud.timeRemaining}s
            </span>
            <span aria-hidden="true" className="text-[#64748B]">
              ·
            </span>
            <span className="text-[#F4C152]">{hud.deliveries} delivered</span>
            {hud.streak > 1 ? (
              <>
                <span aria-hidden="true" className="text-[#64748B] hidden sm:inline">
                  ·
                </span>
                <span className="hidden sm:inline font-semibold text-[#4ADE80]">
                  Streak {hud.streak}
                </span>
              </>
            ) : null}
          </div>
          <div className="mt-1 flex items-center gap-2 text-[11px] text-[#CBD5E1]">
            <span>Sack:</span>
            {hud.carrying.length === 0 ? (
              <span className="text-[#64748B]">Empty (0/2)</span>
            ) : (
              hud.carrying.map((col, idx) => (
                <span
                  key={`${col}-${idx}`}
                  className="inline-flex items-center gap-1 font-medium text-[#F8FAFC]"
                >
                  <span
                    className="h-3 w-3 rounded-sm border border-[#F8FAFC]/60"
                    style={{ backgroundColor: GIFT_SWATCH[col] }}
                    aria-hidden="true"
                  />
                  {col}
                </span>
              ))
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={isSoundOn ? 'Mute audio' : 'Unmute audio'}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#F8FAFC]/18 bg-[#0A1726]/84 text-[#F8FAFC] backdrop-blur-md hover:bg-[#112438] cursor-pointer"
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
              aria-label={hud.phase === 'paused' ? 'Resume shift' : 'Pause shift'}
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#F8FAFC]/18 bg-[#0A1726]/84 text-[#F8FAFC] backdrop-blur-md hover:bg-[#112438] cursor-pointer"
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
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#F8FAFC]/18 bg-[#0A1726]/84 px-3.5 text-xs font-semibold text-[#F8FAFC] backdrop-blur-md hover:bg-[#112438] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Lobby
          </button>
        </div>
      </div>

      {/* Transient Feedback & Active Power-Ups */}
      <div className="flex flex-col items-center gap-2 px-4 pt-1">
        {hud.feedbackText ? (
          <div
            className={`animate-scale-in rounded-xl border px-4 py-1.5 text-xs font-semibold backdrop-blur-sm ${
              hud.feedbackTone === 'good'
                ? 'border-[#4ADE80]/45 bg-[#0A1726]/88 text-[#4ADE80]'
                : hud.feedbackTone === 'warn'
                  ? 'border-[#FCA5A5]/45 bg-[#0A1726]/88 text-[#FCA5A5]'
                  : 'border-[#F4C152]/40 bg-[#0A1726]/88 text-[#F4C152]'
            }`}
          >
            {hud.feedbackText}
          </div>
        ) : null}
        {hud.phase === 'playing' && hud.activePowerUps.length > 0 ? (
          <div className="flex flex-wrap items-center justify-center gap-2">
            {hud.activePowerUps.map((pu) => (
              <div
                key={pu.kind}
                className="flex items-center gap-1.5 rounded-lg border border-[#F8FAFC]/15 bg-[#0A1726]/84 px-2.5 py-1 text-[11px] font-semibold text-[#F8FAFC] tabular-nums"
              >
                <DeliveryPowerUpIcon kind={pu.kind} />
                <span>{POWERUP_NAMES[pu.kind]}</span>
                <span className="text-[#CBD5E1]">{Math.ceil(pu.remainingMs / 1000)}s</span>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      {/* Mobile Joystick & Action Button */}
      <div className="mt-auto px-4 pb-2">
        {hud.phase === 'playing' ? (
          <div className="pointer-events-auto mx-auto flex max-w-2xl items-end justify-between sm:hidden">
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

            <button
              type="button"
              onPointerDown={onInteract}
              aria-label="Pick up or deliver gift"
              className="inline-flex h-20 w-20 flex-col items-center justify-center rounded-full border-2 border-[#F4C152]/65 bg-[#C82832]/90 text-xs font-bold text-[#F8FAFC] shadow-lg active:scale-95"
            >
              <Gift className="h-6 w-6" aria-hidden="true" />
              Deliver
            </button>
          </div>
        ) : null}
      </div>

      {/* Ready Modal */}
      {hud.phase === 'ready' ? (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#040B14]/45 p-4 backdrop-blur-[2px]">
          <div className="animate-scale-in w-full max-w-md rounded-2xl border border-[#F8FAFC]/18 bg-[#0D1E31]/94 p-6 text-center shadow-2xl">
            <p className="text-xs font-medium tracking-wide text-[#F4C152]">
              Timed Navigation · Village Delivery
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold text-[#F8FAFC]">
              Santa&apos;s Gift Delivery
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]">
              Pick up matching gifts from the depot, cross the arched wooden bridge, and deliver to
              every glowing cottage before time runs out.
            </p>

            <div className="mt-4 rounded-xl border border-[#F8FAFC]/10 bg-[#0A1726]/75 p-3 text-xs text-[#CBD5E1]">
              <p>
                <strong className="text-[#F8FAFC]">Desktop:</strong> WASD/Arrows · Space/E to
                Deliver (auto-delivers on doormat!)
              </p>
              <p className="mt-1">
                <strong className="text-[#F8FAFC]">Touch:</strong> Joystick · Deliver button
              </p>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onStart}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#C82832] px-8 text-base font-semibold text-[#F8FAFC] shadow-lg ring-1 ring-[#F4C152]/40 hover:bg-[#DC353F] cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                Start Shift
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

      {/* Pause Modal */}
      {hud.phase === 'paused' ? (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#040B14]/65 p-4 backdrop-blur-sm">
          <div className="animate-scale-in w-full max-w-sm rounded-2xl border border-[#F8FAFC]/18 bg-[#0D1E31] p-6 text-center shadow-2xl">
            <h2 className="font-display text-2xl font-bold text-[#F8FAFC]">Paused</h2>
            <p className="mt-1.5 text-sm text-[#CBD5E1] tabular-nums">
              {hud.deliveries} deliveries · {hud.timeRemaining}s left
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
                Restart Shift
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

      {/* Shift Complete Summary */}
      {hud.phase === 'gameover' && summary ? (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#040B14]/72 p-4 backdrop-blur-sm">
          <div className="animate-scale-in max-h-[90vh] w-full max-w-md overflow-y-auto cw-scroll rounded-2xl border border-[#F8FAFC]/18 bg-[#0D1E31] p-6 text-center shadow-2xl">
            <p className="text-xs font-medium tracking-wide text-[#F4C152]">
              {summary.isNewBest ? 'New Best Score' : 'Delivery Shift Complete'}
            </p>
            <h2 className="mt-1.5 font-display text-3xl font-bold text-[#F8FAFC]">
              {summary.score.toLocaleString()} pts
            </h2>

            <div className="mt-5 grid grid-cols-3 gap-2 rounded-xl border border-[#F8FAFC]/10 bg-[#0A1726]/78 p-3.5 text-center tabular-nums">
              <div>
                <p className="text-[11px] text-[#94A3B8]">Deliveries</p>
                <p className="mt-0.5 text-base font-bold text-[#8ECAE6]">{summary.deliveries}</p>
              </div>
              <div>
                <p className="text-[11px] text-[#94A3B8]">Best Streak</p>
                <p className="mt-0.5 text-base font-bold text-[#4ADE80]">{summary.bestStreak}</p>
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
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#C82832] px-7 text-sm font-semibold text-[#F8FAFC] shadow-lg hover:bg-[#DC353F] cursor-pointer"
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

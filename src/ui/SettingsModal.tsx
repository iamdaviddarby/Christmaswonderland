import { useState } from 'react';
import { RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import type { GraphicsQuality, PlayerSettings } from '@/src/types/game';

interface SettingsModalProps {
  settings: PlayerSettings;
  onUpdateSettings: (partial: Partial<PlayerSettings>) => void;
  onResetProgress: () => void;
  onClose: () => void;
}

const QUALITY_OPTIONS: Array<{ value: GraphicsQuality; label: string }> = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
];

export function SettingsModal({
  settings,
  onUpdateSettings,
  onResetProgress,
  onClose,
}: SettingsModalProps) {
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const supportsVibration =
    typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';

  const handleConfirmReset = () => {
    onResetProgress();
    setConfirmingReset(false);
    setResetMessage('Local player progress has been reset.');
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#040B14]/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      onClick={onClose}
    >
      <div
        className="animate-scale-in max-h-[88vh] w-full max-w-lg overflow-y-auto cw-scroll rounded-2xl border border-[#F8FAFC]/16 bg-[#0D1E31] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#F8FAFC]/12 pb-4">
          <div>
            <h2 id="settings-title" className="font-display text-2xl font-bold text-[#F8FAFC]">
              Settings
            </h2>
            <p className="mt-1 text-sm text-[#CBD5E1]">
              Audio, graphics, and device preferences are saved automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#CBD5E1] transition-colors hover:bg-[#F8FAFC]/10 hover:text-[#F8FAFC] shrink-0 cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 space-y-6">
          {/* Music toggle + slider */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                {settings.musicEnabled ? (
                  <Volume2 className="h-4 w-4 text-[#F4C152]" aria-hidden="true" />
                ) : (
                  <VolumeX className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
                )}
                <span className="text-sm font-semibold text-[#F8FAFC]">Background Music</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.musicEnabled}
                onClick={() => onUpdateSettings({ musicEnabled: !settings.musicEnabled })}
                className={`min-h-[38px] min-w-[68px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  settings.musicEnabled
                    ? 'bg-[#0E5A3E] text-[#F8FAFC]'
                    : 'bg-[#1E293B] text-[#CBD5E1]'
                }`}
              >
                {settings.musicEnabled ? 'On' : 'Off'}
              </button>
            </div>
            <label className="block">
              <div className="mb-1.5 flex items-center justify-between text-xs text-[#CBD5E1]">
                <span>Music Volume</span>
                <span className="tabular-nums">{Math.round(settings.musicVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(settings.musicVolume * 100)}
                onChange={(e) =>
                  onUpdateSettings({ musicVolume: Number(e.target.value) / 100 })
                }
                disabled={!settings.musicEnabled}
                className="cw-slider w-full disabled:opacity-40"
              />
            </label>
          </div>

          {/* SFX toggle + slider */}
          <div className="space-y-3 border-t border-[#F8FAFC]/10 pt-5">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                {settings.sfxEnabled ? (
                  <Volume2 className="h-4 w-4 text-[#F4C152]" aria-hidden="true" />
                ) : (
                  <VolumeX className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
                )}
                <span className="text-sm font-semibold text-[#F8FAFC]">Sound Effects</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.sfxEnabled}
                onClick={() => onUpdateSettings({ sfxEnabled: !settings.sfxEnabled })}
                className={`min-h-[38px] min-w-[68px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  settings.sfxEnabled
                    ? 'bg-[#0E5A3E] text-[#F8FAFC]'
                    : 'bg-[#1E293B] text-[#CBD5E1]'
                }`}
              >
                {settings.sfxEnabled ? 'On' : 'Off'}
              </button>
            </div>
            <label className="block">
              <div className="mb-1.5 flex items-center justify-between text-xs text-[#CBD5E1]">
                <span>Effects Volume</span>
                <span className="tabular-nums">{Math.round(settings.sfxVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(settings.sfxVolume * 100)}
                onChange={(e) =>
                  onUpdateSettings({ sfxVolume: Number(e.target.value) / 100 })
                }
                disabled={!settings.sfxEnabled}
                className="cw-slider w-full disabled:opacity-40"
              />
            </label>
          </div>

          {/* Graphics quality */}
          <div className="border-t border-[#F8FAFC]/10 pt-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-[#F8FAFC]">Graphics Quality</p>
                <p className="text-xs text-[#94A3B8]">
                  Adjusts snowfall density, twinkle lights, and parallax motion.
                </p>
              </div>
              <div
                role="group"
                aria-label="Graphics quality"
                className="inline-flex items-center gap-1 rounded-xl border border-[#F8FAFC]/15 bg-[#0A1726] p-1 shrink-0"
              >
                {QUALITY_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onUpdateSettings({ graphicsQuality: opt.value })}
                    className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      settings.graphicsQuality === opt.value
                        ? 'bg-[#F4C152] text-[#0A1726]'
                        : 'text-[#CBD5E1] hover:text-[#F8FAFC]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Vibration */}
          <div className="border-t border-[#F8FAFC]/10 pt-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#F8FAFC]">Vibration Feedback</p>
                <p className="text-xs text-[#94A3B8]">
                  {supportsVibration
                    ? 'Subtle tactile feedback on supported mobile devices.'
                    : 'Not supported by this browser or device.'}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.vibrationEnabled}
                onClick={() => onUpdateSettings({ vibrationEnabled: !settings.vibrationEnabled })}
                className={`min-h-[38px] min-w-[68px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  settings.vibrationEnabled
                    ? 'bg-[#0E5A3E] text-[#F8FAFC]'
                    : 'bg-[#1E293B] text-[#CBD5E1]'
                }`}
              >
                {settings.vibrationEnabled ? 'On' : 'Off'}
              </button>
            </div>
          </div>

          {/* Reset progress with two-step inline confirmation */}
          <div className="border-t border-[#F8FAFC]/10 pt-5">
            <p className="text-sm font-semibold text-[#F8FAFC]">Local Progress</p>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Clear saved presents, game records, and unlocked achievements on this device. Your
              audio and graphics settings stay intact.
            </p>

            {resetMessage ? (
              <p className="mt-3 text-xs font-medium text-[#8ECAE6]">{resetMessage}</p>
            ) : null}

            {!confirmingReset ? (
              <button
                type="button"
                onClick={() => {
                  setResetMessage(null);
                  setConfirmingReset(true);
                }}
                className="mt-3 inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#C82832]/55 px-4 text-xs font-semibold text-[#FCA5A5] transition-colors hover:bg-[#C82832]/18 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset Progress
              </button>
            ) : (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleConfirmReset}
                  className="inline-flex min-h-[42px] items-center rounded-lg bg-[#C82832] px-4 text-xs font-semibold text-[#F8FAFC] transition-colors hover:bg-[#DC353F] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingReset(false)}
                  className="inline-flex min-h-[42px] items-center rounded-lg border border-[#F8FAFC]/20 px-4 text-xs font-semibold text-[#CBD5E1] transition-colors hover:text-[#F8FAFC] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="mt-6 flex justify-end border-t border-[#F8FAFC]/12 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[42px] items-center justify-center rounded-lg bg-[#F4C152] px-6 text-sm font-semibold text-[#0A1726] transition-colors hover:bg-[#FDE68A] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

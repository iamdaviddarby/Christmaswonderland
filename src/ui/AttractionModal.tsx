import { Clock, Keyboard, Play, Smartphone, X } from 'lucide-react';
import { FallbackImage } from '@/src/ui/FallbackImage';
import type { AttractionDefinition } from '@/src/types/game';

interface AttractionModalProps {
  attraction: AttractionDefinition;
  onPlay?: () => void;
  onClose: () => void;
}

export function AttractionModal({ attraction, onPlay, onClose }: AttractionModalProps) {
  const isPlayable = attraction.status === 'playable';
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#040B14]/78 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="attraction-modal-title"
      onClick={onClose}
    >
      <div
        className="animate-scale-in max-h-[90vh] w-full max-w-2xl overflow-y-auto cw-scroll rounded-2xl border border-[#F8FAFC]/16 bg-[#0D1E31] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#112438]">
          <FallbackImage
            src={attraction.image}
            alt={attraction.imageAlt}
            accentColor={attraction.accentColor}
            title={attraction.title}
            className="h-full w-full object-cover"
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(10, 23, 38, 0.2) 0%, rgba(13, 30, 49, 0.96) 100%)',
            }}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close game preview"
            className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#0A1726]/80 text-[#F8FAFC] backdrop-blur-sm transition-colors hover:bg-[#112438] cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>

          <div className="absolute inset-x-0 bottom-0 px-6 pb-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#E2E8F0]">
              <span>{attraction.genre}</span>
              <span aria-hidden="true">·</span>
              <span
                className={`font-semibold ${isPlayable ? 'text-[#4ADE80]' : 'text-[#F4C152]'}`}
              >
                {isPlayable ? 'Playable Now' : 'Coming Soon'}
              </span>
            </div>
            <h2
              id="attraction-modal-title"
              className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#F8FAFC]"
            >
              {attraction.title}
            </h2>
          </div>
        </div>

        <div className="space-y-5 p-6 text-sm text-[#E2E8F0]">
          {!isPlayable ? (
            <div className="flex items-start gap-3 rounded-xl border border-[#F4C152]/30 bg-[#F4C152]/10 p-3.5 text-xs leading-relaxed text-[#F5EEDD]">
              <Clock className="mt-0.5 h-4 w-4 text-[#F4C152] shrink-0" aria-hidden="true" />
              <p>
                This attraction is not playable yet. It is scheduled for full implementation in{' '}
                <strong>Phase {attraction.phase}</strong>.
              </p>
            </div>
          ) : null}

          <div>
            <h3 className="font-semibold text-[#F8FAFC]">Objective</h3>
            <p className="mt-1.5 leading-relaxed text-[#CBD5E1]">{attraction.objective}</p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 border-t border-[#F8FAFC]/10 pt-4">
            <div>
              <h3 className="flex items-center gap-2 font-semibold text-[#F8FAFC]">
                <Keyboard className="h-4 w-4 text-[#F4C152]" aria-hidden="true" />
                Keyboard &amp; Mouse
              </h3>
              <ul className="mt-2 space-y-1.5 text-xs text-[#CBD5E1]">
                {attraction.controlsDesktop.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="flex items-center gap-2 font-semibold text-[#F8FAFC]">
                <Smartphone className="h-4 w-4 text-[#8ECAE6]" aria-hidden="true" />
                Touchscreen
              </h3>
              <ul className="mt-2 space-y-1.5 text-xs text-[#CBD5E1]">
                {attraction.controlsMobile.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 border-t border-[#F8FAFC]/10 pt-4">
            <div>
              <h3 className="font-semibold text-[#F8FAFC]">Scoring Rules</h3>
              <ul className="mt-2 space-y-1.5 text-xs text-[#CBD5E1]">
                {attraction.scoring.map((rule) => (
                  <li key={rule}>{rule}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="font-semibold text-[#F8FAFC]">Planned Power-Ups</h3>
              <ul className="mt-2 space-y-2 text-xs text-[#CBD5E1]">
                {attraction.powerUps.map((p) => (
                  <li key={p.name}>
                    <span className="font-semibold text-[#F8FAFC]">{p.name}:</span> {p.description}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <p className="border-t border-[#F8FAFC]/10 pt-4 text-xs text-[#94A3B8]">
            {attraction.orientationHint}
          </p>

          <div className="flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#F8FAFC]/20 px-5 text-sm font-semibold text-[#CBD5E1] transition-colors hover:text-[#F8FAFC] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Return to Lobby
            </button>
            {isPlayable && onPlay ? (
              <button
                type="button"
                onClick={onPlay}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#C82832] px-7 text-sm font-semibold text-[#F8FAFC] ring-1 ring-[#F4C152]/40 transition-colors hover:bg-[#DC353F] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                Play Now
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

import { Keyboard, Smartphone, Trophy, X } from 'lucide-react';
import { ATTRACTIONS } from '@/src/game-config';

interface InstructionsModalProps {
  onClose: () => void;
}

export function InstructionsModal({ onClose }: InstructionsModalProps) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#040B14]/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-title"
      onClick={onClose}
    >
      <div
        className="animate-scale-in max-h-[88vh] w-full max-w-2xl overflow-y-auto cw-scroll rounded-2xl border border-[#F8FAFC]/16 bg-[#0D1E31] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#F8FAFC]/12 pb-4">
          <div>
            <h2 id="guide-title" className="font-display text-2xl font-bold text-[#F8FAFC]">
              How to Play
            </h2>
            <p className="mt-1 text-sm text-[#CBD5E1]">
              One connected Christmas arcade with four mini-games, shared presents, and saved records.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close instructions"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#CBD5E1] transition-colors hover:bg-[#F8FAFC]/10 hover:text-[#F8FAFC] shrink-0 cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 space-y-6 text-sm text-[#E2E8F0]">
          <section>
            <h3 className="font-display text-lg font-semibold text-[#F8FAFC]">
              01. Explore the Village
            </h3>
            <p className="mt-1.5 leading-relaxed text-[#CBD5E1]">
              Press Play from the welcome screen to enter the Christmas Wonderland lobby. Switch
              between the Attractions grid and the interactive Village Map to jump straight into any
              of the four festive games.
            </p>
          </section>

          <section className="border-t border-[#F8FAFC]/10 pt-5">
            <h3 className="font-display text-lg font-semibold text-[#F8FAFC]">
              02. Controls Across Devices
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-[#F8FAFC]/12 bg-[#0A1726]/70 p-4">
                <div className="flex items-center gap-2 font-semibold text-[#F4C152]">
                  <Keyboard className="h-4 w-4" aria-hidden="true" />
                  Desktop &amp; Laptop
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#CBD5E1]">
                  Use arrow keys or WASD for movement, Space to jump or dodge, mouse to aim and
                  click in Snowball Showdown, and Tab/Enter to navigate menus.
                </p>
              </div>
              <div className="rounded-xl border border-[#F8FAFC]/12 bg-[#0A1726]/70 p-4">
                <div className="flex items-center gap-2 font-semibold text-[#8ECAE6]">
                  <Smartphone className="h-4 w-4" aria-hidden="true" />
                  Android Phones &amp; Tablets
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#CBD5E1]">
                  Tap and swipe directly on puzzle boards and lanes. Action games provide large
                  touch joysticks and dedicated action buttons safe from screen notches.
                </p>
              </div>
            </div>
          </section>

          <section className="border-t border-[#F8FAFC]/10 pt-5">
            <h3 className="font-display text-lg font-semibold text-[#F8FAFC]">
              03. The Four Attractions
            </h3>
            <div className="mt-3 divide-y divide-[#F8FAFC]/10">
              {ATTRACTIONS.map((game) => (
                <div
                  key={game.id}
                  className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                >
                  <div>
                    <span className="font-semibold text-[#F8FAFC]">{game.title}</span>
                    <span className="mx-2 text-[#64748B]" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs text-[#CBD5E1]">{game.genre}</span>
                  </div>
                  <span
                    className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                      game.status === 'playable' ? 'text-[#4ADE80]' : 'text-[#F4C152]'
                    }`}
                  >
                    {game.status === 'playable' ? 'Playable Now' : 'Coming Soon'}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="border-t border-[#F8FAFC]/10 pt-5">
            <div className="flex items-center gap-2 font-display text-lg font-semibold text-[#F8FAFC]">
              <Trophy className="h-4 w-4 text-[#F4C152]" aria-hidden="true" />
              04. Shared Presents, Wardrobe &amp; Achievements
            </div>
            <p className="mt-1.5 leading-relaxed text-[#CBD5E1]">
              Every completed run, puzzle level, elimination, and delivery earns shared presents
              saved locally on your device. Spend presents anytime in the Festive Wardrobe to unlock
              hats and scarves worn live across Santa&apos;s Run, Snowball Showdown, and Gift
              Delivery.
            </p>
          </section>
        </div>

        <div className="mt-6 flex justify-end border-t border-[#F8FAFC]/12 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[42px] items-center justify-center rounded-lg bg-[#F4C152] px-6 text-sm font-semibold text-[#0A1726] transition-colors hover:bg-[#FDE68A] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Back to Arcade
          </button>
        </div>
      </div>
    </div>
  );
}

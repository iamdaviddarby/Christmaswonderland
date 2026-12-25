import { useState } from 'react';
import { Award, Check, Gift, Shirt, X } from 'lucide-react';
import {
  ACHIEVEMENTS,
  COSMETICS,
  evaluateAchievementProgress,
  getEquippedCosmeticColors,
} from '@/src/systems/achievements';
import type { CosmeticItem, PlayerProgress } from '@/src/types/game';

export type AchievementsModalTab = 'achievements' | 'wardrobe';

interface AchievementsModalProps {
  progress: PlayerProgress;
  initialTab?: AchievementsModalTab;
  onPurchaseCosmetic: (id: string) => boolean;
  onEquipCosmetic: (id: string) => boolean;
  onClose: () => void;
}

function SantaPreviewSvg({ progress }: { progress: PlayerProgress }) {
  const palette = getEquippedCosmeticColors(progress);

  return (
    <svg
      viewBox="0 0 120 120"
      className="h-24 w-24 shrink-0"
      role="img"
      aria-label={`Preview wearing ${palette.hatName} and ${palette.scarfName}`}
    >
      {/* Subtle snowy backdrop circle */}
      <circle cx="60" cy="60" r="56" fill="#0F233A" stroke="#F4C152" strokeOpacity="0.28" strokeWidth="1.5" />
      <circle cx="28" cy="30" r="1.8" fill="#F8FAFC" fillOpacity="0.55" />
      <circle cx="94" cy="36" r="1.5" fill="#F8FAFC" fillOpacity="0.45" />
      <circle cx="88" cy="22" r="1.2" fill="#F4C152" fillOpacity="0.6" />

      {/* Coat shoulders */}
      <rect x="28" y="74" width="64" height="36" rx="18" fill="#C82832" />
      <rect x="55" y="74" width="10" height="36" fill="#F8FAFC" />

      {/* Equipped scarf */}
      <rect x="33" y="69" width="54" height="12" rx="6" fill={palette.scarfHex} />
      <path d="M71 76 L86 92 L76 96 L65 78 Z" fill={palette.scarfHex} />
      <line x1="39" y1="75" x2="81" y2="75" stroke={palette.scarfAccentHex} strokeWidth="2.5" strokeDasharray="6 5" strokeLinecap="round" />
      <line x1="72" y1="88" x2="81" y2="85" stroke={palette.scarfAccentHex} strokeWidth="2.5" strokeLinecap="round" />

      {/* Face & beard */}
      <circle cx="60" cy="54" r="16" fill="#FCD5B5" />
      <ellipse cx="60" cy="65" rx="18" ry="12" fill="#F8FAFC" />
      <circle cx="54" cy="51" r="2.1" fill="#1E293B" />
      <circle cx="66" cy="51" r="2.1" fill="#1E293B" />
      <circle cx="60" cy="56" r="2.8" fill="#E17A6A" />

      {/* Equipped hat */}
      <path d="M40 44 C44 20, 62 14, 78 24 L82 44 Z" fill={palette.hatHex} />
      <rect x="38" y="39" width="44" height="9" rx="4.5" fill={palette.hatAccentHex} />
      <circle cx="80" cy="24" r="6" fill={palette.hatAccentHex} />
    </svg>
  );
}

export function AchievementsModal({
  progress,
  initialTab = 'achievements',
  onPurchaseCosmetic,
  onEquipCosmetic,
  onClose,
}: AchievementsModalProps) {
  const [tab, setTab] = useState<AchievementsModalTab>(initialTab);
  const [wardrobeMessage, setWardrobeMessage] = useState<string | null>(null);
  const equippedPalette = getEquippedCosmeticColors(progress);

  const hats = COSMETICS.filter((c) => c.slot === 'hat');
  const scarves = COSMETICS.filter((c) => c.slot === 'scarf');

  const handleCosmeticAction = (item: CosmeticItem) => {
    const owned = progress.unlockedCosmetics.includes(item.id);
    const equipped = progress.equippedCosmetics[item.slot] === item.id;

    if (equipped) return;

    if (owned) {
      const ok = onEquipCosmetic(item.id);
      if (ok) setWardrobeMessage(`Equipped ${item.name}.`);
      return;
    }

    const ok = onPurchaseCosmetic(item.id);
    if (ok) {
      setWardrobeMessage(`Unlocked & equipped ${item.name}!`);
    } else {
      setWardrobeMessage(`Need ${item.costPresents - progress.totalPresents} more presents.`);
    }
  };

  const renderCosmeticCard = (item: CosmeticItem) => {
    const owned = progress.unlockedCosmetics.includes(item.id);
    const equipped = progress.equippedCosmetics[item.slot] === item.id;
    const canAfford = progress.totalPresents >= item.costPresents;

    return (
      <div
        key={item.id}
        className={`flex flex-col rounded-xl border p-3.5 transition-colors ${
          equipped
            ? 'border-[#F4C152]/65 bg-[#F4C152]/10'
            : 'border-[#F8FAFC]/12 bg-[#0A1726]/75'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <span
            className="h-7 w-7 rounded-full border border-[#F8FAFC]/30 shrink-0"
            style={{
              background: `linear-gradient(135deg, ${item.colorSwatch} 55%, ${item.accentSwatch} 55%)`,
            }}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <h4 className="truncate text-sm font-semibold text-[#F8FAFC]">{item.name}</h4>
            <p className="text-xs text-[#94A3B8] tabular-nums">
              {equipped
                ? 'Currently worn'
                : owned
                  ? 'Owned'
                  : `${item.costPresents} presents`}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={equipped || (!owned && !canAfford)}
          onClick={() => handleCosmeticAction(item)}
          className={`mt-3 inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            equipped
              ? 'border border-[#F4C152]/40 bg-[#F4C152]/15 text-[#F4C152] cursor-default'
              : owned
                ? 'bg-[#F4C152] text-[#0A1726] hover:bg-[#FDE68A] cursor-pointer'
                : canAfford
                  ? 'bg-[#C82832] text-[#F8FAFC] ring-1 ring-[#F4C152]/35 hover:bg-[#DC353F] cursor-pointer'
                  : 'border border-[#F8FAFC]/12 bg-[#F8FAFC]/5 text-[#64748B] cursor-not-allowed'
          }`}
        >
          {equipped ? (
            <>
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              Equipped
            </>
          ) : owned ? (
            'Equip'
          ) : (
            <>
              <Gift className="h-3.5 w-3.5" aria-hidden="true" />
              Unlock · {item.costPresents}
            </>
          )}
        </button>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#040B14]/78 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="achievements-title"
      onClick={onClose}
    >
      <div
        className="animate-scale-in max-h-[90vh] w-full max-w-2xl overflow-y-auto cw-scroll rounded-2xl border border-[#F8FAFC]/16 bg-[#0D1E31] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#F8FAFC]/12 pb-4">
          <div>
            <h2 id="achievements-title" className="font-display text-2xl font-bold text-[#F8FAFC]">
              {tab === 'achievements' ? 'Achievements & Rewards' : 'Festive Wardrobe'}
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#CBD5E1] tabular-nums">
              {progress.totalPresents.toLocaleString()} Presents ·{' '}
              {progress.unlockedAchievements.length}/{ACHIEVEMENTS.length} Unlocked ·{' '}
              {progress.unlockedCosmetics.length}/{COSMETICS.length} Outfits
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#CBD5E1] transition-colors hover:bg-[#F8FAFC]/10 hover:text-[#F8FAFC] shrink-0 cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Segmented tabs */}
        <div
          role="tablist"
          aria-label="Rewards and wardrobe sections"
          className="mt-4 inline-flex w-full sm:w-auto items-center gap-1 rounded-xl border border-[#F8FAFC]/14 bg-[#0A1726]/80 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'achievements'}
            onClick={() => {
              setTab('achievements');
              setWardrobeMessage(null);
            }}
            className={`inline-flex min-h-[40px] flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-lg px-4 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'achievements'
                ? 'bg-[#F4C152] text-[#0A1726]'
                : 'text-[#CBD5E1] hover:text-[#F8FAFC]'
            }`}
          >
            <Award className="h-3.5 w-3.5" aria-hidden="true" />
            Achievements
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'wardrobe'}
            onClick={() => setTab('wardrobe')}
            className={`inline-flex min-h-[40px] flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-lg px-4 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'wardrobe'
                ? 'bg-[#F4C152] text-[#0A1726]'
                : 'text-[#CBD5E1] hover:text-[#F8FAFC]'
            }`}
          >
            <Shirt className="h-3.5 w-3.5" aria-hidden="true" />
            Festive Wardrobe
          </button>
        </div>

        {tab === 'achievements' ? (
          <div className="mt-5 divide-y divide-[#F8FAFC]/10">
            {ACHIEVEMENTS.map((ach) => {
              const status = evaluateAchievementProgress(ach.id, progress);
              const pct = Math.min(100, Math.round((status.current / status.target) * 100));

              return (
                <div key={ach.id} className="py-3.5 first:pt-0">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Award
                          className={`h-4 w-4 shrink-0 ${
                            status.unlocked ? 'text-[#F4C152]' : 'text-[#64748B]'
                          }`}
                          aria-hidden="true"
                        />
                        <h3 className="text-sm font-semibold text-[#F8FAFC] truncate">
                          {ach.name}
                        </h3>
                      </div>
                      <p className="mt-1 text-xs text-[#CBD5E1]">{ach.description}</p>
                      <p className="mt-1 text-xs text-[#94A3B8] tabular-nums">
                        {ach.conditionLabel} · Reward: {ach.rewardPresents} presents
                      </p>
                    </div>
                    <span
                      className={`text-xs font-medium whitespace-nowrap shrink-0 tabular-nums ${
                        status.unlocked ? 'text-[#F4C152]' : 'text-[#94A3B8]'
                      }`}
                    >
                      {status.unlocked ? 'Unlocked' : `${status.current}/${status.target}`}
                    </span>
                  </div>
                  <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#F8FAFC]/10">
                    <div
                      className="h-full rounded-full bg-[#F4C152] transition-all duration-200"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="mt-5 space-y-5">
            {/* Live preview banner */}
            <div className="flex flex-col sm:flex-row items-center gap-4 rounded-xl border border-[#F8FAFC]/12 bg-[#0A1726]/75 p-4">
              <SantaPreviewSvg progress={progress} />
              <div className="text-center sm:text-left min-w-0 flex-1">
                <p className="text-xs font-medium text-[#F4C152]">Live Outfit Preview</p>
                <p className="mt-1 font-display text-lg font-bold text-[#F8FAFC]">
                  {equippedPalette.hatName}
                </p>
                <p className="text-sm text-[#CBD5E1]">paired with {equippedPalette.scarfName}</p>
                <p className="mt-1.5 text-xs text-[#94A3B8]">
                  Applied automatically in Santa&apos;s Run, Snowball Showdown, and Gift Delivery.
                </p>
                {wardrobeMessage ? (
                  <p className="mt-2 text-xs font-medium text-[#4ADE80]" role="status">
                    {wardrobeMessage}
                  </p>
                ) : null}
              </div>
            </div>

            <div>
              <h3 className="font-display text-base font-semibold text-[#F8FAFC]">Hats</h3>
              <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {hats.map(renderCosmeticCard)}
              </div>
            </div>

            <div>
              <h3 className="font-display text-base font-semibold text-[#F8FAFC]">Scarves</h3>
              <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {scarves.map(renderCosmeticCard)}
              </div>
            </div>
          </div>
        )}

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

import {
  ArrowLeft,
  Compass,
  Gift,
  LayoutGrid,
  Map,
  Settings,
  Shirt,
  Snowflake,
  Target,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ATTRACTIONS } from '@/src/game-config';
import { ACHIEVEMENTS } from '@/src/systems/achievements';
import { FallbackImage } from '@/src/ui/FallbackImage';
import type {
  AttractionDefinition,
  GameId,
  LobbyViewMode,
  PlayerProgress,
  PlayerSettings,
} from '@/src/types/game';

interface LobbyScreenProps {
  settings: PlayerSettings;
  progress: PlayerProgress;
  viewMode: LobbyViewMode;
  onChangeViewMode: (mode: LobbyViewMode) => void;
  onSelectAttraction: (id: GameId) => void;
  onPlayAttraction: (id: GameId) => void;
  onBackToMenu: () => void;
  onOpenSettings: () => void;
  onOpenInstructions: () => void;
  onOpenAchievements: () => void;
  onOpenWardrobe: () => void;
  onToggleSound: () => void;
}

function AttractionIcon({ id, color }: { id: GameId; color: string }) {
  switch (id) {
    case 'santa-run':
      return <Compass className="h-4 w-4 shrink-0" style={{ color }} aria-hidden="true" />;
    case 'puzzle-quest':
      return <Snowflake className="h-4 w-4 shrink-0" style={{ color }} aria-hidden="true" />;
    case 'snowball-showdown':
      return <Target className="h-4 w-4 shrink-0" style={{ color }} aria-hidden="true" />;
    case 'gift-delivery':
      return <Gift className="h-4 w-4 shrink-0" style={{ color }} aria-hidden="true" />;
  }
}

export function LobbyScreen({
  settings,
  progress,
  viewMode,
  onChangeViewMode,
  onSelectAttraction,
  onPlayAttraction,
  onBackToMenu,
  onOpenSettings,
  onOpenInstructions,
  onOpenAchievements,
  onOpenWardrobe,
  onToggleSound,
}: LobbyScreenProps) {
  const isSoundOn = settings.musicEnabled || settings.sfxEnabled;

  const renderCard = (attraction: AttractionDefinition) => {
    const stats = progress.games[attraction.id];
    const hasPlayed = stats.gamesPlayed > 0;

    return (
      <article
        key={attraction.id}
        className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[#F8FAFC]/14 bg-[#0D1E31]/88 backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-[#F4C152]/45 shadow-[0_12px_32px_rgba(4,10,20,0.45)]"
      >
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#112438]">
          <FallbackImage
            src={attraction.image}
            alt={attraction.imageAlt}
            accentColor={attraction.accentColor}
            title={attraction.title}
            className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04]"
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(10, 23, 38, 0.08) 0%, rgba(10, 23, 38, 0.72) 100%)',
            }}
          />
        </div>

        <div className="flex flex-1 flex-col p-4 sm:p-5">
          <div className="flex items-center gap-2 text-xs text-[#CBD5E1]">
            <AttractionIcon id={attraction.id} color={attraction.accentColor} />
            <span className="truncate">{attraction.genre}</span>
            <span aria-hidden="true">·</span>
            <span
              className={`font-medium whitespace-nowrap shrink-0 ${
                attraction.status === 'playable' ? 'text-[#4ADE80]' : 'text-[#F4C152]'
              }`}
            >
              {attraction.status === 'playable' ? 'Playable' : 'Coming Soon'}
            </span>
          </div>

          <h2 className="mt-2 font-display text-lg font-bold leading-snug text-[#F8FAFC]">
            {attraction.title}
          </h2>

          <p className="mt-1.5 flex-1 text-sm leading-relaxed text-[#CBD5E1]">
            {attraction.description}
          </p>

          <div className="mt-4 flex items-center justify-between gap-3 border-t border-[#F8FAFC]/10 pt-3.5 text-xs text-[#94A3B8] tabular-nums">
            <span>
              {hasPlayed
                ? `Best ${stats.bestScore.toLocaleString()}`
                : attraction.status === 'playable'
                  ? 'Ready to play'
                  : `Phase ${attraction.phase}`}
            </span>

            {attraction.status === 'playable' ? (
              <button
                type="button"
                onClick={() => onPlayAttraction(attraction.id)}
                className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-[#C82832] px-4 text-xs font-semibold text-[#F8FAFC] ring-1 ring-[#F4C152]/40 transition-colors hover:bg-[#DC353F] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Play Now
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onSelectAttraction(attraction.id)}
                className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-[#F4C152]/40 bg-[#F4C152]/12 px-4 text-xs font-semibold text-[#F8FAFC] transition-colors hover:bg-[#F4C152] hover:text-[#0A1726] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Preview Game
              </button>
            )}
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col overflow-hidden">
      {/* Subtle ambient scrim in Attractions mode so cards sit comfortably over the village */}
      <div
        className="pointer-events-none fixed inset-0 -z-10 transition-opacity duration-200"
        style={{
          opacity: viewMode === 'attractions' ? 1 : 0.25,
          background:
            'linear-gradient(180deg, rgba(10, 23, 38, 0.78) 0%, rgba(10, 23, 38, 0.52) 48%, rgba(10, 23, 38, 0.84) 100%)',
        }}
      />

      {/* Clean 3-zone top bar */}
      <header className="relative z-30 flex items-center justify-between gap-4 sm:gap-8 border-b border-[#F8FAFC]/12 bg-[#0A1726]/82 px-4 sm:px-8 py-3 backdrop-blur-md safe-top">
        {/* Zone 1: Brand wordmark */}
        <button
          type="button"
          onClick={onBackToMenu}
          className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#F8FAFC] transition-colors hover:text-[#F4C152] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Christmas Wonderland
        </button>

        {/* Zone 2: Single-line navigation links */}
        <nav
          aria-label="Arcade navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-[#CBD5E1]"
        >
          <button
            type="button"
            onClick={() => onChangeViewMode(viewMode === 'attractions' ? 'map' : 'attractions')}
            className="hover:text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {viewMode === 'attractions' ? 'Village Map' : 'Attractions'}
          </button>
          <button
            type="button"
            onClick={onOpenAchievements}
            className="hover:text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Achievements
          </button>
          <button
            type="button"
            onClick={onOpenWardrobe}
            className="hover:text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Wardrobe
          </button>
          <button
            type="button"
            onClick={onOpenInstructions}
            className="hover:text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            How to Play
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            className="hover:text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isSoundOn ? 'Mute Audio' : 'Unmute Audio'}
          </button>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-[#C82832] px-4 py-2 text-xs sm:text-sm font-semibold text-[#F8FAFC] transition-colors hover:bg-[#DC353F] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
            <span>Settings</span>
          </button>
        </div>
      </header>

      {/* Main content area — pointer-events-none in Map mode so clicks pass straight to Phaser 3 portals */}
      <div
        className={`flex-1 overflow-y-auto cw-scroll ${
          viewMode === 'map' ? 'pointer-events-none flex flex-col justify-between' : ''
        }`}
      >
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-8 pt-5 pb-4">
          {/* Toolbar row: player progress + view mode segmented switch */}
          <div className="pointer-events-auto flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-[#E2E8F0] tabular-nums">
                <button
                  type="button"
                  onClick={onBackToMenu}
                  className="inline-flex items-center gap-1.5 font-medium text-[#CBD5E1] transition-colors hover:text-[#F4C152] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Main Menu
                </button>
                <span aria-hidden="true" className="text-[#64748B]">
                  ·
                </span>
                <span className="font-medium text-[#F4C152]">
                  {progress.totalPresents.toLocaleString()} Presents
                </span>
                <span aria-hidden="true" className="text-[#64748B]">
                  ·
                </span>
                <span>{progress.totalGamesPlayed.toLocaleString()} Games Played</span>
                <span aria-hidden="true" className="text-[#64748B]">
                  ·
                </span>
                <button
                  type="button"
                  onClick={onOpenAchievements}
                  className="inline-flex items-center gap-1 text-[#CBD5E1] transition-colors hover:text-[#F8FAFC] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Trophy className="h-3.5 w-3.5 text-[#F4C152]" aria-hidden="true" />
                  {progress.unlockedAchievements.length}/{ACHIEVEMENTS.length} Achievements
                </button>
              </div>
              {viewMode === 'attractions' ? (
                <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#F8FAFC] [text-wrap:balance]">
                  Village Attractions
                </h1>
              ) : (
                <p className="mt-2 text-sm text-[#E2E8F0]">
                  Select any glowing portal in the Christmas village to launch its attraction.
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div
                role="tablist"
                aria-label="Lobby display mode"
                className="inline-flex items-center gap-1 rounded-xl border border-[#F8FAFC]/15 bg-[#0A1726]/80 p-1 backdrop-blur-sm"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'attractions'}
                  onClick={() => onChangeViewMode('attractions')}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    viewMode === 'attractions'
                      ? 'bg-[#F4C152] text-[#0A1726]'
                      : 'text-[#CBD5E1] hover:text-[#F8FAFC]'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                  Attractions
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'map'}
                  onClick={() => onChangeViewMode('map')}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    viewMode === 'map'
                      ? 'bg-[#F4C152] text-[#0A1726]'
                      : 'text-[#CBD5E1] hover:text-[#F8FAFC]'
                  }`}
                >
                  <Map className="h-3.5 w-3.5" aria-hidden="true" />
                  Village Map
                </button>
              </div>

              {/* Compact mobile audio + achievements + wardrobe shortcuts */}
              <div className="flex md:hidden items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenWardrobe}
                  aria-label="Open Festive Wardrobe"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#F8FAFC]/15 bg-[#0A1726]/80 text-[#F4C152] cursor-pointer"
                >
                  <Shirt className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onOpenAchievements}
                  aria-label="View achievements"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#F8FAFC]/15 bg-[#0A1726]/80 text-[#F4C152] cursor-pointer"
                >
                  <Trophy className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onToggleSound}
                  aria-label={isSoundOn ? 'Mute audio' : 'Unmute audio'}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#F8FAFC]/15 bg-[#0A1726]/80 text-[#F8FAFC] cursor-pointer"
                >
                  {isSoundOn ? (
                    <Volume2 className="h-4 w-4 text-[#F4C152]" aria-hidden="true" />
                  ) : (
                    <VolumeX className="h-4 w-4 text-[#94A3B8]" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {viewMode === 'attractions' ? (
            <section
              aria-label="Game attractions"
              className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 sm:gap-5 pb-6"
            >
              {ATTRACTIONS.map(renderCard)}
            </section>
          ) : null}
        </div>

        {/* Quiet footer */}
        <footer className="pointer-events-auto mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 sm:px-8 pb-5 safe-bottom text-xs text-[#CBD5E1]/85">
          <span>
            Christmas Wonderland · 4 games ready · Progress saved locally
          </span>
          <button
            type="button"
            onClick={onOpenInstructions}
            className="text-[#F4C152] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Read Arcade Guide
          </button>
        </footer>
      </div>
    </div>
  );
}

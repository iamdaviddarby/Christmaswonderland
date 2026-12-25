import { Snowflake } from 'lucide-react';

interface LoadingScreenProps {
  progress: number;
  label: string;
}

export function LoadingScreen({ progress, label }: LoadingScreenProps) {
  const pct = Math.round(Math.min(100, Math.max(0, progress * 100)));

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0A1726] px-6 text-center safe-top safe-bottom"
      role="status"
      aria-live="polite"
      aria-label="Loading Christmas Wonderland"
    >
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 35%, rgba(244, 193, 82, 0.14), rgba(14, 45, 36, 0.22) 38%, rgba(10, 23, 38, 1) 75%)',
        }}
      />

      <div className="relative z-10 flex w-full max-w-md flex-col items-center">
        <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl border border-[#F4C152]/30 bg-[#112438]/80 shadow-lg">
          <Snowflake className="h-8 w-8 text-[#F4C152]" aria-hidden="true" />
        </div>

        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F8FAFC] [text-wrap:balance]">
          Christmas Wonderland
        </h1>
        <p className="mt-2 text-sm text-[#CBD5E1]">The Festive Games Arcade</p>

        <div className="mt-8 w-full">
          <div className="h-2 w-full overflow-hidden rounded-full bg-[#F8FAFC]/12">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#C82832] via-[#F4C152] to-[#FDE68A] transition-all duration-200 ease-out"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="mt-3 flex items-center justify-between text-xs text-[#CBD5E1]">
            <span className="truncate pr-3">{label}</span>
            <span className="tabular-nums font-medium text-[#F4C152] shrink-0">{pct}%</span>
          </div>
        </div>
      </div>
    </div>
  );
}

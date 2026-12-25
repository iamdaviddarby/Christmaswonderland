import type { PieceKind, SpecialKind } from '@/src/games/puzzle-quest/types';

interface PieceArtworkProps {
  kind: PieceKind;
  special?: SpecialKind;
  className?: string;
}

export function PieceArtwork({ kind, special = 'none', className = 'h-full w-full' }: PieceArtworkProps) {
  if (special === 'color-star') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <defs>
          <radialGradient id="cw-cs-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="55%" stopColor="#F4C152" />
            <stop offset="100%" stopColor="#C82832" stopOpacity="0.15" />
          </radialGradient>
        </defs>
        <circle cx="32" cy="32" r="28" fill="url(#cw-cs-glow)" />
        <polygon
          points="32,6 39,22 57,23 43,35 47,53 32,43 17,53 21,35 7,23 25,22"
          fill="#FDE047"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <polygon
          points="32,14 36,26 48,26 38,34 42,46 32,39 22,46 26,34 16,26 28,26"
          fill="#C82832"
        />
        <circle cx="32" cy="31" r="6" fill="#FFFFFF" />
      </svg>
    );
  }

  return (
    <div className={`relative flex items-center justify-center ${className}`}>
      <svg viewBox="0 0 64 64" className="h-full w-full drop-shadow-[0_3px_4px_rgba(0,0,0,0.38)]" aria-hidden="true">
        <defs>
          <radialGradient id="cw-red-orb" cx="34%" cy="30%" r="68%">
            <stop offset="0%" stopColor="#FF8A8A" />
            <stop offset="45%" stopColor="#DC2626" />
            <stop offset="100%" stopColor="#7F1D1D" />
          </radialGradient>
          <radialGradient id="cw-green-orb" cx="34%" cy="30%" r="68%">
            <stop offset="0%" stopColor="#86EFAC" />
            <stop offset="45%" stopColor="#16A34A" />
            <stop offset="100%" stopColor="#064E3B" />
          </radialGradient>
          <linearGradient id="cw-star-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FEF9C3" />
            <stop offset="50%" stopColor="#FACC15" />
            <stop offset="100%" stopColor="#B45309" />
          </linearGradient>
          <linearGradient id="cw-ice-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#E0F2FE" />
            <stop offset="55%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#0369A1" />
          </linearGradient>
        </defs>

        {kind === 'red-ornament' ? (
          <>
            <rect x="26" y="7" width="12" height="8" rx="2.5" fill="#F4C152" stroke="#78350F" strokeWidth="1.5" />
            <circle cx="32" cy="36" r="21" fill="url(#cw-red-orb)" stroke="#FCA5A5" strokeWidth="1.6" />
            <path d="M13 38 Q32 46 51 38" fill="none" stroke="#F4C152" strokeWidth="3.2" strokeLinecap="round" opacity="0.9" />
            <ellipse cx="24" cy="27" rx="5.5" ry="3.5" transform="rotate(-28 24 27)" fill="#FFFFFF" opacity="0.65" />
          </>
        ) : null}

        {kind === 'green-ornament' ? (
          <>
            <rect x="26" y="7" width="12" height="8" rx="2.5" fill="#F4C152" stroke="#78350F" strokeWidth="1.5" />
            <polygon
              points="32,14 52,36 32,57 12,36"
              fill="url(#cw-green-orb)"
              stroke="#BBF7D0"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <circle cx="32" cy="36" r="6" fill="#F4C152" />
            <ellipse cx="24" cy="29" rx="4.5" ry="2.6" transform="rotate(-35 24 29)" fill="#FFFFFF" opacity="0.58" />
          </>
        ) : null}

        {kind === 'snowflake' ? (
          <g stroke="url(#cw-ice-grad)" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="32" y1="8" x2="32" y2="56" />
            <line x1="11" y1="20" x2="53" y2="44" />
            <line x1="53" y1="20" x2="11" y2="44" />
            <polyline points="25,15 32,21 39,15" fill="none" strokeWidth="3" />
            <polyline points="25,49 32,43 39,49" fill="none" strokeWidth="3" />
            <polyline points="14,29 22,26 19,18" fill="none" strokeWidth="2.8" />
            <polyline points="50,29 42,26 45,18" fill="none" strokeWidth="2.8" />
            <polyline points="14,35 22,38 19,46" fill="none" strokeWidth="2.8" />
            <polyline points="50,35 42,38 45,46" fill="none" strokeWidth="2.8" />
            <circle cx="32" cy="32" r="5" fill="#F0F9FF" stroke="#38BDF8" strokeWidth="2" />
          </g>
        ) : null}

        {kind === 'star' ? (
          <>
            <polygon
              points="32,7 39.5,22.5 56.5,24.8 44,36.8 47.2,53.8 32,45.6 16.8,53.8 20,36.8 7.5,24.8 24.5,22.5"
              fill="url(#cw-star-grad)"
              stroke="#FEF9C3"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <polygon
              points="32,16 36,26 45,27 38,34 40,44 32,39 24,44 26,34 19,27 28,26"
              fill="#FEF08A"
              opacity="0.55"
            />
          </>
        ) : null}

        {kind === 'candy-cane' ? (
          <g transform="rotate(14 32 32)">
            <path
              d="M23 54 L23 23 A10 10 0 0 1 43 23 L43 27"
              fill="none"
              stroke="#F8FAFC"
              strokeWidth="12"
              strokeLinecap="round"
            />
            <path
              d="M23 54 L23 23 A10 10 0 0 1 43 23 L43 27"
              fill="none"
              stroke="#DC2626"
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray="6 7"
            />
            <path
              d="M23 54 L23 23 A10 10 0 0 1 43 23 L43 27"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="2.2"
              strokeLinecap="round"
              opacity="0.45"
              transform="translate(-3 -1)"
            />
          </g>
        ) : null}

        {kind === 'present' ? (
          <>
            <rect x="13" y="25" width="38" height="29" rx="5" fill="#9333EA" stroke="#E9D5FF" strokeWidth="1.5" />
            <rect x="10" y="19" width="44" height="10" rx="3.5" fill="#A855F7" stroke="#F3E8FF" strokeWidth="1.5" />
            <rect x="28" y="19" width="8" height="35" fill="#F4C152" />
            <rect x="13" y="34" width="38" height="7" fill="#F4C152" />
            <ellipse cx="26" cy="15" rx="7" ry="4.5" transform="rotate(-22 26 15)" fill="#FDE047" />
            <ellipse cx="38" cy="15" rx="7" ry="4.5" transform="rotate(22 38 15)" fill="#FDE047" />
            <circle cx="32" cy="18" r="3.5" fill="#CA8A04" />
          </>
        ) : null}
      </svg>

      {/* Distinct visual overlays for special power-up tiles */}
      {special === 'line-h' ? (
        <span
          className="pointer-events-none absolute inset-x-0.5 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-[#FDE047] shadow-[0_0_8px_#FDE047]"
          aria-hidden="true"
        />
      ) : null}
      {special === 'line-v' ? (
        <span
          className="pointer-events-none absolute inset-y-0.5 left-1/2 w-1.5 -translate-x-1/2 rounded-full bg-[#FDE047] shadow-[0_0_8px_#FDE047]"
          aria-hidden="true"
        />
      ) : null}
      {special === 'bomb' ? (
        <span
          className="pointer-events-none absolute inset-0 rounded-xl border-2 border-[#FDE047] shadow-[0_0_12px_rgba(253,224,71,0.75)]"
          aria-hidden="true"
        />
      ) : null}
    </div>
  );
}

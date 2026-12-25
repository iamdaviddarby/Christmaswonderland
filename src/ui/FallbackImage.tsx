import { useState } from 'react';
import { Snowflake } from 'lucide-react';

interface FallbackImageProps {
  src: string;
  alt: string;
  className?: string;
  accentColor?: string;
  title?: string;
}

export function FallbackImage({
  src,
  alt,
  className = '',
  accentColor = '#F4C152',
  title,
}: FallbackImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#102740] via-[#0E2D24] to-[#0A1726] p-4 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Snowflake
          className="h-9 w-9 mb-2 opacity-80"
          style={{ color: accentColor }}
          aria-hidden="true"
        />
        {title ? (
          <span className="font-display text-sm font-semibold text-[#F8FAFC]/90">{title}</span>
        ) : null}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="eager"
      decoding="async"
    />
  );
}

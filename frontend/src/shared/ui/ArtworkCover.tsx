import {useState} from 'react';
import {Disc3} from 'lucide-react';
import {isSafeMediaUrl} from '@/src/shared/utils/format';

interface ArtworkCoverProps {
  src: string | null | undefined;
  alt: string;
  seed?: string;
  className?: string;
  rounded?: 'sm' | 'md' | 'lg' | 'full';
  showVinylFallback?: boolean;
}

const PALETTES = [
  {bg: 'from-[#E9E4DA] to-[#D8CFC2] dark:from-[#2B2926] dark:to-[#211F1D]', accent: '#D87865'},
  {bg: 'from-[#E2E6E2] to-[#CDD5CE] dark:from-[#252A26] dark:to-[#1D211E]', accent: '#6C8472'},
  {bg: 'from-[#E3E5EA] to-[#CFD4DD] dark:from-[#25272D] dark:to-[#1D1F24]', accent: '#687991'},
  {bg: 'from-[#ECE4DC] to-[#DFCFC0] dark:from-[#2D2824] dark:to-[#221E1B]', accent: '#B87D56'},
];

const RADIUS_CLASS = {
  sm: 'rounded',
  md: 'rounded-lg',
  lg: 'rounded-xl',
  full: 'rounded-full',
};

export function ArtworkCover({
  src,
  alt,
  seed = alt,
  className = 'w-12 h-12',
  rounded = 'md',
  showVinylFallback = true,
}: ArtworkCoverProps) {
  const [hasError, setHasError] = useState(false);
  const safeUrl = isSafeMediaUrl(src);
  const radius = RADIUS_CLASS[rounded];

  const hash = seed.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const palette = PALETTES[hash % PALETTES.length] ?? PALETTES[0]!;

  if (safeUrl && !hasError) {
    return (
      <div
        className={`relative overflow-hidden bg-[var(--sf-surface-muted)] shrink-0 ${radius} ${className}`}
      >
        <img
          src={safeUrl}
          alt={alt}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setHasError(true)}
          className="h-full w-full object-cover transition-transform duration-200 ease-out"
        />
      </div>
    );
  }

  return (
    <div
      role="img"
      aria-label={alt}
      className={`relative overflow-hidden bg-gradient-to-br ${palette.bg} flex items-center justify-center shrink-0 border border-[var(--sf-border)] ${radius} ${className}`}
    >
      {showVinylFallback ? (
        <svg
          viewBox="0 0 80 80"
          className="w-3/4 h-3/4 opacity-80"
          aria-hidden="true"
        >
          <circle
            cx="40"
            cy="40"
            r="34"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.18"
            strokeWidth="1.5"
          />
          <circle
            cx="40"
            cy="40"
            r="24"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.14"
            strokeWidth="1"
          />
          <circle
            cx="40"
            cy="40"
            r="14"
            fill="none"
            stroke={palette.accent}
            strokeOpacity="0.65"
            strokeWidth="2"
          />
          <circle cx="40" cy="40" r="3.5" fill={palette.accent} />
        </svg>
      ) : (
        <Disc3 className="w-1/2 h-1/2 text-[var(--sf-text-secondary)]" aria-hidden="true" />
      )}
    </div>
  );
}

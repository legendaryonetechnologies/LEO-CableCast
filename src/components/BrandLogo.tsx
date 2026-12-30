import { useState } from 'react';
import { cn } from '../domain/calculations';

interface BrandLogoProps {
  compact?: boolean;
  className?: string;
  src?: string;
}

export function BrandLogo({ compact = false, className, src = '/logo.png' }: BrandLogoProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className={cn('flex items-center gap-2.5 min-w-0', className)}>
      {!imgFailed ? (
        <img
          src={src}
          alt="Legendary One"
          onError={() => {
            if (src === '/logo.png') {
              setImgFailed(true);
            } else {
              setImgFailed(true);
            }
          }}
          className="h-8 w-8 rounded-lg object-contain bg-graphite-900/90 p-0.5 ring-1 ring-brand-gold-500/40 shrink-0"
        />
      ) : (
        <div
          aria-label="Legendary One"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-violet-600 text-xs font-bold text-white ring-1 ring-brand-gold-400/60"
        >
          L1
        </div>
      )}
      {!compact && (
        <div className="min-w-0 leading-tight">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-sm font-semibold tracking-tight text-white">
              LEO CableCast
            </span>
          </div>
          <p className="truncate text-[10px] font-medium text-brand-gold-300/90">
            Legendary One
          </p>
        </div>
      )}
    </div>
  );
}

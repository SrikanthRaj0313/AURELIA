import { Gem } from 'lucide-react';
import { useState } from 'react';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  objectPositionClass?: string;
  fallbackTitle?: string;
}

export function SafeImage({
  src,
  alt,
  className = '',
  objectPositionClass = 'object-center',
  fallbackTitle,
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#F4EFE6] via-[#EAE1D3] to-[#DDD1BE] text-[#8F6D38] p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Gem className="h-8 w-8 stroke-[1.3] opacity-70" />
        {fallbackTitle && (
          <span className="mt-2 font-display text-lg text-[#1F1B16]/80">{fallbackTitle}</span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} ${objectPositionClass}`}
    />
  );
}

import { useState } from 'react';
import { Building2 } from 'lucide-react';

interface LuxuryImageProps {
  src: string;
  alt: string;
  className?: string;
  label?: string;
}

export function LuxuryImage({ src, alt, className = '', label }: LuxuryImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#EAE7DF] via-[#DFDBD0] to-[#D2CEC0] text-[#52555A] p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Building2 className="w-8 h-8 mb-2 text-[#8E6D3B] stroke-[1.25]" />
        <span className="font-serif text-lg text-[#131517]">{label || alt}</span>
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
    />
  );
}

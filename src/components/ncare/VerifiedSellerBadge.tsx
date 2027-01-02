import { Check } from 'lucide-react';
import type { Language } from '../../types';

interface VerifiedSellerBadgeProps {
  verified: boolean;
  language: Language;
  size?: 'xs' | 'sm';
  className?: string;
}

/**
 * Displays a dark green circle (#0B4D2E) with white tick and "Verified Seller" label.
 * Strictly returns null when not verified (never shows "Not Verified" in red).
 */
export function VerifiedSellerBadge({
  verified,
  language,
  size = 'sm',
  className = '',
}: VerifiedSellerBadgeProps) {
  if (!verified) return null;
  const te = language === 'te';
  const label = te ? 'ధృవీకరించిన విక్రేత' : 'Verified Seller';

  if (size === 'xs') {
    return (
      <span
        className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-extrabold text-[#0B4D2E] ${className}`}
      >
        <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full bg-[#0B4D2E] text-white">
          <Check className="h-2.5 w-2.5" strokeWidth={3.5} />
        </span>
        <span className="text-[9.5px] leading-none">{label}</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap font-extrabold text-[#0B4D2E] ${className}`}
    >
      <span className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-[#0B4D2E] text-white shadow-xs">
        <Check className="h-3 w-3" strokeWidth={3.2} />
      </span>
      <span className="text-[11.5px] leading-none">{label}</span>
    </span>
  );
}

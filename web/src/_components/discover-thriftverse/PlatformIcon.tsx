import { Facebook, Instagram, Youtube } from 'lucide-react';
import type { ComponentType } from 'react';

/** lucide has no TikTok glyph, so that one is inline. */
function TikTok({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`fill-current ${className ?? ''}`} aria-hidden="true">
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 0 0-.79-.05 6.34 6.34 0 0 0-6.34 6.34 6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.33-6.34l-.01-8.69a8.17 8.17 0 0 0 4.78 1.52V4.7a4.85 4.85 0 0 1-1-.01z" />
    </svg>
  );
}

// lucide icons are forwardRef components, so they must be rendered as JSX -
// calling them as plain functions throws during render.
const ICONS: Record<string, ComponentType<{ className?: string }>> = {
  youtube: Youtube,
  instagram: Instagram,
  facebook: Facebook,
  tiktok: TikTok,
};

export default function PlatformIcon({
  platform,
  className = 'h-4 w-4',
}: {
  platform: string;
  className?: string;
}) {
  const Icon = ICONS[platform];
  if (!Icon) return null;
  return <Icon className={className} />;
}

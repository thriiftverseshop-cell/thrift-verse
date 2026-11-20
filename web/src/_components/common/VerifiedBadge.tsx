import { BadgeCheck } from 'lucide-react';

/**
 * The blue tick shown after a verified store's name, everywhere a store
 * appears. Size it with a height/width class; it defaults to body-text size.
 */
export default function VerifiedBadge({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <BadgeCheck
      role="img"
      aria-label="Verified store"
      className={`inline-block shrink-0 fill-blue-500 text-white ${className}`}
      strokeWidth={2.2}
    />
  );
}

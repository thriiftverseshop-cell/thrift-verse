import Link from 'next/link';
import { posterHref, type Poster } from '@/lib/posters';

/**
 * A poster's tap target: an internal link, a new tab for an outside site, or a
 * plain box when the poster isn't tappable on the website.
 */
export function PosterImageLink({
  poster,
  className,
  children,
}: {
  poster: Poster;
  className: string;
  children: React.ReactNode;
}) {
  const link = posterHref(poster);
  if (!link) {
    return (
      <div role="img" aria-label={poster.title} className={className}>
        {children}
      </div>
    );
  }
  if (link.external) {
    return (
      <a href={link.href} target="_blank" rel="noopener noreferrer" aria-label={poster.title} className={className}>
        {children}
      </a>
    );
  }
  return (
    <Link prefetch={false} href={link.href} aria-label={poster.title} className={className}>
      {children}
    </Link>
  );
}

/** "Coming soon" on a campaign that hasn't opened yet. */
export function PosterComingSoonTag({ className = '' }: { className?: string }) {
  return (
    <span
      className={`bg-surface text-primary absolute z-10 rounded-full px-2.5 py-1 text-[11px] font-bold shadow-[0_2px_8px_rgba(51,37,34,0.12)] ${className}`}
    >
      Coming soon
    </span>
  );
}

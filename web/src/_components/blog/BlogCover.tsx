import { BookOpen } from 'lucide-react';

/** Soft grounds for a post without a cover, picked from its slug so it keeps the same one everywhere. */
const TINTS = [
  'bg-tint-rose',
  'bg-tint-sky',
  'bg-tint-peach',
  'bg-tint-lilac',
  'bg-tint-sage',
  'bg-tint-butter',
  'bg-tint-slate',
  'bg-tint-sand',
];

function tintFor(slug: string): string {
  let hash = 0;
  for (const ch of slug) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return TINTS[hash % TINTS.length];
}

interface BlogCoverProps {
  slug: string;
  title: string;
  imageUrl: string | null;
  imageAlt: string | null;
  emoji: string | null;
  /** Sizing and rounding from the caller, e.g. "aspect-[16/10] rounded-2xl". */
  className?: string;
  /** The first cover on a page loads eagerly; the rest wait until scrolled to. */
  priority?: boolean;
}

/**
 * A post's cover: the uploaded image (cropped to fill), or — until one is
 * uploaded — the post's emoji (or a book) on a tint picked from its slug.
 */
export default function BlogCover({ slug, title, imageUrl, imageAlt, emoji, className = '', priority = false }: BlogCoverProps) {
  if (imageUrl) {
    return (
      <span className={`bg-fill relative block overflow-hidden ${className}`}>
        {/* Plain <img>: images are unoptimized site-wide (next.config.ts). */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl}
          alt={imageAlt || title}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </span>
    );
  }

  return (
    <span className={`${tintFor(slug)} flex items-center justify-center ${className}`} aria-hidden>
      <span className="bg-surface flex h-12 w-12 items-center justify-center rounded-full text-2xl transition-transform group-hover:scale-105">
        {emoji || <BookOpen className="h-5 w-5" strokeWidth={1.9} />}
      </span>
    </span>
  );
}

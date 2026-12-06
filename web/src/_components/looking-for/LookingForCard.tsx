'use client';

import RequestModal from '@/_components/explore/RequestModal';
import { PRODUCT_CATEGORIES } from '@/lib/constants/categories';
import { Search } from 'lucide-react';
import { useState } from 'react';

interface LookingForCardProps {
  /** `card`: a boxed prompt. `link`: one underlined line that fits under other content. */
  variant?: 'card' | 'link';
  title?: string;
  body?: string;
  /** Label on the button (card) or the whole line (link). */
  cta?: string;
  /** Starts the form with what the shopper was searching for or just missed. */
  initialQuery?: string;
  initialCategory?: string;
  className?: string;
}

/**
 * "Can't find it? Tell sellers what you want", for any page where a shopper may
 * have hit a dead end. It opens the same form as the Looking for page, right
 * where they are, so nobody is taken away from what they were doing.
 */
export default function LookingForCard({
  variant = 'card',
  title = "Can't find it?",
  body = "Tell sellers what you're after and they'll come to you. We'll message you on WhatsApp when there's a match.",
  cta = "Post what you're looking for",
  initialQuery = '',
  initialCategory = '',
  className = '',
}: LookingForCardProps) {
  const [open, setOpen] = useState(false);

  const modal = (
    <RequestModal
      open={open}
      onClose={() => setOpen(false)}
      categories={PRODUCT_CATEGORIES}
      initialQuery={initialQuery}
      initialCategory={initialCategory}
    />
  );

  if (variant === 'link') {
    return (
      <>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={`text-primary cursor-pointer text-sm font-semibold underline underline-offset-4 hover:opacity-70 ${className}`}
        >
          {cta}
        </button>
        {modal}
      </>
    );
  }

  return (
    <>
      {/* Container query: side by side only when the card itself is wide
          enough, so it stays readable in the narrow product-page column. */}
      <div className={`@container ${className}`}>
        <div className="bg-tint-butter flex flex-col items-start gap-4 rounded-3xl px-5 py-5 text-left @xl:flex-row @xl:items-center @xl:justify-between @xl:px-6">
          <div className="flex items-start gap-3.5">
            <span className="bg-surface text-primary flex h-11 w-11 shrink-0 items-center justify-center rounded-full">
              <Search className="h-5 w-5" strokeWidth={2} aria-hidden />
            </span>
            <div className="min-w-0">
              <b className="text-primary block text-base">{title}</b>
              <p className="text-primary/75 mt-0.5 max-w-md text-sm leading-relaxed">
                {body}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="bg-primary text-surface h-11 w-full shrink-0 cursor-pointer rounded-full px-6 text-sm font-bold @xl:w-auto"
          >
            {cta}
          </button>
        </div>
      </div>
      {modal}
    </>
  );
}

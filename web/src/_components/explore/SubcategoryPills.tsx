'use client';

import Link from 'next/link';
import { useState } from 'react';

export interface SubcategoryPill {
  key: string;
  label: string;
  /** Listings in it, shown after the label. */
  count?: number;
  active: boolean;
  /** A link (category pages, filtered on the server)… */
  href?: string;
  /** …or a button (/shop, filtered in the browser). */
  onClick?: () => void;
}

interface SubcategoryPillsProps {
  pills: SubcategoryPill[];
  className?: string;
  /** What the row narrows by, for screen readers. */
  label?: string;
  /**
   * Pills kept behind a last "More…" pill until it's pressed (brands: the
   * top 12 show, the rest wait).
   */
  more?: { label: string; pills: SubcategoryPill[] };
}

/**
 * One sideways row of pills, "All" first: sub-categories (app migration 071)
 * and brands (075). Renders nothing with fewer than two pills (just "All"
 * narrows nothing).
 */
export default function SubcategoryPills({
  pills,
  className = '',
  label = 'Sub-categories',
  more,
}: SubcategoryPillsProps) {
  const [showMore, setShowMore] = useState(false);
  const extra = more?.pills ?? [];
  if (pills.length + extra.length < 2) return null;

  const shown = showMore ? [...pills, ...extra] : pills;

  return (
    <nav
      aria-label={label}
      className={`hide-scrollbar flex gap-2 overflow-x-auto px-3 sm:flex-wrap sm:justify-center sm:px-5 ${className}`}
    >
      {shown.map((pill) => {
        const style = `inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] whitespace-nowrap transition-colors ${
          pill.active
            ? 'bg-primary text-surface font-bold'
            : 'bg-fill text-primary hover:bg-primary/10 font-semibold'
        }`;
        const body = (
          <>
            {pill.label}
            {pill.count !== undefined && (
              <span className={`tabular-nums ${pill.active ? 'opacity-70' : 'text-muted'}`}>
                {pill.count}
              </span>
            )}
          </>
        );
        return pill.href ? (
          <Link
            key={pill.key}
            href={pill.href}
            scroll={false}
            aria-current={pill.active ? 'page' : undefined}
            className={style}
          >
            {body}
          </Link>
        ) : (
          <button
            key={pill.key}
            type="button"
            onClick={pill.onClick}
            aria-pressed={pill.active}
            className={`${style} cursor-pointer`}
          >
            {body}
          </button>
        );
      })}
      {more && extra.length > 0 && !showMore && (
        <button
          type="button"
          onClick={() => setShowMore(true)}
          className="bg-fill text-primary hover:bg-primary/10 inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold whitespace-nowrap transition-colors"
        >
          {more.label}
          <span className="text-muted tabular-nums">{extra.length}</span>
        </button>
      )}
    </nav>
  );
}

'use client';

import type { CatalogueProduct } from '@/lib/seo/catalogue-types';
import {
  filterProductsByCategory,
  filterProductsByPriceRange,
  sortProducts,
} from '@/utils/exploreHelpers';
import { DiscoverModal } from '@/_components/explore';
import { ChevronLeft, SlidersHorizontal } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import RevealShuffle from './RevealShuffle';

interface DiscoverResultsProps {
  initialProducts: CatalogueProduct[];
}

/** Deterministic shuffle so "surprise" ordering is stable between SSR and
 *  client (no hydration mismatch) yet feels random per set of criteria. */
function seededShuffle<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  let s = seed || 1;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export default function DiscoverResults({
  initialProducts,
}: DiscoverResultsProps) {
  const params = useSearchParams();

  // "Adjust" reopens the same discover quiz so shoppers can re-pick filters
  // without going back to /explore.
  const [adjustOpen, setAdjustOpen] = useState(false);

  // Categories + conditions for the quiz, derived from the products on hand.
  const categoryNames = useMemo(
    () =>
      Array.from(new Set(initialProducts.map((p) => p.category).filter(Boolean))).sort(),
    [initialProducts]
  );
  const availableConditions = useMemo(
    () =>
      Array.from(
        new Set(
          initialProducts
            .map((p) => p.condition)
            .filter((c): c is string => Boolean(c))
        )
      ).sort(),
    [initialProducts]
  );

  const category = params.get('category');
  const min = params.get('min');
  const max = params.get('max');
  const intent = params.get('intent') || 'surprise';
  const condition = params.get('condition');

  const matched = useMemo(() => {
    let list = initialProducts;

    if (category) list = filterProductsByCategory(list, [category]);

    if (min != null || max != null) {
      list = filterProductsByPriceRange(list, {
        min: min != null ? Number(min) : 0,
        max: max != null ? Number(max) : Number.MAX_SAFE_INTEGER,
      });
    }

    if (condition) list = list.filter((p) => p.condition === condition);

    if (intent === 'newest') return sortProducts(list, 'newest');
    if (intent === 'value') return sortProducts(list, 'price-low');

    // surprise - seed from the criteria so it's deterministic per query
    const seed = `${category}|${min}|${max}|${condition}`
      .split('')
      .reduce((acc, c) => acc + c.charCodeAt(0), 7);
    return seededShuffle(list, seed);
  }, [initialProducts, category, min, max, condition, intent]);

  const criteriaChips = useMemo(() => {
    const chips: string[] = [];
    if (category) chips.push(category);
    if (min != null || max != null) {
      if (min != null && max != null) chips.push(`Rs ${min}–${max}`);
      else if (max != null) chips.push(`Under Rs ${max}`);
      else if (min != null) chips.push(`Rs ${min}+`);
    }
    chips.push(
      intent === 'newest'
        ? 'Newest drops'
        : intent === 'value'
          ? 'Best value'
          : 'Surprise mix'
    );
    if (condition) chips.push(condition);
    return chips;
  }, [category, min, max, intent, condition]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      {/* Criteria header */}
      <div className="mb-8 sm:mb-10">
        <Link
          href="/shop"
          className="text-primary/60 hover:text-primary mb-4 inline-flex items-center gap-1.5 font-sans text-sm font-semibold transition-colors"
        >
          <ChevronLeft className="h-4 w-4" strokeWidth={2.4} />
          Back to explore
        </Link>
        <p className="text-secondary mb-1.5 font-sans text-[11px] font-semibold tracking-[0.2em] uppercase sm:text-xs">
          Your personalized picks
        </p>
        <h1 className="font-heading text-primary text-2xl font-black tracking-tight sm:text-4xl">
          Matched to your taste
        </h1>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {criteriaChips.map((chip) => (
            <span
              key={chip}
              className="border-border/70 bg-surface text-primary/75 rounded-full border px-3 py-1 font-sans text-xs font-semibold"
            >
              {chip}
            </span>
          ))}
          <button
            type="button"
            onClick={() => setAdjustOpen(true)}
            className="text-primary/60 hover:text-primary inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 font-sans text-xs font-semibold underline-offset-4 transition-colors hover:underline"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={2.4} />
            Adjust
          </button>
        </div>
      </div>

      {matched.length === 0 ? (
        <EmptyMatches onAdjust={() => setAdjustOpen(true)} />
      ) : (
        <RevealShuffle products={matched} />
      )}

      <DiscoverModal
        key={adjustOpen ? 'adjust-open' : 'adjust-closed'}
        open={adjustOpen}
        onClose={() => setAdjustOpen(false)}
        categories={categoryNames}
        conditions={availableConditions}
      />
    </div>
  );
}

function EmptyMatches({ onAdjust }: { onAdjust: () => void }) {
  return (
    <div className="border-border/60 bg-surface mx-auto flex max-w-xl flex-col items-center rounded-3xl border border-dashed px-6 py-16 text-center sm:px-10 sm:py-20">
      <h2 className="font-heading text-primary mb-2 text-xl font-bold tracking-tight sm:text-2xl">
        No matches for that combo yet
      </h2>
      <p className="text-primary/70 mb-7 max-w-sm font-sans text-sm leading-relaxed sm:text-base">
        Try widening your budget or leaving the condition open. New finds land
        on Thriftverse every week.
      </p>
      <button
        type="button"
        onClick={onAdjust}
        className="bg-primary text-surface hover:bg-primary/90 inline-flex cursor-pointer items-center gap-2 rounded-full px-6 py-3 font-sans text-sm font-bold tracking-wide shadow-sm transition-colors"
      >
        <SlidersHorizontal className="h-4 w-4" strokeWidth={2.5} />
        Adjust my picks
      </button>
    </div>
  );
}

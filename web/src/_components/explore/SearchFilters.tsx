'use client';

import type { CatalogueProduct } from '@/lib/seo/catalogue-types';
import { SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export type FilterSort = 'newest' | 'price-low' | 'price-high';

export interface ProductFilters {
  size: string[];
  brand: string[];
  condition: string[];
  colour: string[];
  city: string[];
  price: string | null;
  video: boolean;
  sort: FilterSort;
}

export const NO_FILTERS: ProductFilters = {
  size: [],
  brand: [],
  condition: [],
  colour: [],
  city: [],
  price: null,
  video: false,
  sort: 'newest',
};

const PRICES: Array<{ id: string; label: string; min: number; max: number }> = [
  { id: 'u500', label: 'Under NPR 500', min: 0, max: 500 },
  { id: '500-1000', label: 'NPR 500–1,000', min: 500, max: 1000 },
  { id: '1000-2500', label: 'NPR 1,000–2,500', min: 1000, max: 2500 },
  { id: '2500-5000', label: 'NPR 2,500–5,000', min: 2500, max: 5000 },
  { id: 'o5000', label: 'Over NPR 5,000', min: 5000, max: Infinity },
];

const SORTS: Array<{ id: FilterSort; label: string }> = [
  { id: 'newest', label: 'Newest' },
  { id: 'price-low', label: 'Price: low to high' },
  { id: 'price-high', label: 'Price: high to low' },
];

type ListKey = 'size' | 'brand' | 'condition' | 'colour' | 'city';

const LIST_LABELS: Record<ListKey, string> = {
  size: 'Size',
  brand: 'Brand',
  condition: 'Condition',
  colour: 'Colour',
  city: 'Seller city',
};

export interface FilterContext {
  /** The seller's district, for the city filter. */
  districtOf: (product: CatalogueProduct) => string | null;
  /** Products tagged in a video. */
  videoIds: Set<string>;
}

const detail = (product: CatalogueProduct, key: string) => {
  const value = product.details?.[key];
  return value != null && String(value).trim() ? String(value).trim() : null;
};

function valueOf(product: CatalogueProduct, key: ListKey, context: FilterContext) {
  if (key === 'condition') return product.condition;
  if (key === 'city') return context.districtOf(product);
  return detail(product, key === 'colour' ? 'color' : key);
}

/** Only values that some listing actually has, most common first. */
function optionsFor(products: CatalogueProduct[], key: ListKey, context: FilterContext) {
  const counts = new Map<string, number>();
  for (const product of products) {
    const value = valueOf(product, key, context);
    if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 16)
    .map(([value]) => value);
}

export function applyFilters(
  products: CatalogueProduct[],
  filters: ProductFilters,
  context: FilterContext
) {
  const price = PRICES.find((p) => p.id === filters.price);
  const filtered = products.filter((product) => {
    for (const key of Object.keys(LIST_LABELS) as ListKey[]) {
      const wanted = filters[key];
      if (wanted.length > 0 && !wanted.includes(valueOf(product, key, context) ?? '')) {
        return false;
      }
    }
    if (price && (product.price < price.min || product.price >= price.max)) return false;
    return !filters.video || context.videoIds.has(product.id);
  });
  if (filters.sort === 'price-low') return [...filtered].sort((a, b) => a.price - b.price);
  if (filters.sort === 'price-high') return [...filtered].sort((a, b) => b.price - a.price);
  return filtered;
}

export function filtersApplied(filters: ProductFilters) {
  return (
    (Object.keys(LIST_LABELS) as ListKey[]).some((key) => filters[key].length > 0) ||
    filters.price !== null ||
    filters.video
  );
}

const PILL = 'inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full px-[18px] text-sm font-semibold';
const pill = (on: boolean) => `${PILL} ${on ? 'bg-primary text-surface' : 'bg-fill text-primary'}`;
const OPTION = 'h-11 cursor-pointer rounded-full px-4 text-sm font-semibold';
const option = (on: boolean) => `${OPTION} ${on ? 'bg-primary text-surface' : 'bg-fill text-primary'}`;

interface SearchFiltersProps {
  /** What the search and category matched, before these filters. */
  products: CatalogueProduct[];
  filters: ProductFilters;
  onChange: (filters: ProductFilters) => void;
  context: FilterContext;
  resultCount: number;
}

type Open = ListKey | 'price' | 'sort' | 'all' | null;

/**
 * The results page's filter row: a pill per filter that opens a small panel,
 * and the applied values as chips underneath. Every option comes from the
 * listings themselves, so nothing offered can lead to an empty page by design.
 */
export default function SearchFilters({
  products,
  filters,
  onChange,
  context,
  resultCount,
}: SearchFiltersProps) {
  const [open, setOpen] = useState<Open>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(null);
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const lists = (Object.keys(LIST_LABELS) as ListKey[])
    .map((key) => ({ key, options: optionsFor(products, key, context) }))
    .filter((list) => list.options.length > 0);
  const hasVideos = products.some((product) => context.videoIds.has(product.id));

  const toggle = (key: ListKey, value: string) =>
    onChange({
      ...filters,
      [key]: filters[key].includes(value)
        ? filters[key].filter((v) => v !== value)
        : [...filters[key], value],
    });

  const pillLabel = (key: ListKey) => {
    const chosen = filters[key];
    if (chosen.length === 0) return LIST_LABELS[key];
    return `${LIST_LABELS[key]}: ${chosen.length === 1 ? chosen[0] : chosen.length}`;
  };

  const sectionFor = (key: Exclude<Open, 'all' | null>) => {
    if (key === 'price') {
      return (
        <Section key="price" title="Price">
          {PRICES.map((range) => (
            <button
              key={range.id}
              type="button"
              aria-pressed={filters.price === range.id}
              onClick={() => onChange({ ...filters, price: filters.price === range.id ? null : range.id })}
              className={option(filters.price === range.id)}
            >
              {range.label}
            </button>
          ))}
        </Section>
      );
    }
    if (key === 'sort') {
      return (
        <Section key="sort" title="Sort">
          {SORTS.map((sort) => (
            <button
              key={sort.id}
              type="button"
              aria-pressed={filters.sort === sort.id}
              onClick={() => onChange({ ...filters, sort: sort.id })}
              className={option(filters.sort === sort.id)}
            >
              {sort.label}
            </button>
          ))}
        </Section>
      );
    }
    const list = lists.find((l) => l.key === key);
    if (!list) return null;
    return (
      <Section
        key={key}
        title={LIST_LABELS[key]}
        note={key === 'size' ? 'Sizes vary by brand. Check each listing’s details.' : undefined}
      >
        {list.options.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={filters[key].includes(value)}
            onClick={() => toggle(key, value)}
            className={option(filters[key].includes(value))}
          >
            {value}
          </button>
        ))}
      </Section>
    );
  };

  const clearOpen = () => {
    if (open === 'all') onChange({ ...NO_FILTERS, sort: filters.sort });
    else if (open === 'price') onChange({ ...filters, price: null });
    else if (open === 'sort') onChange({ ...filters, sort: 'newest' });
    else if (open) onChange({ ...filters, [open]: [] });
  };

  const applied: Array<{ label: string; remove: () => void }> = [
    ...lists.flatMap(({ key }) =>
      filters[key].map((value) => ({
        label: key === 'size' ? `Size ${value}` : value,
        remove: () => toggle(key, value),
      }))
    ),
    ...(filters.price
      ? [{ label: PRICES.find((p) => p.id === filters.price)?.label ?? '', remove: () => onChange({ ...filters, price: null }) }]
      : []),
    ...(filters.video ? [{ label: 'Has video', remove: () => onChange({ ...filters, video: false }) }] : []),
  ];

  return (
    <div ref={boxRef} className="relative">
      <div className="hide-scrollbar -mx-3 flex gap-2 overflow-x-auto px-3 sm:mx-0 sm:flex-wrap sm:justify-center sm:px-0">
        <button type="button" aria-expanded={open === 'all'} onClick={() => setOpen(open === 'all' ? null : 'all')} className={pill(false)}>
          <SlidersHorizontal className="h-4 w-4" strokeWidth={2} aria-hidden />
          All filters
        </button>
        {lists.map(({ key }) => (
          <button
            key={key}
            type="button"
            aria-expanded={open === key}
            onClick={() => setOpen(open === key ? null : key)}
            className={pill(filters[key].length > 0)}
          >
            {pillLabel(key)} {open === key ? '▴' : '▾'}
          </button>
        ))}
        <button
          type="button"
          aria-expanded={open === 'price'}
          onClick={() => setOpen(open === 'price' ? null : 'price')}
          className={pill(filters.price !== null)}
        >
          {filters.price ? PRICES.find((p) => p.id === filters.price)?.label : 'Price'} {open === 'price' ? '▴' : '▾'}
        </button>
        {hasVideos && (
          <button
            type="button"
            aria-pressed={filters.video}
            onClick={() => onChange({ ...filters, video: !filters.video })}
            className={pill(filters.video)}
          >
            Has video
          </button>
        )}
        <button
          type="button"
          aria-expanded={open === 'sort'}
          onClick={() => setOpen(open === 'sort' ? null : 'sort')}
          className={pill(false)}
        >
          Sort: {SORTS.find((s) => s.id === filters.sort)?.label} {open === 'sort' ? '▴' : '▾'}
        </button>
      </div>

      {open && (
        <div
          role="dialog"
          aria-label={open === 'all' ? 'All filters' : open}
          className="bg-surface border-border absolute top-full left-1/2 z-30 mt-3 flex max-h-[70vh] w-[min(360px,calc(100vw-24px))] -translate-x-1/2 flex-col gap-3.5 overflow-y-auto rounded-3xl border p-5 text-left shadow-[0_18px_50px_-20px_rgba(51,37,34,0.35)]"
        >
          {open === 'all'
            ? [...lists.map((l) => l.key), 'price' as const, 'sort' as const].map((key) => sectionFor(key))
            : sectionFor(open)}
          <div className="flex gap-2">
            <button type="button" onClick={clearOpen} className="bg-fill h-11 flex-1 cursor-pointer rounded-full font-semibold">
              Clear
            </button>
            <button
              type="button"
              onClick={() => setOpen(null)}
              className="bg-primary text-surface h-11 flex-[2] cursor-pointer rounded-full font-semibold"
            >
              Show {resultCount} {resultCount === 1 ? 'item' : 'items'}
            </button>
          </div>
        </div>
      )}

      {applied.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-2 pt-3.5 text-[13px]">
          <span className="text-muted">
            {resultCount} {resultCount === 1 ? 'result' : 'results'} for
          </span>
          {applied.map((chip) => (
            <button
              key={chip.label}
              type="button"
              aria-label={`Remove ${chip.label}`}
              onClick={chip.remove}
              className="border-line bg-surface inline-flex h-[30px] cursor-pointer items-center gap-1.5 rounded-full border pr-2.5 pl-3 font-semibold"
            >
              {chip.label}
              <X className="h-3.5 w-3.5" strokeWidth={2.4} aria-hidden />
            </button>
          ))}
          <button
            type="button"
            onClick={() => onChange({ ...NO_FILTERS, sort: filters.sort })}
            className="cursor-pointer px-1.5 font-bold underline"
          >
            Clear all
          </button>
        </div>
      )}
    </div>
  );
}

function Section({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2.5">
      <b className="text-base">{title}</b>
      <div className="flex flex-wrap gap-2">{children}</div>
      {note && <span className="text-muted text-xs leading-normal">{note}</span>}
    </div>
  );
}

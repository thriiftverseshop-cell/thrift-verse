'use client';

import { CATEGORY_ICONS } from '@/lib/category-icons';
import type { CatalogueProduct } from '@/lib/seo/catalogue-types';
import { getOriginalPrice } from '@/utils/formatPrice';
import { Check, ChevronDown, LayoutGrid, Tag } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export type FilterSort = 'newest' | 'price-low' | 'price-high' | 'saving';

export interface ProductFilters {
  size: string[];
  condition: string[];
  city: string[];
  /** NPR, inclusive. */
  min: number;
  /** NPR, inclusive; null is no upper limit. */
  max: number | null;
  video: boolean;
  sort: FilterSort;
}

export const NO_FILTERS: ProductFilters = {
  size: [],
  condition: [],
  city: [],
  min: 0,
  max: null,
  video: false,
  sort: 'newest',
};

export const SORTS: Array<{ id: FilterSort; label: string }> = [
  { id: 'newest', label: 'Newest' },
  { id: 'price-low', label: 'Price: low to high' },
  { id: 'price-high', label: 'Price: high to low' },
  { id: 'saving', label: 'Biggest saving' },
];

const PRESETS: Array<{ label: string; min: number; max: number | null }> = [
  { label: 'Under 500', min: 0, max: 500 },
  { label: '500–1,000', min: 500, max: 1000 },
  { label: '1,000–2,500', min: 1000, max: 2500 },
  { label: '2,500–10,000', min: 2500, max: 10000 },
  { label: '10,000+', min: 10000, max: null },
];

// The price histogram's bucket edges, and the stops the range slider snaps to.
// The last stop is "no limit".
const EDGES = [0, 250, 500, 750, 1000, 1500, 2000, 2500, 3500, 5000, 7500, 10000];
const LAST_STOP = EDGES.length;

type ListKey = 'size' | 'condition' | 'city';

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
  return detail(product, 'size');
}

/** Only values that some listing actually has, most common first, with counts. */
function optionsFor(products: CatalogueProduct[], key: ListKey, context: FilterContext) {
  const counts = new Map<string, number>();
  for (const product of products) {
    const value = valueOf(product, key, context);
    if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 24)
    .map(([value, count]) => ({ value, count }));
}

const savingOf = (product: CatalogueProduct) => {
  const original = getOriginalPrice(product.details, product.price);
  return original ? (original - product.price) / original : 0;
};

export function applyFilters(
  products: CatalogueProduct[],
  filters: ProductFilters,
  context: FilterContext
) {
  const filtered = products.filter((product) => {
    for (const key of ['size', 'condition', 'city'] as ListKey[]) {
      const wanted = filters[key];
      if (wanted.length > 0 && !wanted.includes(valueOf(product, key, context) ?? '')) {
        return false;
      }
    }
    if (product.price < filters.min) return false;
    if (filters.max !== null && product.price > filters.max) return false;
    return !filters.video || context.videoIds.has(product.id);
  });
  if (filters.sort === 'price-low') return [...filtered].sort((a, b) => a.price - b.price);
  if (filters.sort === 'price-high') return [...filtered].sort((a, b) => b.price - a.price);
  if (filters.sort === 'saving') return [...filtered].sort((a, b) => savingOf(b) - savingOf(a));
  return filtered;
}

export function filtersApplied(filters: ProductFilters) {
  return (
    filters.size.length > 0 ||
    filters.condition.length > 0 ||
    filters.city.length > 0 ||
    filters.min > 0 ||
    filters.max !== null ||
    filters.video
  );
}

const npr = (n: number) => n.toLocaleString('en-IN');
const more = (values: string[]) =>
  values.length === 0 ? '' : values[0] + (values.length > 1 ? ` +${values.length - 1}` : '');

/** The slider stop for a price: the last edge at or below it. */
const stopOf = (value: number | null) => {
  if (value === null) return LAST_STOP;
  let k = 0;
  while (k < EDGES.length - 1 && value >= EDGES[k + 1]) k++;
  return k;
};

/** Category wording for the size filter. */
function sizeCopy(category: string | null) {
  if (category === 'Shoes') {
    return { title: 'Shoe size', hint: 'As the seller listed it. Insole length is in the listing.' };
  }
  return { title: 'Size', hint: 'Sizes vary by brand. Check each listing’s measurements.' };
}

type PopKey = 'category' | 'price' | ListKey | 'sort';

interface SearchFiltersProps {
  /** What the search and category matched, before these filters. */
  products: CatalogueProduct[];
  filters: ProductFilters;
  onChange: (filters: ProductFilters) => void;
  context: FilterContext;
  resultCount: number;
  categories: string[];
  selectedCategories: string[];
  onCategoriesChange: (categories: string[]) => void;
  /** Shown between the filter pills and Sort (the scrolled bar's search). */
  middle?: React.ReactNode;
}

/**
 * Explore's sticky toolbar: the category picker, a pill per filter that opens
 * a small panel, "Has video", and sort. Every list option comes from the
 * listings themselves, so nothing offered leads to an empty page by design.
 *
 * The panels render outside the pill row: the row scrolls sideways on a phone,
 * and a scrolling box would clip anything positioned inside it.
 */
export default function SearchFilters({
  products,
  filters,
  onChange,
  context,
  resultCount,
  categories,
  selectedCategories,
  onCategoriesChange,
  middle,
}: SearchFiltersProps) {
  const [open, setOpen] = useState<{ key: PopKey; left: number; width: number } | null>(null);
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

  const toggleOpen = (key: PopKey, alignRight = false) => (e: React.MouseEvent<HTMLButtonElement>) => {
    if (open?.key === key) {
      setOpen(null);
      return;
    }
    const box = boxRef.current?.getBoundingClientRect();
    const button = e.currentTarget.getBoundingClientRect();
    if (!box) return;
    const width = Math.min(key === 'category' ? 380 : key === 'sort' ? 240 : 340, box.width);
    const want = alignRight ? button.right - box.left - width : button.left - box.left;
    setOpen({ key, width, left: Math.max(0, Math.min(want, box.width - width)) });
  };

  const singleCategory = selectedCategories.length === 1 ? selectedCategories[0] : null;
  const sizeOptions = singleCategory ? optionsFor(products, 'size', context) : [];
  // Size stands in for condition once a category with sizes is picked.
  const sideKey: ListKey = sizeOptions.length > 0 ? 'size' : 'condition';
  const side = sideKey === 'size' ? sizeCopy(singleCategory) : { title: 'Condition', hint: 'Every listing shows photos of any flaw.' };
  const lists: Record<ListKey, Array<{ value: string; count: number }>> = {
    size: sizeOptions,
    condition: sideKey === 'condition' ? optionsFor(products, 'condition', context) : [],
    city: optionsFor(products, 'city', context),
  };
  const hasVideos = products.some((product) => context.videoIds.has(product.id));

  const toggle = (key: ListKey, value: string) =>
    onChange({
      ...filters,
      [key]: filters[key].includes(value)
        ? filters[key].filter((v) => v !== value)
        : [...filters[key], value],
    });

  const priceSet = filters.min > 0 || filters.max !== null;
  const priceLabel = priceSet
    ? `NPR ${npr(filters.min)}${filters.max === null ? '+' : `–${npr(filters.max)}`}`
    : 'Price';
  const anyActive = filtersApplied(filters);
  const CategoryIcon = singleCategory ? (CATEGORY_ICONS[singleCategory] ?? Tag) : LayoutGrid;
  const categoryLabel =
    selectedCategories.length === 0
      ? 'All categories'
      : selectedCategories.length === 1
        ? selectedCategories[0]
        : `${selectedCategories.length} categories`;

  const pill = (key: Exclude<PopKey, 'category' | 'sort'>, label: string, active: boolean) => (
    <button
      type="button"
      onClick={toggleOpen(key)}
      aria-expanded={open?.key === key}
      aria-haspopup="dialog"
      className={`inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full pr-3.5 pl-[18px] text-sm font-semibold whitespace-nowrap ${
        active ? 'bg-primary text-surface' : 'bg-fill text-primary hover:bg-primary/10'
      }`}
    >
      {label}
      <ChevronDown
        className={`h-3.5 w-3.5 transition-transform ${open?.key === key ? 'rotate-180' : ''}`}
        strokeWidth={2.4}
        aria-hidden
      />
    </button>
  );

  const panelFooter = (clear: () => void) => (
    <div className="flex gap-2 pt-1">
      <button type="button" onClick={clear} className="bg-fill h-[46px] flex-1 cursor-pointer rounded-full text-sm font-bold">
        Clear
      </button>
      <button
        type="button"
        onClick={() => setOpen(null)}
        className="bg-primary text-surface h-[46px] flex-[2] cursor-pointer rounded-full text-sm font-bold"
      >
        Show {resultCount} {resultCount === 1 ? 'piece' : 'pieces'}
      </button>
    </div>
  );

  const panelHead = (title: string, hint: string) => (
    <div>
      <b className="text-base">{title}</b>
      <span className="text-muted mt-0.5 block text-xs">{hint}</span>
    </div>
  );

  const listPanel = (key: ListKey, title: string, hint: string, grid: boolean) => (
    <>
      {panelHead(title, hint)}
      {grid ? (
        <div className="grid max-h-[260px] grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4">
          {lists[key].map(({ value }) => {
            const on = filters[key].includes(value);
            return (
              <button
                key={value}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(key, value)}
                className={`h-11 cursor-pointer truncate rounded-full px-2 text-[13px] font-bold ${
                  on ? 'bg-primary text-surface' : 'bg-fill text-primary'
                }`}
              >
                {value}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="flex max-h-[260px] flex-col overflow-y-auto">
          {lists[key].map(({ value, count }) => {
            const on = filters[key].includes(value);
            return (
              <button
                key={value}
                type="button"
                role="checkbox"
                aria-checked={on}
                onClick={() => toggle(key, value)}
                className="hover:bg-panel flex h-[42px] shrink-0 cursor-pointer items-center gap-3 rounded-[10px] px-1 text-left text-sm"
              >
                <span
                  aria-hidden
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-[1.5px] ${
                    on ? 'border-primary bg-primary' : 'border-line bg-surface'
                  }`}
                >
                  {on && <Check className="text-surface h-3 w-3" strokeWidth={3} />}
                </span>
                <span className="flex-1">{value}</span>
                <span className="text-muted text-xs">{count}</span>
              </button>
            );
          })}
        </div>
      )}
      {panelFooter(() => onChange({ ...filters, [key]: [] }))}
    </>
  );

  // Histogram of what the current results cost, one bar per slider step.
  const bins = EDGES.map((lo, k) => {
    const hi = k + 1 < EDGES.length ? EDGES[k + 1] : Infinity;
    return products.filter((p) => p.price >= lo && p.price < hi).length;
  });
  const peak = Math.max(1, ...bins);
  const loStop = stopOf(filters.min);
  const hiStop = stopOf(filters.max);
  const setStops = (lo: number, hi: number) =>
    onChange({
      ...filters,
      min: EDGES[Math.min(lo, EDGES.length - 1)] ?? 0,
      max: hi >= LAST_STOP ? null : EDGES[hi],
    });

  const pricePanel = (
    <>
      {panelHead('Price range', 'Second-hand prices in NPR. Delivery is added at checkout.')}
      <div aria-hidden className="flex h-12 items-end gap-[3px] px-[9px]">
        {bins.map((count, k) => (
          <span
            key={EDGES[k]}
            className={`flex-1 rounded-t-[3px] ${k >= loStop && k < hiStop ? 'bg-primary' : 'bg-line'}`}
            style={{ height: `${Math.max(8, Math.round((count / peak) * 100))}%` }}
          />
        ))}
      </div>
      <div className="range-dual relative -mt-3 h-5">
        <span aria-hidden className="bg-fill absolute inset-x-[9px] top-2 h-1 rounded-full" />
        <span
          aria-hidden
          className="bg-primary absolute top-2 h-1 rounded-full"
          style={{
            left: `calc(9px + (100% - 18px) * ${loStop / LAST_STOP})`,
            right: `calc(9px + (100% - 18px) * ${1 - hiStop / LAST_STOP})`,
          }}
        />
        <input
          type="range"
          min={0}
          max={LAST_STOP}
          step={1}
          value={loStop}
          aria-label="Minimum price"
          aria-valuetext={`NPR ${npr(EDGES[loStop] ?? 0)}`}
          onChange={(e) => setStops(Math.min(Number(e.target.value), hiStop - 1), hiStop)}
        />
        <input
          type="range"
          min={0}
          max={LAST_STOP}
          step={1}
          value={hiStop}
          aria-label="Maximum price"
          aria-valuetext={hiStop >= LAST_STOP ? 'No limit' : `NPR ${npr(EDGES[hiStop])}`}
          onChange={(e) => setStops(loStop, Math.max(Number(e.target.value), loStop + 1))}
        />
      </div>
      <div className="flex items-center gap-2">
        <label className="border-line flex h-12 flex-1 flex-col justify-center rounded-[14px] border px-3">
          <span className="text-muted text-[11px]">Min (NPR)</span>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            value={filters.min || ''}
            placeholder="0"
            onChange={(e) => onChange({ ...filters, min: Math.max(0, Number(e.target.value) || 0) })}
            className="w-full bg-transparent text-sm font-bold outline-none"
          />
        </label>
        <span aria-hidden className="text-muted">–</span>
        <label className="border-line flex h-12 flex-1 flex-col justify-center rounded-[14px] border px-3">
          <span className="text-muted text-[11px]">Max (NPR)</span>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            value={filters.max ?? ''}
            placeholder="No limit"
            onChange={(e) =>
              onChange({ ...filters, max: e.target.value === '' ? null : Math.max(0, Number(e.target.value) || 0) })
            }
            className="w-full bg-transparent text-sm font-bold outline-none"
          />
        </label>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {PRESETS.map((preset) => {
          const on = filters.min === preset.min && filters.max === preset.max;
          return (
            <button
              key={preset.label}
              type="button"
              aria-pressed={on}
              onClick={() => onChange({ ...filters, min: preset.min, max: preset.max })}
              className={`h-[34px] cursor-pointer rounded-full px-3 text-[13px] font-semibold ${
                on ? 'bg-primary text-surface' : 'bg-fill text-primary'
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>
      {panelFooter(() => onChange({ ...filters, min: 0, max: null }))}
    </>
  );

  const categoryPanel = (
    <div className="grid grid-cols-2 gap-1">
      {[null, ...categories].map((category) => {
        const on = category === null ? selectedCategories.length === 0 : selectedCategories.includes(category);
        const Icon = category === null ? LayoutGrid : (CATEGORY_ICONS[category] ?? Tag);
        return (
          <button
            key={category ?? 'all'}
            type="button"
            aria-pressed={on}
            onClick={() => {
              onCategoriesChange(category === null ? [] : [category]);
              setOpen(null);
            }}
            className={`flex h-12 cursor-pointer items-center gap-2.5 rounded-[14px] px-2 text-left text-sm ${
              on ? 'bg-fill font-bold' : 'hover:bg-panel font-medium'
            }`}
          >
            <span
              aria-hidden
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                on ? 'bg-primary text-surface' : 'bg-fill text-primary'
              }`}
            >
              <Icon className="h-4 w-4" strokeWidth={2} />
            </span>
            <span className="min-w-0 truncate">{category ?? 'All categories'}</span>
          </button>
        );
      })}
    </div>
  );

  const sortPanel = (
    <div role="listbox" aria-label="Sort by" className="flex flex-col">
      {SORTS.map((sort) => {
        const on = filters.sort === sort.id;
        return (
          <button
            key={sort.id}
            type="button"
            role="option"
            aria-selected={on}
            onClick={() => {
              onChange({ ...filters, sort: sort.id });
              setOpen(null);
            }}
            className={`h-10 cursor-pointer rounded-[10px] px-3 text-left text-sm ${
              on ? 'bg-fill font-bold' : 'hover:bg-panel font-medium'
            }`}
          >
            {sort.label}
          </button>
        );
      })}
    </div>
  );

  const panels: Record<PopKey, React.ReactNode> = {
    category: categoryPanel,
    price: pricePanel,
    city: listPanel('city', 'Seller city', 'Closer sellers usually deliver faster. NCM delivers everywhere in Nepal.', false),
    size: listPanel('size', side.title, side.hint, true),
    condition: listPanel('condition', 'Condition', side.hint, false),
    sort: sortPanel,
  };

  return (
    <div ref={boxRef} className="relative">
      <div role="toolbar" aria-label="Filters" className="hide-scrollbar flex items-center gap-2 overflow-x-auto">
        <button
          type="button"
          onClick={toggleOpen('category')}
          aria-expanded={open?.key === 'category'}
          aria-haspopup="dialog"
          aria-label={`Category: ${categoryLabel}`}
          className="border-line bg-surface text-primary inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full border pr-3.5 pl-1.5 text-sm font-bold whitespace-nowrap"
        >
          <span aria-hidden className="bg-primary text-surface flex h-8 w-8 items-center justify-center rounded-full">
            <CategoryIcon className="h-4 w-4" strokeWidth={2} />
          </span>
          {categoryLabel}
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform ${open?.key === 'category' ? 'rotate-180' : ''}`}
            strokeWidth={2.4}
            aria-hidden
          />
        </button>
        <span aria-hidden className="bg-border mx-1 h-[26px] w-px shrink-0" />
        {pill('price', priceLabel, priceSet)}
        {lists.city.length > 0 &&
          pill('city', filters.city.length ? more(filters.city) : 'City', filters.city.length > 0)}
        {lists[sideKey].length > 0 &&
          pill(
            sideKey,
            filters[sideKey].length ? `${sideKey === 'size' ? `${side.title} ` : ''}${more(filters[sideKey])}` : side.title,
            filters[sideKey].length > 0
          )}
        {hasVideos && (
          <button
            type="button"
            aria-pressed={filters.video}
            onClick={() => onChange({ ...filters, video: !filters.video })}
            className={`inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-4 text-sm font-semibold whitespace-nowrap ${
              filters.video ? 'bg-primary text-surface' : 'bg-fill text-primary hover:bg-primary/10'
            }`}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" className="fill-current" aria-hidden>
              <path d="M8 5v14l11-7z" />
            </svg>
            Has video
          </button>
        )}
        {anyActive && (
          <button
            type="button"
            onClick={() => onChange({ ...NO_FILTERS, sort: filters.sort })}
            className="h-11 shrink-0 cursor-pointer px-2 text-sm font-semibold whitespace-nowrap underline"
          >
            Clear all
          </button>
        )}
        {middle ? (
          <div className="mx-auto hidden max-w-[560px] min-w-[260px] flex-1 px-3 md:block">{middle}</div>
        ) : (
          <span className="min-w-2 flex-1" />
        )}
        <button
          type="button"
          onClick={toggleOpen('sort', true)}
          aria-expanded={open?.key === 'sort'}
          aria-haspopup="listbox"
          className="border-line bg-surface text-primary inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full border pr-3.5 pl-[18px] text-sm whitespace-nowrap"
        >
          <span className="text-muted hidden sm:inline">Sort by</span>
          <b>{SORTS.find((s) => s.id === filters.sort)?.label}</b>
          <ChevronDown className="h-4 w-4" strokeWidth={2.2} aria-hidden />
        </button>
      </div>

      {open && (
        <div
          role={open.key === 'sort' ? undefined : 'dialog'}
          aria-label={open.key === 'sort' ? undefined : open.key === 'category' ? 'Choose a category' : open.key}
          className={`bg-surface absolute top-full z-30 mt-2 flex max-h-[70vh] flex-col overflow-y-auto shadow-[0_16px_40px_rgba(51,37,34,0.18)] ${
            open.key === 'sort' ? 'rounded-2xl p-1.5' : open.key === 'category' ? 'rounded-3xl p-3' : 'gap-3.5 rounded-3xl p-[18px]'
          }`}
          style={{ left: open.left, width: open.width }}
        >
          {panels[open.key]}
        </div>
      )}
    </div>
  );
}

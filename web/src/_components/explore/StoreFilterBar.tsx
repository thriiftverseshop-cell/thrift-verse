'use client';

import { CATEGORY_ICONS, CATEGORY_TINTS } from '@/lib/category-icons';
import { ArrowUpDown, ChevronDown, LayoutGrid, MapPin, Tag, type LucideIcon } from 'lucide-react';

export type StoreSort = 'items' | 'newest';


interface StoreFilterBarProps {
  totalCount: number;
  cities: ReadonlyArray<readonly [string, number]>;
  city: string | null;
  onCityChange: (city: string | null) => void;
  tags: string[];
  tag: string | null;
  onTagChange: (tag: string | null) => void;
  sort: StoreSort;
  onSortChange: (sort: StoreSort) => void;
  /** Where the bar sticks: under the header, or the very top once the header slides away. */
  className?: string;
}

/** One slim row: what stores are known for, then city and sort, kept together. */
export default function StoreFilterBar({
  totalCount,
  cities,
  city,
  onCityChange,
  tags,
  tag,
  onTagChange,
  sort,
  onSortChange,
  className = '',
}: StoreFilterBarProps) {
  return (
    <div className={`bg-surface border-border sticky z-30 -mx-3 mt-4 flex flex-col gap-3 border-b px-3 py-3 transition-[top] duration-300 motion-reduce:transition-none sm:-mx-5 sm:flex-row sm:flex-wrap sm:items-center sm:px-5 lg:flex-nowrap lg:justify-center lg:gap-4 ${className}`}>
      {tags.length > 1 && (
        <div
          role="group"
          aria-label="Known for"
          className="hide-scrollbar -mx-3 flex min-w-0 gap-2 overflow-x-auto px-3 sm:-mx-5 sm:basis-full sm:px-5 lg:mx-0 lg:basis-auto lg:px-0"
        >
          <TagChip
            label="All stores"
            Icon={LayoutGrid}
            tint="bg-fill"
            pressed={tag === null}
            onClick={() => onTagChange(null)}
          />
          {tags.map((name) => (
            <TagChip
              key={name}
              label={name}
              Icon={CATEGORY_ICONS[name] ?? Tag}
              tint={CATEGORY_TINTS[name] ?? 'bg-tint-slate'}
              pressed={tag === name}
              onClick={() => onTagChange(tag === name ? null : name)}
            />
          ))}
        </div>
      )}

      {tags.length > 1 && <span aria-hidden className="bg-border hidden h-7 w-px shrink-0 lg:block" />}

      <div className="flex shrink-0 gap-2">
        <PillSelect
          label="City"
          Icon={MapPin}
          active={city !== null}
          value={city ?? ''}
          onChange={(value) => onCityChange(value || null)}
        >
          <option value="">All cities ({totalCount})</option>
          {cities.map(([name, count]) => (
            <option key={name} value={name}>
              {name} ({count})
            </option>
          ))}
        </PillSelect>
        <PillSelect
          label="Sort"
          Icon={ArrowUpDown}
          active={false}
          value={sort}
          onChange={(value) => onSortChange(value as StoreSort)}
        >
          <option value="items">Most items</option>
          <option value="newest">Newest stores</option>
        </PillSelect>
      </div>
    </div>
  );
}

interface TagChipProps {
  label: string;
  Icon: LucideIcon;
  tint: string;
  pressed: boolean;
  onClick: () => void;
}

function TagChip({ label, Icon, tint, pressed, onClick }: TagChipProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full pr-4 pl-2 text-[13px] font-semibold whitespace-nowrap transition-[background-color,box-shadow,transform] duration-200 outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2 active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100 ${
        pressed
          ? 'bg-primary text-surface shadow-[0_4px_12px_-4px_rgba(51,37,34,0.45)]'
          : `${tint} text-primary hover:shadow-[inset_0_0_0_1.5px_rgba(51,37,34,0.18)]`
      }`}
    >
      <span
        className={`flex h-7 w-7 items-center justify-center rounded-full ${
          pressed ? 'bg-surface/15' : 'bg-surface/75'
        }`}
      >
        <Icon className="h-[15px] w-[15px]" strokeWidth={2} aria-hidden />
      </span>
      {label}
    </button>
  );
}

interface PillSelectProps {
  label: string;
  Icon: LucideIcon;
  active: boolean;
  value: string;
  onChange: (value: string) => void;
  children: React.ReactNode;
}

function PillSelect({ label, Icon, active, value, onChange, children }: PillSelectProps) {
  return (
    <label className="relative inline-flex min-w-0 flex-1 sm:flex-none">
      <span className="sr-only">{label}</span>
      <Icon
        className={`pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 ${
          active ? 'text-surface' : 'text-muted'
        }`}
        strokeWidth={2.2}
        aria-hidden
      />
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`h-11 w-full cursor-pointer appearance-none truncate rounded-full border py-0 pr-9 pl-9 text-[13px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2 ${
          active
            ? 'bg-primary text-surface border-primary'
            : 'border-line bg-surface text-primary hover:bg-panel'
        }`}
      >
        {children}
      </select>
      <ChevronDown
        className={`pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 ${
          active ? 'text-surface' : 'text-primary'
        }`}
        strokeWidth={2.2}
        aria-hidden
      />
    </label>
  );
}

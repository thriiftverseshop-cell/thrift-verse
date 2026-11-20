'use client';

import { CATEGORY_ICONS } from '@/lib/category-icons';
import { LayoutGrid, Tag, type LucideIcon } from 'lucide-react';

export { CATEGORY_ICONS };

interface CategoryChipsProps {
  categories: string[];
  selected: string[];
  onChange: (selected: string[]) => void;
}

/** Round icon chips; several can be on at once, "All" clears them. */
export default function CategoryChips({
  categories,
  selected,
  onChange,
}: CategoryChipsProps) {
  const toggle = (category: string) =>
    onChange(
      selected.includes(category)
        ? selected.filter((c) => c !== category)
        : [...selected, category]
    );

  return (
    <div
      role="group"
      aria-label="Categories"
      className="hide-scrollbar flex gap-0.5 overflow-x-auto sm:justify-center-safe sm:gap-1.5"
    >
      <Chip
        label="All"
        Icon={LayoutGrid}
        pressed={selected.length === 0}
        onClick={() => onChange([])}
      />
      {categories.map((category) => (
        <Chip
          key={category}
          label={category}
          Icon={CATEGORY_ICONS[category] ?? Tag}
          pressed={selected.includes(category)}
          onClick={() => toggle(category)}
        />
      ))}
    </div>
  );
}

interface ChipProps {
  label: string;
  Icon: LucideIcon;
  pressed: boolean;
  onClick: () => void;
}

function Chip({ label, Icon, pressed, onClick }: ChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      className="group text-primary flex min-w-[66px] shrink-0 cursor-pointer flex-col items-center gap-1.5 rounded-2xl px-1 pt-1 pb-1.5 sm:min-w-[84px] sm:gap-2 sm:px-2 sm:pt-1.5 sm:pb-2"
    >
      <span
        className={`flex h-12 w-12 items-center justify-center rounded-full transition-colors sm:h-14 sm:w-14 ${
          pressed
            ? 'bg-primary text-surface'
            : 'bg-fill text-primary group-hover:bg-primary/10'
        }`}
      >
        <Icon className="h-[21px] w-[21px] sm:h-6 sm:w-6" strokeWidth={1.8} aria-hidden />
      </span>
      <span
        className={`text-[11px] whitespace-nowrap sm:text-xs ${
          pressed ? 'font-bold' : 'font-medium'
        }`}
      >
        {label}
      </span>
      <span
        aria-hidden
        className={`hidden h-[3px] w-[22px] rounded-sm sm:block ${
          pressed ? 'bg-primary' : 'bg-transparent'
        }`}
      />
    </button>
  );
}

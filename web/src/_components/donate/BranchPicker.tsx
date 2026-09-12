'use client';

import type { NCMBranch } from '@/lib/ncm/client';
import { Check, ChevronDown, MapPin, Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

/** Escape user input before it goes anywhere near a RegExp. */
export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Wrap every case-insensitive occurrence of `query` in a <mark>. */
export function highlight(text: string, query: string): React.ReactNode {
  const needle = query.trim();
  if (!needle) return text;

  const parts = text.split(new RegExp(`(${escapeRegExp(needle)})`, 'ig'));
  return parts.map((part, index) =>
    part.toLowerCase() === needle.toLowerCase() ? (
      <mark
        key={index}
        className="bg-secondary/45 text-primary rounded-sm px-0.5"
      >
        {part}
      </mark>
    ) : (
      part
    )
  );
}

/** How much context to keep in front of a match inside areas_covered. */
const AREA_SNIPPET_PAD = 18;

/**
 * Below this length the whole blob fits the line anyway, so trimming would
 * hide context and buy nothing. Most branches list only a handful of areas.
 */
const AREA_SNIPPET_MIN = 60;

/**
 * `areas_covered` is one long comma-separated blob and the row clamps it to a
 * single line, so a match near the end would highlight somewhere invisible.
 * When the query hits deep in the string, drop the front of it so the match is
 * on the line the donor can actually see. Cuts on a comma where possible so a
 * place name is never sliced in half.
 */
export function areaSnippet(areas: string, query: string): string {
  const needle = query.trim();
  if (!needle || areas.length <= AREA_SNIPPET_MIN) return areas;

  const index = areas.toLowerCase().indexOf(needle.toLowerCase());
  if (index < 0 || index <= AREA_SNIPPET_PAD) return areas;

  let start = index - AREA_SNIPPET_PAD;
  const comma = areas.indexOf(',', start);
  if (comma !== -1 && comma < index) start = comma + 1;

  return `… ${areas.slice(start).trim()}`;
}

interface BranchPickerProps {
  branches: NCMBranch[];
  value: string;
  onChange: (branchName: string) => void;
  error?: string;
}

/**
 * Searchable NCM branch selector.
 *
 * Donors rarely know their branch by name; they know their town or tole. So
 * the filter runs across the branch name, its district and NCM's own
 * `areas_covered` blob, which is where "Jadibuti", "Koteshwor", "Sankhu" and
 * the like actually live. Mirrors the mobile FormPicker's searchableText.
 */
export default function BranchPicker({
  branches,
  value,
  onChange,
  error,
}: BranchPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const selected = useMemo(
    () => branches.find((branch) => branch.name === value),
    [branches, value]
  );

  /**
   * Rank rather than filter. Typing narrows what is at the top, but never
   * removes a branch from the list: someone who mistypes, or whose town is
   * spelled differently in NCM's data, can still scroll and find their branch
   * instead of hitting an empty dropdown.
   */
  const { matches, others } = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return { matches: [] as NCMBranch[], others: branches };

    const matched: NCMBranch[] = [];
    const rest: NCMBranch[] = [];

    for (const branch of branches) {
      const haystack = [
        branch.name,
        branch.district_name,
        branch.province_name,
        branch.areas_covered,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      (haystack.includes(needle) ? matched : rest).push(branch);
    }

    return { matches: matched, others: rest };
  }, [branches, query]);

  const hasQuery = query.trim().length > 0;

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    searchRef.current?.focus();

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  const handleSelect = (branchName: string) => {
    onChange(branchName);
    setIsOpen(false);
    setQuery('');
  };

  const renderOption = (branch: NCMBranch) => {
    const isSelected = branch.name === value;
    return (
      <li key={branch.pk} role="option" aria-selected={isSelected}>
        <button
          type="button"
          onClick={() => handleSelect(branch.name)}
          className={`hover:bg-background flex w-full cursor-pointer items-start gap-3 px-4 py-2.5 text-left transition-colors ${
            isSelected ? 'bg-secondary/10' : ''
          }`}
        >
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2">
              <span className="text-primary truncate text-sm font-medium">
                {highlight(branch.name, query)}
              </span>
              {branch.district_name && (
                <span className="bg-background text-primary/50 shrink-0 rounded-full px-2 py-0.5 text-[10px] tracking-wide uppercase">
                  {highlight(branch.district_name, query)}
                </span>
              )}
            </span>
            {branch.areas_covered && (
              // No `block` here: it would override the display line-clamp
              // needs, and the clamp would silently stop working.
              <span className="text-primary/45 mt-0.5 line-clamp-1 text-xs">
                {highlight(areaSnippet(branch.areas_covered, query), query)}
              </span>
            )}
          </span>
          {isSelected && (
            <Check className="text-secondary mt-0.5 h-4 w-4 shrink-0" />
          )}
        </button>
      </li>
    );
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <label className="text-primary mb-2 block text-sm font-medium">
        Your nearest NCM branch <span className="text-red-500">*</span>
      </label>

      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        className={`bg-surface focus:border-secondary focus:ring-secondary/20 flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors focus:ring-2 focus:outline-none ${
          error ? 'border-red-500' : 'border-border'
        }`}
      >
        <span className="flex min-w-0 items-center gap-2">
          <MapPin className="text-secondary h-4 w-4 shrink-0" />
          {selected ? (
            <span className="min-w-0">
              <span className="text-primary block truncate font-medium">
                {selected.name}
              </span>
              {selected.district_name && (
                <span className="text-primary/50 block truncate text-xs">
                  {selected.district_name}
                  {selected.address ? ` · ${selected.address}` : ''}
                </span>
              )}
            </span>
          ) : (
            <span className="text-primary/40">
              Search by town, district or branch…
            </span>
          )}
        </span>
        <ChevronDown
          className={`text-primary/40 h-4 w-4 shrink-0 transition-transform ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {error && <p className="mt-1 text-sm text-red-500">{error}</p>}

      {isOpen && (
        <div className="border-border bg-surface absolute z-30 mt-2 w-full overflow-hidden rounded-xl border shadow-xl">
          <div className="border-border border-b p-2">
            <div className="relative">
              <Search className="text-primary/30 pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
              <input
                ref={searchRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Try “Pokhara”, “Jadibuti”, “Jhapa”…"
                className="border-border bg-background text-primary placeholder:text-primary/30 focus:border-secondary w-full rounded-lg border py-2 pr-8 pl-9 text-sm focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="text-primary/30 hover:text-primary/60 absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          <ul role="listbox" className="max-h-72 overflow-y-auto py-1">
            {hasQuery && matches.length === 0 && (
              <li
                role="presentation"
                className="text-primary/45 px-4 py-3 text-center text-xs"
              >
                Nothing matches “{query}”. Every branch is still listed below.
              </li>
            )}

            {matches.map(renderOption)}

            {hasQuery && others.length > 0 && (
              <li
                role="presentation"
                className="border-border text-primary/35 mt-1 border-t px-4 pt-2.5 pb-1 text-[10px] font-semibold tracking-wider uppercase"
              >
                {matches.length > 0 ? 'All other branches' : 'All branches'}
              </li>
            )}

            {others.map(renderOption)}
          </ul>
        </div>
      )}
    </div>
  );
}

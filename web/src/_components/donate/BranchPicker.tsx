'use client'

import type { NCMBranch } from '@/lib/ncm/client'
import { Check, ChevronDown, MapPin, Search, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'

interface BranchPickerProps {
  branches: NCMBranch[]
  value: string
  onChange: (branchName: string) => void
  error?: string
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
  const [isOpen, setIsOpen] = useState(false)
  const [query, setQuery] = useState('')
  const containerRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  const selected = useMemo(
    () => branches.find((branch) => branch.name === value),
    [branches, value]
  )

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return branches
    return branches.filter((branch) =>
      [branch.name, branch.district_name, branch.province_name, branch.areas_covered]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(needle)
    )
  }, [branches, query])

  useEffect(() => {
    if (!isOpen) return

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false)
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleEscape)
    searchRef.current?.focus()

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [isOpen])

  const handleSelect = (branchName: string) => {
    onChange(branchName)
    setIsOpen(false)
    setQuery('')
  }

  return (
    <div ref={containerRef} className="relative w-full">
      <label className="mb-2 block text-sm font-medium text-primary">
        Your nearest NCM branch <span className="text-red-500">*</span>
      </label>

      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border bg-surface px-4 py-3 text-left transition-colors focus:border-secondary focus:ring-2 focus:ring-secondary/20 focus:outline-none ${
          error ? 'border-red-500' : 'border-border'
        }`}
      >
        <span className="flex min-w-0 items-center gap-2">
          <MapPin className="h-4 w-4 shrink-0 text-secondary" />
          {selected ? (
            <span className="min-w-0">
              <span className="block truncate font-medium text-primary">
                {selected.name}
              </span>
              {selected.district_name && (
                <span className="block truncate text-xs text-primary/50">
                  {selected.district_name}
                  {selected.address ? ` · ${selected.address}` : ''}
                </span>
              )}
            </span>
          ) : (
            <span className="text-primary/40">Search by town, district or branch…</span>
          )}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-primary/40 transition-transform ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {error && <p className="mt-1 text-sm text-red-500">{error}</p>}

      {isOpen && (
        <div className="absolute z-30 mt-2 w-full overflow-hidden rounded-xl border border-border bg-surface shadow-xl">
          <div className="border-b border-border p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-primary/30" />
              <input
                ref={searchRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Try “Pokhara”, “Jadibuti”, “Jhapa”…"
                className="w-full rounded-lg border border-border bg-background py-2 pr-8 pl-9 text-sm text-primary placeholder:text-primary/30 focus:border-secondary focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer text-primary/30 hover:text-primary/60"
                  aria-label="Clear search"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          <ul role="listbox" className="max-h-72 overflow-y-auto py-1">
            {filtered.length === 0 && (
              <li className="px-4 py-6 text-center text-sm text-primary/50">
                No branch matches “{query}”. Try your district name.
              </li>
            )}
            {filtered.map((branch) => {
              const isSelected = branch.name === value
              return (
                <li key={branch.pk} role="option" aria-selected={isSelected}>
                  <button
                    type="button"
                    onClick={() => handleSelect(branch.name)}
                    className={`flex w-full cursor-pointer items-start gap-3 px-4 py-2.5 text-left transition-colors hover:bg-background ${
                      isSelected ? 'bg-secondary/10' : ''
                    }`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium text-primary">
                          {branch.name}
                        </span>
                        {branch.district_name && (
                          <span className="shrink-0 rounded-full bg-background px-2 py-0.5 text-[10px] tracking-wide text-primary/50 uppercase">
                            {branch.district_name}
                          </span>
                        )}
                      </span>
                      {branch.areas_covered && (
                        <span className="mt-0.5 line-clamp-1 block text-xs text-primary/45">
                          {branch.areas_covered}
                        </span>
                      )}
                    </span>
                    {isSelected && <Check className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}

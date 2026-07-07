'use client'

import { Check, SlidersHorizontal, X } from 'lucide-react'
import { useEffect } from 'react'

interface MobileFilterModalProps {
  open: boolean
  onClose: () => void
  categories: string[]
  selected: string[]
  onSelectedChange: (next: string[]) => void
  resultCount: number
}

/**
 * Mobile category filter sheet. Opened from the filter button beside the
 * search bar; categories toggle live and the footer reflects the running
 * result count. Desktop uses the inline chip row instead.
 */
export default function MobileFilterModal({
  open,
  onClose,
  categories,
  selected,
  onSelectedChange,
  resultCount,
}: MobileFilterModalProps) {
  // Lock body scroll + close on Escape while open.
  useEffect(() => {
    if (!open) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  if (!open) return null

  const toggle = (category: string) => {
    onSelectedChange(
      selected.includes(category)
        ? selected.filter((c) => c !== category)
        : [...selected, category]
    )
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Filter by category"
      className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center"
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-[#2B211C]/60 backdrop-blur-sm"
      />

      {/* Sheet */}
      <div className="animate-fade-up border-border/60 bg-surface relative z-10 flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border shadow-2xl sm:rounded-3xl">
        {/* Header */}
        <div className="border-border/50 flex items-center gap-3 border-b px-5 py-4">
          <span className="border-secondary/40 bg-secondary/15 text-secondary inline-flex h-9 w-9 items-center justify-center rounded-xl border">
            <SlidersHorizontal className="h-4 w-4" strokeWidth={2.3} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="font-heading text-primary text-base leading-none font-bold">
              Filter by category
            </h2>
            <p className="text-primary/55 mt-1 font-sans text-[11px]">
              {selected.length === 0
                ? 'Showing all categories'
                : `${selected.length} selected`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="text-primary/50 hover:text-primary hover:bg-background flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-colors"
          >
            <X className="h-4 w-4" strokeWidth={2.4} />
          </button>
        </div>

        {/* Category chips */}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onSelectedChange([])}
              className={`cursor-pointer rounded-full border px-4 py-2 font-sans text-sm font-semibold transition-all duration-200 ${
                selected.length === 0
                  ? 'border-primary bg-primary text-surface shadow-sm'
                  : 'border-border/70 bg-surface text-primary/75 hover:border-secondary/50 hover:bg-secondary/10 hover:text-primary'
              }`}
            >
              All
            </button>
            {categories.map((category) => {
              const active = selected.includes(category)
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => toggle(category)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-4 py-2 font-sans text-sm font-semibold transition-all duration-200 ${
                    active
                      ? 'border-primary bg-primary text-surface shadow-sm'
                      : 'border-border/70 bg-surface text-primary/75 hover:border-secondary/50 hover:bg-secondary/10 hover:text-primary'
                  }`}
                >
                  {active && <Check className="h-3.5 w-3.5" strokeWidth={2.6} />}
                  {category}
                </button>
              )
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="border-border/50 flex items-center justify-between gap-3 border-t px-5 py-4">
          <button
            type="button"
            onClick={() => onSelectedChange([])}
            disabled={selected.length === 0}
            className="text-primary/70 hover:text-primary cursor-pointer font-sans text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40"
          >
            Clear all
          </button>
          <button
            type="button"
            onClick={onClose}
            className="bg-primary text-surface hover:bg-primary/90 inline-flex cursor-pointer items-center gap-2 rounded-full px-6 py-2.5 font-sans text-sm font-bold tracking-wide shadow-sm transition-colors duration-200"
          >
            Show {resultCount.toLocaleString()}{' '}
            {resultCount === 1 ? 'result' : 'results'}
          </button>
        </div>
      </div>
    </div>
  )
}

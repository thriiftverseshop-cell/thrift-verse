'use client'

import { ChevronRight } from 'lucide-react'

interface DiscoverBannerProps {
  onStart: () => void
}

/**
 * Slim entry banner that replaces the category grid. It teases a quick,
 * personalized "find my thrift" flow and opens the DiscoverModal on click.
 */
export default function DiscoverBanner({ onStart }: DiscoverBannerProps) {
  return (
    <section className="mx-auto max-w-6xl px-4 pt-5 sm:px-6 sm:pt-6 lg:px-8">
      <button
        type="button"
        onClick={onStart}
        className="group ring-secondary/15 from-primary via-primary to-primary/90 relative flex w-full cursor-pointer items-center gap-4 overflow-hidden rounded-2xl bg-linear-to-br px-5 py-5 text-left shadow-[0_18px_44px_-28px_rgba(59,47,47,0.7)] ring-1 ring-inset transition-shadow duration-300 hover:shadow-[0_22px_50px_-26px_rgba(59,47,47,0.8)] sm:gap-6 sm:px-8 sm:py-6"
      >
        {/* Ambient glow + grain */}
        <div
          aria-hidden
          className="animate-float-slow from-secondary/25 pointer-events-none absolute -top-16 -right-10 h-40 w-40 rounded-full bg-linear-to-br to-transparent blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.05] [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:16px_16px]"
        />
        {/* Hover sheen sweep */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full"
          style={{ transition: 'transform 1100ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        >
          <span className="absolute inset-y-0 left-0 w-1/4 bg-white/10 blur-md" />
        </span>

        {/* Copy */}
        <div className="relative min-w-0 flex-1">
          <span className="text-secondary font-sans text-[10px] font-semibold tracking-[0.2em] uppercase sm:text-[11px]">
            Personalized picks
          </span>
          <h2 className="font-heading text-surface mt-1 text-lg leading-tight font-bold tracking-tight sm:text-2xl">
            Not sure where to start? Let us match you.
          </h2>
          <p className="text-surface/70 mt-0.5 hidden font-sans text-sm leading-relaxed sm:block">
            Answer four quick questions and we&apos;ll surface preloved finds
            picked just for you.
          </p>
        </div>

        {/* CTA pill */}
        <span className="bg-secondary text-primary relative inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 font-sans text-xs font-bold tracking-wide shadow-[0_12px_28px_-12px_rgba(212,163,115,0.8)] transition-transform duration-300 group-hover:translate-x-0.5 sm:px-6 sm:py-3 sm:text-sm">
          <span className="hidden sm:inline">Find my finds</span>
          <span className="sm:hidden">Match me</span>
          <ChevronRight className="h-4 w-4" strokeWidth={2.5} />
        </span>
      </button>
    </section>
  )
}

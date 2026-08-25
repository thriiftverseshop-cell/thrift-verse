'use client';

import { DT_CAMPAIGN } from '@/lib/campaigns/discover-thriftverse';
import { ArrowDown, CalendarDays } from 'lucide-react';
import { DT_DETAILS_ID, scrollToSection } from './scroll';

/**
 * Deliberately short. The form sits directly beneath it, so the hero's only
 * jobs are to say what this is, what's at stake, and to offer a way through to
 * the full details for anyone who wants them before they type.
 */
export default function DtHero() {
  return (
    <section className="relative z-10 px-5 pt-8 pb-6 text-center sm:pt-12">
      <div className="mx-auto w-full max-w-2xl">
        <p className="dt-eyebrow dt-rise mb-4">The Discover Thriftverse Campaign</p>

        <h1
          className="dt-rise font-heading text-3xl leading-[1.1] font-bold sm:text-5xl"
          style={{ '--dt-delay': '0.05s' } as React.CSSProperties}
        >
          <span className="dt-gold-text">Explore the marketplace.</span>
          <br />
          <span className="text-white">Win while you do it.</span>
        </h1>

        <p
          className="dt-rise mx-auto mt-4 max-w-lg text-sm leading-relaxed text-white/55 sm:text-base"
          style={{ '--dt-delay': '0.1s' } as React.CSSProperties}
        >
          Fill in the form below to get your participation code instantly.
        </p>

        <div
          className="dt-rise mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-3"
          style={{ '--dt-delay': '0.16s' } as React.CSSProperties}
        >
          <span
            className="inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold"
            style={{
              color: 'var(--dt-gold)',
              border: '1px solid var(--dt-line-strong)',
              background: 'rgba(212,163,115,0.08)',
            }}
          >
            {DT_CAMPAIGN.prizeHeadline}
          </span>

          <span className="inline-flex items-center gap-2 text-xs text-white/40">
            <CalendarDays className="h-3.5 w-3.5 text-[var(--dt-gold)]/70" />
            {DT_CAMPAIGN.entryDeadlineLabel}
          </span>
        </div>

        <button
          type="button"
          onClick={() => scrollToSection(DT_DETAILS_ID)}
          className="dt-rise mt-6 inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-[var(--dt-gold)]/75 underline-offset-4 transition-colors hover:text-[var(--dt-gold)] hover:underline"
          style={{ '--dt-delay': '0.22s' } as React.CSSProperties}
        >
          Know more about the campaign
          <ArrowDown className="h-3.5 w-3.5" />
        </button>
      </div>
    </section>
  );
}

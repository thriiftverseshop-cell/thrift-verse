import type { Crumb } from '@/lib/seo/schemas'
import Link from 'next/link'

interface SeoIntroProps {
  eyebrow?: string
  heading: string
  paragraphs: string[]
  stats?: Array<{ value: string; label: string }>
  breadcrumbs?: Crumb[]
  /**
   * Keeps the block in the DOM and the accessibility tree but out of the
   * layout. The homepage uses this so the marketplace looks untouched while
   * still shipping an h1 and crawlable prose.
   */
  visuallyHidden?: boolean
}

const LAYOUT = 'mx-auto max-w-6xl px-4 pt-8 pb-2 sm:px-6 sm:pt-12 lg:px-8'

/**
 * The server-rendered text block above a landing page's product grid. Its whole
 * job is to give crawlers and answer engines real prose on a page that would
 * otherwise be an image grid.
 */
export default function SeoIntro({
  eyebrow,
  heading,
  paragraphs,
  stats,
  breadcrumbs,
  visuallyHidden = false,
}: SeoIntroProps) {
  return (
    <header className={visuallyHidden ? 'sr-only' : LAYOUT}>
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav aria-label="Breadcrumb" className="mb-5">
          <ol className="text-primary/55 flex flex-wrap items-center gap-x-2 gap-y-1 font-sans text-xs sm:text-[13px]">
            {breadcrumbs.map((crumb, i) => (
              <li key={crumb.path} className="flex items-center gap-2">
                {i > 0 && (
                  <span aria-hidden className="text-primary/30">
                    /
                  </span>
                )}
                {i === breadcrumbs.length - 1 ? (
                  <span className="text-primary/80 font-semibold">
                    {crumb.name}
                  </span>
                ) : (
                  <Link
                    href={crumb.path}
                    className="hover:text-primary transition-colors"
                  >
                    {crumb.name}
                  </Link>
                )}
              </li>
            ))}
          </ol>
        </nav>
      )}

      {eyebrow && (
        <p className="text-secondary mb-3 font-sans text-[11px] font-semibold tracking-[0.22em] uppercase">
          {eyebrow}
        </p>
      )}

      <h1 className="font-heading text-primary text-3xl font-bold tracking-tight text-balance sm:text-4xl lg:text-5xl">
        {heading}
      </h1>

      <div className="mt-5 max-w-3xl space-y-4">
        {paragraphs.map((text, i) => (
          <p
            key={i}
            className="text-primary/75 font-sans text-[15px] leading-relaxed sm:text-base"
          >
            {text}
          </p>
        ))}
      </div>

      {stats && stats.length > 0 && (
        <dl className="border-border/50 mt-7 flex flex-wrap items-center gap-x-8 gap-y-4 border-t pt-6">
          {stats.map((stat) => (
            <div key={stat.label}>
              <dt className="text-primary/55 font-sans text-[11px] font-semibold tracking-[0.16em] uppercase">
                {stat.label}
              </dt>
              <dd className="font-heading text-primary mt-1 text-2xl font-bold tabular-nums">
                {stat.value}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </header>
  )
}

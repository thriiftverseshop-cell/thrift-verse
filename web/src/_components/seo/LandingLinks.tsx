import Link from 'next/link'

export interface LandingLink {
  href: string
  label: string
  /** Optional count shown beside the label, e.g. "42". */
  meta?: string
}

interface LandingLinksProps {
  heading: string
  description?: string
  links: LandingLink[]
}

/**
 * Cross-link cluster between the generated landing pages (home -> city,
 * city -> category, category -> city). This is the internal-link graph that
 * gets the new pages discovered and distributes PageRank into them - without it
 * the city and category pages sit orphaned behind the sitemap alone.
 */
export default function LandingLinks({
  heading,
  description,
  links,
}: LandingLinksProps) {
  if (links.length === 0) return null

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <h2 className="font-heading text-primary text-xl font-bold tracking-tight sm:text-2xl">
        {heading}
      </h2>
      {description && (
        <p className="text-primary/70 mt-2 max-w-2xl font-sans text-sm leading-relaxed sm:text-[15px]">
          {description}
        </p>
      )}

      <ul className="mt-5 flex flex-wrap gap-2 sm:mt-6 sm:gap-2.5">
        {links.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className="border-border/70 bg-surface text-primary/80 hover:border-secondary/60 hover:bg-secondary/10 hover:text-primary inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 font-sans text-xs font-semibold tracking-wide transition-colors duration-200 sm:text-[13px]"
            >
              {link.label}
              {link.meta && (
                <span className="text-primary/45 tabular-nums">{link.meta}</span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

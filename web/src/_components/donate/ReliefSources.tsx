import { RELIEF_FACTS_AS_OF, RELIEF_SOURCES } from '@/lib/constants/relief-campaign'
import { ExternalLink } from 'lucide-react'

export default function ReliefSources() {
  return (
    <section className="mx-auto max-w-5xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
      <div className="rounded-2xl border border-border bg-surface p-6">
        <h2 className="font-heading text-base font-bold text-primary">
          Where these numbers come from
        </h2>
        <p className="mt-2 text-sm text-primary/55">
          Casualty and damage figures on this page are as of {RELIEF_FACTS_AS_OF} and
          will change as search and assessment continue. We would rather cite them
          than round them.
        </p>
        <ul className="mt-4 space-y-2">
          {RELIEF_SOURCES.map((source) => (
            <li key={source.url}>
              <a
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-start gap-1.5 text-sm text-accent-1 underline-offset-4 hover:underline"
              >
                {source.label}
                <ExternalLink className="mt-0.5 h-3 w-3 shrink-0" />
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-5 text-xs leading-relaxed text-primary/45">
          Thriftverse is a marketplace, not a relief agency. This drive is a
          goods-only collection run by our own team: we pay the courier, sort what
          arrives in Kathmandu, and hand it to the local bodies and volunteer
          groups distributing in the affected wards. We do not collect money on
          this page. If you would rather give cash, please go directly to one of
          the organisations above.
        </p>
      </div>
    </section>
  )
}

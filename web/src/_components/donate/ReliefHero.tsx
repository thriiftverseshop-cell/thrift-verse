import {
  RELIEF_FACTS_AS_OF,
  RELIEF_STATS,
} from '@/lib/constants/relief-campaign'
import { ArrowDown, CloudRain } from 'lucide-react'

export default function ReliefHero() {
  return (
    <section className="relative overflow-hidden bg-primary pt-10 pb-16 sm:pt-14 sm:pb-20">
      {/* Rain-lit wash behind the headline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 h-96 w-[42rem] -translate-x-1/2 rounded-full blur-3xl"
        style={{ background: 'rgba(212,163,115,0.14)' }}
      />

      <div className="relative mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <div
          className="mb-6 inline-flex items-center gap-2 rounded-full px-3 py-1.5"
          style={{
            border: '1px solid rgba(212,163,115,0.3)',
            background: 'rgba(212,163,115,0.1)',
          }}
        >
          <CloudRain className="h-3.5 w-3.5 text-secondary" />
          <span className="text-xs font-semibold tracking-wider text-secondary uppercase">
            Rasuwa · 26 August 2026
          </span>
        </div>

        <h1 className="font-heading text-4xl leading-[1.1] font-bold text-surface sm:text-5xl lg:text-6xl">
          The water took the houses.
          <br />
          <span className="text-secondary">The cold is what comes next.</span>
        </h1>

        <div className="mt-7 max-w-2xl space-y-4 text-base leading-relaxed text-surface/70 sm:text-lg">
          <p>
            A little before dawn, the Bhote Koshi came down through Timure,
            Rasuwagadhi and Syabrubesi carrying everything it could lift. By the
            time it reached the Trishuli it had torn through settlements along
            seventy-two kilometres of valley. One community of 250 households is
            simply gone.
          </p>
          <p>
            Many of those families had already been moved once, resettled onto
            those riverbanks after the 2015 earthquake took their first homes.
            They have now lost the second one.
          </p>
          <p className="text-surface/85">
            The survivors are in tarpaulin shelters at 1,400 metres and above.
            The monsoon has not stopped. They need blankets, raincoats and dry,
            warm clothes, and they need them before the nights get colder.
          </p>
        </div>

        {/* The numbers */}
        <div className="mt-10 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-surface/10 bg-surface/10 sm:grid-cols-4">
          {RELIEF_STATS.map((stat) => (
            <div key={stat.label} className="bg-primary p-4 sm:p-5">
              <p className="font-heading text-2xl font-bold text-secondary sm:text-3xl">
                {stat.value}
              </p>
              <p className="mt-1 text-xs leading-snug text-surface/55">{stat.label}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-surface/40">
          Figures as of {RELIEF_FACTS_AS_OF}, from ReliefWeb, UN News and Nepal
          Police reporting. Sources listed at the bottom of this page.
        </p>

        <div className="mt-10">
          <a
            href="#send-a-parcel"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-secondary px-7 py-3.5 text-base font-semibold text-primary transition-colors hover:bg-secondary/90"
          >
            Send a parcel
            <ArrowDown className="h-4 w-4" />
          </a>
        </div>
      </div>
    </section>
  )
}

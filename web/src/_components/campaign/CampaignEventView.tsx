import { LandingProductGrid } from '@/_components/seo/LandingGrids'
import {
  campaignCountdownText,
  mechanicCards,
  type CampaignPage,
  type CategoryNames,
  type MechanicKind,
} from '@/lib/campaign-page'
import type { CatalogueProduct } from '@/lib/seo/catalogue-types'
import { Coins, Tag, Truck, type LucideIcon } from 'lucide-react'
import Link from 'next/link'

// The same store links the rest of the site uses (AppDownloadQR, MakeOfferButton).
const APP_STORE_URL = 'https://apps.apple.com/np/app/thriftverse/id6758267809'
const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.thriftverse.app'

const LAYOUT = 'mx-auto max-w-6xl px-4 sm:px-6 lg:px-8'

const MECHANIC_ICON: Record<MechanicKind, LucideIcon> = {
  offer: Tag,
  free_delivery: Truck,
  coin_boost: Coins,
}

interface CampaignEventViewProps {
  page: CampaignPage
  names: CategoryNames
  products: CatalogueProduct[]
  /** Render time, so the countdown text is testable and stable per render. */
  now: number
}

/**
 * The website's campaign page (app migration 073): poster, name, summary,
 * countdown, one card per mechanic, the products the offers cover, and — for
 * a giveaway — a card sending people to the app (entering stays app-only).
 */
export default function CampaignEventView({ page, names, products, now }: CampaignEventViewProps) {
  const cards = mechanicCards(page, names)
  const countdown = campaignCountdownText(page, now)

  return (
    <main>
      <header className={`${LAYOUT} pt-6 pb-2 sm:pt-10`}>
        {page.posterWideUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- admin-cropped 3:1 poster from our CDN
          <img
            src={page.posterWideUrl}
            alt={page.name}
            width={1080}
            height={360}
            className="bg-fill aspect-[3/1] w-full rounded-[28px] object-cover"
          />
        ) : null}

        <div className="mt-6 max-w-3xl">
          <p className="text-secondary mb-3 font-sans text-[11px] font-semibold tracking-[0.22em] uppercase">
            {page.comingSoon ? 'Coming soon' : page.ended ? 'Campaign ended' : 'Campaign'}
          </p>
          <h1 className="font-heading text-primary text-3xl font-bold tracking-tight text-balance sm:text-4xl lg:text-5xl">
            {page.name}
          </h1>
          {page.summary ? (
            <p className="text-primary/75 mt-4 font-sans text-[15px] leading-relaxed sm:text-base">
              {page.summary}
            </p>
          ) : null}
          <p className="bg-secondary/15 text-primary mt-5 inline-flex h-8 items-center rounded-full px-4 text-[13px] font-bold">
            {countdown}
          </p>
        </div>
      </header>

      {cards.length > 0 ? (
        <section className={`${LAYOUT} py-6`} aria-label="What's on">
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {cards.map((card) => {
              const Icon = MECHANIC_ICON[card.kind]
              return (
                <li
                  key={card.key}
                  className="bg-fill flex items-start gap-3 rounded-[22px] px-5 py-4"
                >
                  <span
                    aria-hidden
                    className="text-secondary flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white"
                  >
                    <Icon className="h-4 w-4" strokeWidth={2.2} />
                  </span>
                  <span className="min-w-0">
                    <span className="text-primary block text-[15px] font-bold">{card.title}</span>
                    {card.lines.map((line) => (
                      <span key={line} className="text-primary/65 block text-[13px] leading-snug">
                        {line}
                      </span>
                    ))}
                  </span>
                </li>
              )
            })}
          </ul>
        </section>
      ) : null}

      {page.hasGiveaway && !page.ended ? (
        <section className={`${LAYOUT} py-4`}>
          <div className="bg-primary flex flex-col gap-4 rounded-[28px] px-6 py-6 text-white sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-extrabold">Enter the giveaway in the Thriftverse app</h2>
              <p className="mt-1 text-sm text-white/70">
                Entries are made in the app, where your details fill in for you.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href={APP_STORE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary inline-flex h-11 items-center rounded-full bg-white px-5 text-sm font-semibold"
              >
                App Store
              </a>
              <a
                href={PLAY_STORE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary inline-flex h-11 items-center rounded-full bg-white px-5 text-sm font-semibold"
              >
                Google Play
              </a>
            </div>
          </div>
        </section>
      ) : null}

      {page.offers.length > 0 ? (
        <LandingProductGrid
          heading="Products on offer"
          products={products}
          emptyMessage="Nothing listed in these categories right now. New stock goes up daily."
          moreHref="/shop"
          moreLabel="Browse the whole shop"
        />
      ) : (
        <div className={`${LAYOUT} py-10 text-center`}>
          <Link
            href="/shop"
            className="bg-fill text-primary hover:bg-primary/10 inline-flex h-12 items-center rounded-full px-[26px] text-[15px] font-semibold transition-colors"
          >
            Browse the shop
          </Link>
        </div>
      )}
    </main>
  )
}

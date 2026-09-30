import ProductCard from '@/_components/ProductCard'
import StoreCard from '@/_components/StoreCard'
import type {
  CatalogueProduct,
  CatalogueStore,
} from '@/lib/seo/catalogue-types'
import Link from 'next/link'

/** Shared with the marketplace grid in explore/ExploreContent. */
export const CARD_GRID =
  'grid grid-cols-2 gap-3 sm:gap-6 md:grid-cols-3 lg:grid-cols-4'

/**
 * Bounds page weight. A large category page would otherwise server-render every
 * matching card, each with its own image request; the "browse everything" link
 * under the grid is the overflow path, and individual products reach Google
 * through the sitemap regardless.
 */
const MAX_CARDS = 48

interface LandingSectionProps {
  heading: string
  isEmpty: boolean
  emptyMessage: string
  children: React.ReactNode
}

function LandingSection({
  heading,
  isEmpty,
  emptyMessage,
  children,
}: LandingSectionProps) {
  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <h2 className="font-heading text-primary mb-6 text-2xl font-bold tracking-tight sm:mb-8 sm:text-3xl">
        {heading}
      </h2>
      {isEmpty ? (
        <p className="border-border/60 bg-surface text-primary/70 rounded-2xl border border-dashed px-6 py-10 text-center font-sans text-sm leading-relaxed">
          {emptyMessage}
        </p>
      ) : (
        children
      )}
    </section>
  )
}

interface LandingProductGridProps {
  heading: string
  products: CatalogueProduct[]
  emptyMessage: string
  moreHref?: string
  moreLabel?: string
}

/**
 * Server-rendered product grid for the generated landing pages.
 *
 * Deliberately not the client-side ExploreContent grid: these pages exist to
 * put product names, prices and links into the initial HTML, so the listing is
 * plain server markup with no filter state and no infinite scroll.
 */
export function LandingProductGrid({
  heading,
  products,
  emptyMessage,
  moreHref,
  moreLabel = 'Browse everything',
}: LandingProductGridProps) {
  const shown = products.slice(0, MAX_CARDS)

  return (
    <LandingSection
      heading={heading}
      isEmpty={products.length === 0}
      emptyMessage={emptyMessage}
    >
      <div className={CARD_GRID}>
        {shown.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            currency={product.store?.currency || 'NPR'}
          />
        ))}
      </div>

      {moreHref && (
        <div className="mt-8 text-center">
          <Link
            href={moreHref}
            className="bg-primary text-surface hover:bg-primary/90 inline-flex items-center gap-2 rounded-full px-5 py-2.5 font-sans text-sm font-semibold tracking-wide shadow-sm transition-colors duration-200"
          >
            {moreLabel}
          </Link>
        </div>
      )}
    </LandingSection>
  )
}

interface LandingStoreGridProps {
  heading: string
  stores: CatalogueStore[]
  emptyMessage: string
}

export function LandingStoreGrid({
  heading,
  stores,
  emptyMessage,
}: LandingStoreGridProps) {
  return (
    <LandingSection
      heading={heading}
      isEmpty={stores.length === 0}
      emptyMessage={emptyMessage}
    >
      <div className={CARD_GRID}>
        {stores.map((store) => (
          <StoreCard key={store.id} profile={store} />
        ))}
      </div>
    </LandingSection>
  )
}

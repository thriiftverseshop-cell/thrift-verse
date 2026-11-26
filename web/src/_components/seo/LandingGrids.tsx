import Masonry from '@/_components/common/Masonry'
import ProductCard from '@/_components/ProductCard'
import StoreCard from '@/_components/StoreCard'
import { pinHeight, STORE_GRID } from '@/lib/card-layout'
import type {
  CatalogueProduct,
  CatalogueStore,
} from '@/lib/seo/catalogue-types'
import LookingForCard from '@/_components/looking-for/LookingForCard'
import Link from 'next/link'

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
    <section className="mx-auto max-w-[1440px] px-3 py-8 sm:px-5 sm:py-12">
      <h2 className="text-primary mb-6 text-center text-[22px] font-extrabold tracking-[-0.02em]">
        {heading}
      </h2>
      {isEmpty ? (
        <p className="bg-fill text-muted mx-auto max-w-[440px] rounded-[28px] px-6 py-10 text-center text-sm leading-relaxed">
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
  /** Category the shopper is browsing, to start the Looking for form with it. */
  lookingForCategory?: string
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
  lookingForCategory,
}: LandingProductGridProps) {
  const shown = products.slice(0, MAX_CARDS)

  return (
    <LandingSection
      heading={heading}
      isEmpty={products.length === 0}
      emptyMessage={emptyMessage}
    >
      <Masonry
        items={shown.map((product) => ({
          key: product.id,
          height: pinHeight(product.id),
          node: (
            <ProductCard
              product={product}
              currency={product.store?.currency || 'NPR'}
              varyAspect
            />
          ),
        }))}
      />

      {moreHref && (
        <div className="mt-4 flex justify-center">
          <Link
            href={moreHref}
            className="bg-fill text-primary hover:bg-primary/10 inline-flex h-12 items-center rounded-full px-[26px] text-[15px] font-semibold transition-colors"
          >
            {moreLabel}
          </Link>
        </div>
      )}

      <LookingForCard
        className="mx-auto mt-8 max-w-3xl"
        title={products.length <= 8 ? 'Not finding what you want?' : "Can't find it?"}
        initialCategory={lookingForCategory}
      />
    </LandingSection>
  )
}

interface LandingStoreGridProps {
  heading: string
  stores: CatalogueStore[]
  emptyMessage: string
  /** Listings to build each store's photo mosaic and item count from. */
  products?: CatalogueProduct[]
}

export function LandingStoreGrid({
  heading,
  stores,
  emptyMessage,
  products = [],
}: LandingStoreGridProps) {
  const listingsOf = (storeId: string) =>
    products.filter((product) => product.store_id === storeId)

  return (
    <LandingSection
      heading={heading}
      isEmpty={stores.length === 0}
      emptyMessage={emptyMessage}
    >
      <div className={STORE_GRID}>
        {stores.map((store) => {
          const listings = listingsOf(store.id)
          return (
            <StoreCard
              key={store.id}
              profile={store}
              covers={listings
                .map((product) => product.cover_image)
                .filter(Boolean)
                .slice(0, 3)}
              itemCount={products.length > 0 ? listings.length : undefined}
            />
          )
        })}
      </div>
    </LandingSection>
  )
}

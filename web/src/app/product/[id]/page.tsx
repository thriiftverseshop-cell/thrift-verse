import { getProductById, getProductsByStoreId, getCategories } from '@/actions'
import FreeDeliveryBanner from '@/_components/FreeDeliveryBanner';
import ProductPurchaseSection from '@/_components/ProductPurchaseSection'
import ImageGallery from '@/_components/ImageGallery'
import ProductCard from '@/_components/ProductCard'
import ExpandableDescription from '@/_components/ExpandableDescription'
import CartButton from '@/_components/cart/CartButton'
import TrackViewItem from '@/_components/analytics/TrackViewItem'
import JsonLd from '@/_components/seo/JsonLd'
import SectionDivider from '@/_components/store/SectionDivider'
import StoreMinimalFooter from '@/_components/store/StoreMinimalFooter'
import {
  buildBreadcrumbSchema,
  buildProductSchema,
  type Crumb,
} from '@/lib/seo/schemas'
import {
  getCategorySlugForDbName,
  getSeoCategoryBySlug,
} from '@/lib/seo/categories-seo'
import { getReturnWindowDays } from '@/lib/constants/return-policy'
import {
  buildProductDescription,
  buildProductTitle,
} from '@/lib/seo/product-meta'
import { SITE_NAME, SITE_OG_IMAGE, SITE_URL } from '@/lib/seo/site'
import { formatProductPrice, getCurrencySymbol } from '@/utils/formatPrice'
import { getStorefrontUrl } from '@/utils/domainHelpers'
import BackButton from '@/_components/BackButton'
import { ArrowUpRight, Compass, Mail, ShieldCheck, Store, Truck } from 'lucide-react'
import { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

/**
 * ISR Configuration
 *
 * Product pages hold a full day so a crawler sweeping the catalogue cannot
 * turn every product into an hourly cache write. Accuracy does NOT rely on
 * this window: `revalidateProduct()` is called the moment stock is
 * decremented, and the Supabase webhook on `products` hits /api/revalidate on
 * any seller edit, so real changes land in seconds. The TTL is only a
 * backstop for changes that bypass both paths.
 *
 * NOTE: this route must stay free of `headers()`/`cookies()`. Reading them -
 * even inside generateMetadata - opts the whole route into dynamic rendering,
 * which is how this page previously became a per-request server render.
 *
 * @see /src/lib/constants/cache.ts for documentation
 */
export const revalidate = 86400

/**
 * Required for this segment to be cacheable at all.
 *
 * A dynamic segment with no `generateStaticParams` is treated as fully
 * dynamic by Next: it never enters the prerender manifest and every request
 * is a fresh server render, with the `revalidate` above silently ignored.
 * Returning an empty list registers the route as static-with-fallback -
 * nothing is prerendered at build time (so deploys stay fast and do not write
 * a cache entry per product), and each product is rendered once on first
 * request and then served from cache until it is revalidated.
 *
 * `dynamicParams` defaults to true, so unlisted ids - i.e. all of them - are
 * still rendered on demand rather than 404'ing.
 */
export async function generateStaticParams() {
  return []
}

interface ProductPageProps {
  params: Promise<{
    id: string
  }>
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { id } = await params
  const product = await getProductById({ id })

  if (!product) {
    return {
      title: 'Product Not Found',
      description: 'This product does not exist.',
    }
  }

  const currency = product.store?.currency || 'NPR'
  const formattedPrice = formatProductPrice(product.price, currency)
  const storeName = product.store?.name || 'Thriftverse'

  // Both fields are composed rather than taken from seller input. See
  // lib/seo/product-meta for why: raw listing text made for 90-110 character
  // titles and snippets like "Condition - 5/5 Not worn Summer fit".
  const metaInput = {
    name: product.title,
    category: product.category,
    formattedPrice,
    storeName,
    sellerDescription: product.description,
  }
  const title = buildProductTitle(metaInput)
  const description = buildProductDescription(metaInput)
  const canonicalUrl = `${SITE_URL}/product/${id}`

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: SITE_NAME,
      images: product.cover_image
        ? [
            {
              url: product.cover_image,
              width: 800,
              height: 800,
              alt: product.title,
            },
          ]
        : [{ url: SITE_OG_IMAGE, width: 1200, height: 630, alt: SITE_NAME }],
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: product.cover_image
        ? [product.cover_image]
        : [SITE_OG_IMAGE],
    },
  }
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { id } = await params
  const product = await getProductById({ id })

  if (!product) {
    notFound()
  }

  const allImages = [product.cover_image, ...(product.other_images || [])].filter(Boolean)
  const currency = product.store?.currency || 'USD'

  // Resolve structured-field labels from the (current) category definition;
  // fall back to a prettified key for legacy/renamed fields.
  const categories = await getCategories()
  const productCategory = categories.find((c) => c.name === product.category)
  const detailMap = product.details || {}
  const usedKeys = new Set<string>()
  const detailEntries: { label: string; value: string }[] = []
  for (const f of productCategory?.fields || []) {
    const v = detailMap[f.key]
    if (v != null && String(v).trim()) {
      detailEntries.push({ label: f.label, value: String(v) })
      usedKeys.add(f.key)
    }
  }
  for (const [k, v] of Object.entries(detailMap)) {
    if (usedKeys.has(k)) continue
    if (v != null && String(v).trim()) {
      detailEntries.push({
        label: k.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        value: String(v),
      })
    }
  }

  // Fetch more products from the same store
  const { data: moreProducts } = await getProductsByStoreId(product.store_id, {
    status: 'available',
    limit: 4,
  })

  // Filter out the current product and limit to 3 items
  const relatedProducts = moreProducts.filter((p) => p.id !== product.id).slice(0, 3)

  const isOutOfStock = product.status === 'out_of_stock' || product.availability_count === 0
  const isLowStock = !isOutOfStock && product.availability_count > 0 && product.availability_count <= 3
  const currencySymbol = getCurrencySymbol(currency)
  const priceAmount = formatProductPrice(product.price, currency, false).replace(
    new RegExp(`^${currencySymbol.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*`),
    ''
  )

  const productUrl = `${SITE_URL}/product/${id}`
  const storeUrl = product.store?.store_username
    ? getStorefrontUrl(product.store.store_username)
    : undefined

  // Route the breadcrumb through the category landing page when the product's
  // category maps to one - it hands the category page an internal link from
  // every product on it, and puts the ranking term in the SERP trail.
  const seoCategorySlug = getCategorySlugForDbName(product.category)
  const seoCategory = seoCategorySlug
    ? getSeoCategoryBySlug(seoCategorySlug)
    : undefined

  const breadcrumbItems: Crumb[] = [
    { name: 'Thrift Nepal', path: '/' },
    ...(seoCategory
      ? [{ name: seoCategory.label, path: `/thrift/${seoCategory.slug}` }]
      : []),
    // storeUrl is a cross-host subdomain URL; absoluteUrl passes it through.
    ...(product.store?.name && storeUrl
      ? [{ name: product.store.name, path: storeUrl }]
      : []),
    { name: product.title, path: `/product/${id}` },
  ]

  // Offers without a priceValidUntil are treated as stale by Google. Thrift
  // listings have no natural expiry, so we assert a rolling one-year window.
  const priceValidUntil = new Date(
    new Date(product.updated_at || product.created_at).getTime() +
      365 * 24 * 60 * 60 * 1000
  )
    .toISOString()
    .slice(0, 10)

  return (
    <div className="min-h-screen bg-background">
      <TrackViewItem
        itemId={product.id}
        itemName={product.title}
        price={product.price}
        currency={currency}
        category={product.category}
        brand={product.store?.name}
      />
      <JsonLd
        data={[
          buildProductSchema(product, {
            productUrl,
            storeUrl,
            images: allImages,
            isOutOfStock,
            currency,
            priceValidUntil,
            returnWindowDays: getReturnWindowDays(product.category),
          }),
          buildBreadcrumbSchema(breadcrumbItems),
        ]}
      />
      {/* Top navigation bar: back action + Thriftverse brand */}
      <div className="border-border/60 bg-surface border-b">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6 sm:py-4 lg:px-8">
          <BackButton />

          <Link
            href="/"
            aria-label="Explore more Thriftverse stores"
            className="group border-border/70 bg-surface text-primary/85 hover:border-primary/40 hover:text-primary inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-sans text-xs font-semibold tracking-wide transition-colors sm:gap-2 sm:px-4 sm:py-2 sm:text-sm"
          >
            <Compass className="h-3.5 w-3.5" strokeWidth={2.5} />
            <span>Explore more</span>
            <ArrowUpRight
              className="text-primary/40 group-hover:text-primary hidden h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 sm:inline-block"
              strokeWidth={2.5}
            />
          </Link>
        </div>
      </div>

      {/* Product Details */}
      <section className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8 lg:py-12">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2 lg:gap-14">
          {/* Image Gallery */}
          <ImageGallery images={allImages} productTitle={product.title} />

          {/* Product Info */}
          <div className="flex flex-col">
            {/* Eyebrow: Visit Store */}
            {product.store && storeUrl && (
              <a
                href={storeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group border-border/70 bg-surface text-primary/80 hover:border-primary/40 hover:text-primary mb-5 inline-flex w-fit items-center gap-2 rounded-full border px-3 py-1.5 font-sans text-xs font-semibold tracking-wide transition-colors sm:text-sm"
              >
                <Store className="h-3.5 w-3.5" strokeWidth={2} />
                <span>{product.store.name}</span>
                <ArrowUpRight
                  className="text-primary/40 group-hover:text-primary h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  strokeWidth={2.5}
                />
              </a>
            )}

            {/* Category eyebrow */}
            <p className="text-primary/60 mb-2 font-sans text-[11px] font-semibold tracking-[0.22em] uppercase">
              {product.category}
            </p>

            {/* Product Title */}
            <h1 className="font-heading text-primary mb-5 text-2xl leading-tight font-bold tracking-tight sm:text-4xl lg:text-[44px]">
              {product.title}
            </h1>

            {/* Price + availability */}
            <div className="mb-6 flex flex-wrap items-baseline gap-x-4 gap-y-2">
              <div className="flex items-baseline gap-1.5">
                <span className="text-secondary font-heading text-base font-semibold sm:text-xl">
                  {currencySymbol}
                </span>
                <span className="text-secondary font-heading text-4xl font-bold tracking-tight sm:text-5xl">
                  {priceAmount}
                </span>
              </div>

              {isOutOfStock ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-3 py-1 text-[11px] font-bold tracking-wide text-red-700 uppercase">
                  <span className="h-1.5 w-1.5 rounded-full bg-red-600" />
                  Sold out
                </span>
              ) : isLowStock ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-bold tracking-wide text-amber-800 uppercase">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                  Only {product.availability_count} left
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-bold tracking-wide text-emerald-800 uppercase">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  In stock
                </span>
              )}
            </div>

            {/* Description */}
            {product.description && (
              <div className="mb-6">
                <ExpandableDescription description={product.description} />
              </div>
            )}

            {/* Meta key/value row */}
            <dl className="border-border/60 mb-8 grid grid-cols-2 divide-x divide-border/60 overflow-hidden rounded-2xl border bg-surface">
              <div className="p-4 sm:p-5">
                <dt className="text-primary/60 mb-1 font-sans text-[10px] font-semibold tracking-[0.18em] uppercase">
                  Category
                </dt>
                <dd className="text-primary font-sans text-sm font-semibold capitalize sm:text-base">
                  {product.category}
                </dd>
              </div>
              <div className="p-4 sm:p-5">
                <dt className="text-primary/60 mb-1 font-sans text-[10px] font-semibold tracking-[0.18em] uppercase">
                  Availability
                </dt>
                <dd className="text-primary font-sans text-sm font-semibold sm:text-base">
                  {product.availability_count}{' '}
                  {product.availability_count === 1 ? 'item' : 'items'}
                </dd>
              </div>
            </dl>

            {/* Product details (condition + structured fields) */}
            {(product.condition || detailEntries.length > 0) && (
              <div className="border-border/60 bg-surface mb-8 overflow-hidden rounded-2xl border p-5">
                <h2 className="text-primary/60 mb-4 font-sans text-[10px] font-semibold tracking-[0.18em] uppercase">
                  Product details
                </h2>
                <dl className="space-y-2.5 font-sans text-sm">
                  {product.condition && (
                    <div className="flex justify-between gap-4">
                      <dt className="text-primary/60">Condition</dt>
                      <dd className="text-primary text-right font-semibold">
                        {product.condition}
                      </dd>
                    </div>
                  )}
                  {detailEntries.map((e) => (
                    <div key={e.label} className="flex justify-between gap-4">
                      <dt className="text-primary/60">{e.label}</dt>
                      <dd className="text-primary text-right">{e.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {/* Seller's quality checklist (legacy listings) */}
            {product.checklist_confirmations &&
              product.checklist_confirmations.length > 0 && (
                <div className="border-border/60 bg-surface mb-8 overflow-hidden rounded-2xl border p-5">
                  <h2 className="text-primary/60 mb-4 font-sans text-[10px] font-semibold tracking-[0.18em] uppercase">
                    Seller&apos;s quality checklist
                  </h2>
                  <ul className="space-y-2.5">
                    {product.checklist_confirmations.map((c, i) => (
                      <li
                        key={`${i}-${c.label}`}
                        className="flex items-start gap-2.5 font-sans text-sm"
                      >
                        <span
                          aria-hidden
                          className={`mt-0.5 font-bold ${
                            c.checked ? 'text-emerald-600' : 'text-primary/35'
                          }`}
                        >
                          {c.checked ? '✓' : '✗'}
                        </span>
                        <span
                          className={
                            c.checked ? 'text-primary' : 'text-primary/45'
                          }
                        >
                          {c.label}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

            {/* Purchase actions */}
            <div className="mt-auto">
              {/* Renders nothing unless a campaign is live. Placed directly
                  above the buy button because that is where the delivery cost
                  is about to become the shopper's problem. */}
              <FreeDeliveryBanner className="mb-4" />
              <ProductPurchaseSection
                productId={product.id}
                productName={product.title}
                price={product.price}
                currency={currency}
                availabilityCount={product.availability_count}
                isOutOfStock={isOutOfStock}
                storeId={product.store_id}
                storeName={product.store?.name || product.store?.store_username || 'Store'}
                coverImage={product.cover_image}
              />

              {/* Trust row */}
              <ul className="text-primary/65 mt-6 grid grid-cols-3 gap-2 border-t border-border/60 pt-5 text-center">
                <li className="flex flex-col items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4" strokeWidth={2} />
                  <span className="font-sans text-[11px] font-medium leading-tight">
                    Secure checkout
                  </span>
                </li>
                <li className="flex flex-col items-center gap-1.5">
                  <Truck className="h-4 w-4" strokeWidth={2} />
                  <span className="font-sans text-[11px] font-medium leading-tight">
                    Shipped via NCM
                  </span>
                </li>
                <li className="flex flex-col items-center gap-1.5">
                  <Mail className="h-4 w-4" strokeWidth={2} />
                  <span className="font-sans text-[11px] font-medium leading-tight">
                    Email tracking
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* More from this store */}
      {relatedProducts.length > 0 && (
        <>
          <SectionDivider />
          <section className="mx-auto max-w-6xl px-4 pb-12 sm:px-6 sm:pb-16 lg:px-8">
            <div className="mb-6 flex items-end justify-between gap-3 sm:mb-8">
              <div className="min-w-0">
                <p className="text-primary/60 mb-1 font-sans text-[10px] font-semibold tracking-[0.22em] uppercase sm:text-[11px]">
                  Keep exploring
                </p>
                <h2 className="font-heading text-primary truncate text-xl font-bold tracking-tight sm:text-3xl">
                  More from {product.store?.name}
                </h2>
              </div>
              <Link
                href="/"
                className="text-primary/70 hover:text-primary inline-flex shrink-0 items-center gap-1 font-sans text-xs font-semibold tracking-wide transition-colors sm:text-sm"
              >
                View all
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2.5} />
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-3">
              {relatedProducts.map((relatedProduct) => (
                <ProductCard
                  key={relatedProduct.id}
                  product={relatedProduct}
                  currency={currency}
                />
              ))}
            </div>
          </section>
        </>
      )}

      {/* Minimal brand footer */}
      <SectionDivider spacing="sm" />
      <footer className="mx-auto max-w-6xl px-4 pb-8 sm:px-6 sm:pb-10 lg:px-8">
        <StoreMinimalFooter />
      </footer>

      {/* Floating Cart Button */}
      <CartButton storeId={product.store_id} />
    </div>
  )
}

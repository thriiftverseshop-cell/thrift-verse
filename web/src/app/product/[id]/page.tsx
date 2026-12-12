import { getCategories, getProductById } from '@/actions'
import LookingForCard from '@/_components/looking-for/LookingForCard'
import { getBrands, getSubcategories } from '@/actions/categories'
import { getMoreLikeThis } from '@/actions/more-like-this'
import BackButton from '@/_components/BackButton'
import FadeImage from '@/_components/common/FadeImage'
import VerifiedBadge from '@/_components/common/VerifiedBadge'
import ExploreNavbar from '@/_components/explore/ExploreNavbar'
import FreeDeliveryBanner from '@/_components/FreeDeliveryBanner'
import Footer from '@/_components/landing/Footer'
import MoreLikeThis from '@/_components/product/MoreLikeThis'
import ProductGallery from '@/_components/product/ProductGallery'
import ProductPriceRow from '@/_components/product/ProductPriceRow'
import ShareButtons from '@/_components/product/ShareButtons'
import ProductPurchaseSection from '@/_components/ProductPurchaseSection'
import TrackViewItem from '@/_components/analytics/TrackViewItem'
import JsonLd from '@/_components/seo/JsonLd'
import {
  authenticityLabel,
  legacyBrandKey,
  productBrandName,
} from '@/lib/brands'
import { departmentLabel } from '@/lib/departments'
import { pinTint } from '@/lib/card-layout'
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
import {
  formatProductPrice,
  getOriginalPrice,
} from '@/utils/formatPrice'
import { getStorefrontUrl } from '@/utils/domainHelpers'
import { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

/**
 * ISR Configuration
 *
 * Product pages hold a full week so a crawler sweeping the catalogue cannot
 * turn every product into a daily cache write. Accuracy does NOT rely on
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
export const revalidate = 604800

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

// The graded conditions sellers pick from in the app, worst to best, with the
// app's own wording (lib/validations/product.ts). "Vintage Item" describes age,
// not wear, so it gets its note but no grade bar.
const CONDITION_GRADES = ['Lightly Used', 'Excellent Condition', 'Brand New']
const CONDITION_NOTES: Record<string, string> = {
  'Brand New': 'Unused, in original packaging or with tags.',
  'Excellent Condition': 'Like new, with no visible flaws.',
  'Lightly Used': 'Minor signs of use.',
  'Vintage Item': 'Older item with character or age.',
}

// Detail fields shown as pills under the price; the rest are tiles under
// "About this piece". Brand and original price have their own places (and so
// does an older listing's brand answer when it stands in for the brand).
const CHIP_KEYS = ['size', 'color', 'colour', 'material']
const OWN_PLACE_KEYS = ['brand', 'original_price']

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
  const detailEntries: { key: string; label: string; value: string }[] = []
  for (const f of productCategory?.fields || []) {
    const v = detailMap[f.key]
    if (v != null && String(v).trim()) {
      detailEntries.push({ key: f.key, label: f.label, value: String(v) })
      usedKeys.add(f.key)
    }
  }
  for (const [k, v] of Object.entries(detailMap)) {
    if (usedKeys.has(k)) continue
    if (v != null && String(v).trim()) {
      detailEntries.push({
        key: k,
        label: k.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        value: String(v),
      })
    }
  }
  // The picked brand (app migration 075; its name is kept on the listing, so
  // one waiting for approval shows too), else the seller's old free-text
  // answer. An approved brand links to /shop?brand=, a waiting one doesn't;
  // an old answer searches for itself, as before.
  const brand = productBrandName(product)
  const brandFromKey = legacyBrandKey(product)
  const approvedBrand = product.brand_id
    ? ((await getBrands()).find((b) => b.id === product.brand_id) ?? null)
    : null
  const brandHref = approvedBrand
    ? `/shop?brand=${encodeURIComponent(approvedBrand.slug)}`
    : brand && !product.brand_id
      ? `/shop?q=${encodeURIComponent(brand)}`
      : null
  const authenticity = authenticityLabel(product.authenticity)
  const ownPlaceKeys = brandFromKey ? [...OWN_PLACE_KEYS, brandFromKey] : OWN_PLACE_KEYS
  // Who it's for (app migration 081) leads the chips: "Women", "Size M"...
  const department = departmentLabel(product.department)
  const chips = [
    ...(department ? [{ label: department, phoneOnly: false }] : []),
    ...detailEntries
      .filter((e) => CHIP_KEYS.includes(e.key))
      .map((e) => ({ label: e.key === 'size' ? `Size ${e.value}` : e.value, phoneOnly: false })),
  ]
  const detailTiles = detailEntries.filter(
    (e) => !CHIP_KEYS.includes(e.key) && !ownPlaceKeys.includes(e.key)
  )

  // First page of "More like this", in the HTML; the rest scrolls in.
  const moreLikeThis = await getMoreLikeThis(product.id, product.category, 0)

  const isOutOfStock = product.status === 'out_of_stock' || product.availability_count === 0
  const availabilityText = isOutOfStock
    ? 'Sold'
    : product.availability_count === 1
      ? 'Only one available'
      : `${product.availability_count} available`

  // Phones fold condition, the return window and stock into the chip row; from
  // md they have their own places (condition block, guarantee box, top row).
  const returnDaysForChip = getReturnWindowDays(product.category)
  chips.push(
    ...[
      product.condition,
      returnDaysForChip ? `${returnDaysForChip}-day returns` : null,
      isOutOfStock ? 'Sold' : product.availability_count === 1 ? 'Only 1' : null,
    ]
      .filter((label): label is string => Boolean(label))
      .map((label) => ({ label, phoneOnly: true }))
  )

  const originalPrice = getOriginalPrice(product.details, product.price)
  // What the Thriftverse-offer sale price needs (ProductPriceRow works it out
  // on the client, since offers change far more often than this page's cache).
  const offerProduct = {
    id: product.id,
    price: product.price,
    category_id: product.category_id ?? null,
    subcategory_id: product.subcategory_id ?? null,
    price_changed_at: product.price_changed_at ?? null,
    details: product.details,
  }

  const conditionGrade = product.condition
    ? CONDITION_GRADES.indexOf(product.condition)
    : -1
  const conditionNote = product.condition
    ? CONDITION_NOTES[product.condition]
    : undefined
  const returnDays = getReturnWindowDays(product.category)

  const productUrl = `${SITE_URL}/product/${id}`
  const storeUrl = product.store?.store_username
    ? getStorefrontUrl(product.store.store_username)
    : undefined
  const storeAvatar = product.store?.profile_image?.startsWith('http')
    ? product.store.profile_image
    : undefined
  const storeMeta = product.store?.store_username
    ? `@${product.store.store_username}`
    : ''

  // Route the breadcrumb through the category landing page when the product's
  // category maps to one - it hands the category page an internal link from
  // every product on it, and puts the ranking term in the SERP trail.
  const seoCategorySlug = getCategorySlugForDbName(product.category)
  const seoCategory = seoCategorySlug
    ? getSeoCategoryBySlug(seoCategorySlug)
    : undefined
  // Its sub-category (app migration 071), linked to the category page's chip.
  // A hidden one has no chip, so it isn't shown. One the seller suggested
  // that's waiting for an admin (075) shows its name, without a link.
  const subcategoryRow = product.subcategory_id
    ? ((await getSubcategories()).find((sub) => sub.id === product.subcategory_id) ?? null)
    : null
  const subcategory = subcategoryRow?.is_active ? subcategoryRow : null
  const waitingSubcategoryName =
    !subcategory &&
    product.subcategory_id &&
    (!subcategoryRow || subcategoryRow.status === 'pending')
      ? product.subcategory_name?.trim() || null
      : null
  const subcategoryPath =
    seoCategory && subcategory
      ? `/thrift/${seoCategory.slug}?sub=${encodeURIComponent(subcategory.slug)}`
      : null

  const breadcrumbItems: Crumb[] = [
    { name: 'Thrift Nepal', path: '/' },
    ...(seoCategory
      ? [{ name: seoCategory.label, path: `/thrift/${seoCategory.slug}` }]
      : []),
    ...(subcategory && subcategoryPath
      ? [{ name: subcategory.name, path: subcategoryPath }]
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
    // Phones pad for the buy bar pinned to the bottom of the screen.
    <div className="bg-background text-primary min-h-screen pb-28 md:pb-0">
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
            returnWindowDays: returnDays,
          }),
          buildBreadcrumbSchema(breadcrumbItems),
        ]}
      />

      <ExploreNavbar />

      <div className="flex items-start justify-center gap-4 px-2.5 pt-2.5 md:px-5 md:pt-3">
        <BackButton className="hover:bg-fill hidden md:flex" />

        <article className="flex min-w-0 flex-[0_1_1016px] flex-col md:overflow-hidden md:rounded-[32px] md:border md:border-border lg:flex-row">
          <div className="min-w-0 md:mx-auto md:w-full md:max-w-[520px] md:p-4 lg:max-w-none lg:flex-[1_1_440px]">
            <ProductGallery
              images={allImages}
              title={product.title}
              productId={product.id}
              shareUrl={productUrl}
              tint={pinTint(product.id)}
            />
          </div>

          <div className="flex min-w-0 flex-col gap-[18px] px-2 pt-4 md:gap-[22px] md:px-8 md:pt-2 md:pb-8 lg:flex-[1_1_400px] lg:pt-7 lg:pr-8 lg:pl-5">
            {/* Phones have share on the photo and stock in the chips instead. */}
            <div className="hidden items-center justify-between gap-2 md:flex">
              <div className="-ml-3">
                <ShareButtons url={productUrl} title={product.title} />
              </div>
              <span className="text-muted text-[13px] font-semibold">
                {availabilityText}
              </span>
            </div>

            <div>
              {seoCategory &&
                ((subcategory && subcategoryPath) || waitingSubcategoryName) && (
                <nav
                  aria-label="Breadcrumb"
                  className="text-muted mb-1.5 text-[13px] font-semibold"
                >
                  <Link href={`/thrift/${seoCategory.slug}`} className="hover:underline">
                    {seoCategory.label}
                  </Link>
                  <span aria-hidden> › </span>
                  {subcategory && subcategoryPath ? (
                    <Link href={subcategoryPath} className="hover:underline">
                      {subcategory.name}
                    </Link>
                  ) : (
                    <span>{waitingSubcategoryName}</span>
                  )}
                </nav>
              )}
              {(brand || authenticity) && (
                <p className="text-[13px] font-semibold md:text-sm">
                  {brand &&
                    (brandHref ? (
                      <Link href={brandHref} className="underline">
                        {brand}
                      </Link>
                    ) : (
                      <span>{brand}</span>
                    ))}
                  {authenticity && (
                    <span className="text-muted">
                      {brand ? ' · ' : ''}
                      {authenticity}
                    </span>
                  )}
                </p>
              )}
              <h1 className="mt-1 text-[26px] leading-[1.12] font-extrabold tracking-[-0.03em] md:mt-1.5 md:text-[34px]">
                {product.title}
              </h1>
            </div>

            <ProductPriceRow
              product={offerProduct}
              currency={currency}
              isOutOfStock={isOutOfStock}
            />

            {chips.length > 0 && (
              <ul
                className={`flex flex-wrap gap-1.5 md:gap-2 ${
                  chips.every((chip) => chip.phoneOnly) ? 'md:hidden' : ''
                }`}
              >
                {chips.map((chip) => (
                  <li
                    key={chip.label}
                    className={`bg-fill h-[34px] items-center rounded-full px-3 text-[13px] font-semibold md:h-9 md:px-3.5 md:text-sm ${
                      chip.phoneOnly ? 'inline-flex md:hidden' : 'inline-flex'
                    }`}
                  >
                    {chip.label}
                  </li>
                ))}
              </ul>
            )}

            {product.condition && (
              <div className="flex flex-col gap-2.5">
                <b className="hidden text-[15px] md:block">Condition: {product.condition}</b>
                {conditionGrade >= 0 && (
                  <div
                    role="img"
                    aria-label={`Condition: ${product.condition}, grade ${conditionGrade + 1} of ${CONDITION_GRADES.length}`}
                    className="grid gap-1"
                    style={{ gridTemplateColumns: `repeat(${CONDITION_GRADES.length}, minmax(0, 1fr))` }}
                  >
                    {CONDITION_GRADES.map((grade, i) => (
                      <span
                        key={grade}
                        className={`h-[5px] rounded-[3px] md:h-1.5 ${
                          i <= conditionGrade ? 'bg-primary' : 'bg-fill'
                        }`}
                      />
                    ))}
                  </div>
                )}
                {conditionNote && (
                  <p className="text-muted text-[13px] leading-[1.55] md:text-sm">
                    {conditionNote}
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-col gap-3">
              {/* Renders nothing unless a campaign is live. Placed directly
                  above the buy button because that is where the delivery cost
                  is about to become the shopper's problem. */}
              <FreeDeliveryBanner />
              <ProductPurchaseSection
                productId={product.id}
                productName={product.title}
                price={product.price}
                originalPrice={originalPrice}
                offerProduct={offerProduct}
                currency={currency}
                availabilityCount={product.availability_count}
                isOutOfStock={isOutOfStock}
                storeId={product.store_id}
                storeName={product.store?.name || product.store?.store_username || 'Store'}
                coverImage={product.cover_image}
              />
            </div>

            {isOutOfStock && (
              <LookingForCard
                title="Sold, but want one like it?"
                body="Every piece here is one of a kind. Tell sellers what you're after and they'll come to you."
                initialQuery={product.title}
                initialCategory={product.category}
              />
            )}

            <div className="bg-tint-sage flex flex-col gap-2.5 rounded-[20px] px-4 py-3.5 text-[13px] leading-[1.55] md:px-[18px] md:py-4 md:text-sm">
              <span>
                <b>Thriftverse Guarantee.</b>{' '}
                {returnDays
                  ? `Report within ${returnDays} ${returnDays === 1 ? 'day' : 'days'} of delivery if it’s not as described, for a full refund.`
                  : 'Full refund if it’s not as described.'}{' '}
                <Link href="/return-refund-policy" className="font-semibold underline">
                  Returns policy
                </Link>
              </span>
              <span>
                <b>Delivery:</b> by NCM, anywhere in Nepal.
              </span>
            </div>

            {product.store && (
              <div className="flex items-center gap-3">
                <span className="bg-tint-slate relative block h-11 w-11 shrink-0 overflow-hidden rounded-full md:h-12 md:w-12">
                  {storeAvatar && (
                    <FadeImage src={storeAvatar} alt="" className="object-cover" sizes="48px" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1">
                    <b className="truncate">{product.store.name}</b>
                    {product.store.is_verified && <VerifiedBadge className="h-4 w-4" />}
                  </div>
                  {storeMeta && (
                    <div className="text-muted truncate text-xs md:text-[13px]">{storeMeta}</div>
                  )}
                </div>
                {storeUrl && (
                  <a
                    href={storeUrl}
                    className="bg-fill hover:bg-primary/10 inline-flex h-10 shrink-0 items-center rounded-full px-4 text-[13px] font-semibold transition-colors md:h-11 md:px-[18px] md:text-sm"
                  >
                    <span className="md:hidden">Visit</span>
                    <span className="hidden md:inline">Visit store</span>
                  </a>
                )}
              </div>
            )}

            {(product.description || detailTiles.length > 0) && (
              <div className="flex flex-col gap-2.5">
                <b>About this piece</b>
                {product.description && (
                  <p className="text-muted text-[13px] leading-[1.6] whitespace-pre-line md:text-sm md:leading-[1.65]">
                    {product.description}
                  </p>
                )}
                {detailTiles.length > 0 && (
                  <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
                    {detailTiles.map((e) => (
                      <div key={e.key} className="bg-fill min-w-0 rounded-[14px] px-3 py-2.5">
                        <dt className="text-muted truncate text-xs">{e.label}</dt>
                        <dd className="mt-0.5 font-bold break-words">{e.value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            )}

            {/* Seller's quality checklist (legacy listings) */}
            {product.checklist_confirmations &&
              product.checklist_confirmations.length > 0 && (
                <div className="flex flex-col gap-2.5">
                  <b>Seller&apos;s quality checklist</b>
                  <ul className="flex flex-col gap-2 text-sm">
                    {product.checklist_confirmations.map((c, i) => (
                      <li key={`${i}-${c.label}`} className="flex items-start gap-2.5">
                        <span
                          aria-hidden
                          className={`font-bold ${c.checked ? 'text-deal' : 'text-muted'}`}
                        >
                          {c.checked ? '✓' : '✗'}
                        </span>
                        <span className={c.checked ? '' : 'text-muted'}>{c.label}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
          </div>
        </article>

        <span aria-hidden className="hidden w-12 shrink-0 md:block" />
      </div>

      <MoreLikeThis
        productId={product.id}
        category={product.category}
        initialProducts={moreLikeThis.products}
        initialHasMore={moreLikeThis.hasMore}
        fallbackCurrency={currency}
      />

      <Footer />
    </div>
  )
}

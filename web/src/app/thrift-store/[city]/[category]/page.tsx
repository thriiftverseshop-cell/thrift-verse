import ExploreNavbar from '@/_components/explore/ExploreNavbar'
import FaqBlock from '@/_components/seo/FaqBlock'
import JsonLd from '@/_components/seo/JsonLd'
import { LandingProductGrid } from '@/_components/seo/LandingGrids'
import LandingLinks from '@/_components/seo/LandingLinks'
import SeoIntro from '@/_components/seo/SeoIntro'
import StoreMinimalFooter, {
  PAGE_FOOTER_LAYOUT,
} from '@/_components/store/StoreMinimalFooter'
import { getSeoCatalogue } from '@/actions/catalogue'
import {
  CATEGORY_SLUGS,
  SEO_CATEGORIES,
  getSeoCategoryBySlug,
} from '@/lib/seo/categories-seo'
import { productsInCategory, productsInCity } from '@/lib/seo/landing'
import { CITY_SLUGS, getCityBySlug, NEPAL_CITIES } from '@/lib/seo/locations'
import { buildPageMetadata, fitTitle } from '@/lib/seo/metadata'
import {
  buildBreadcrumbSchema,
  buildCollectionPageSchema,
  buildFaqSchema,
  buildProductItemListSchema,
  type Crumb,
} from '@/lib/seo/schemas'
import { SITE_KEYWORDS } from '@/lib/seo/site'
import { isComboIndexable } from '@/lib/seo/thresholds'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

export const revalidate = 86400

// The full city x category cross-product is registered; each page then grades
// itself against its own inventory at render time. See lib/seo/thresholds.ts.
export async function generateStaticParams() {
  return CITY_SLUGS.flatMap((city) =>
    CATEGORY_SLUGS.map((category) => ({ city, category }))
  )
}

interface ComboPageProps {
  params: Promise<{ city: string; category: string }>
}

const titleFor = (label: string, cityName: string) =>
  fitTitle([
    `Thrift ${label} in ${cityName} | Buy Secondhand Online`,
    `Thrift ${label} in ${cityName} | Secondhand`,
    `Thrift ${label} in ${cityName}`,
  ])

const pathFor = (citySlug: string, categorySlug: string) =>
  `/thrift-store/${citySlug}/${categorySlug}`

function descriptionFor(term: string, cityName: string, count: number) {
  const inventory = count > 0 ? `${count} items available. ` : ''
  return `Buy preloved ${term} from thrift sellers in ${cityName}, Nepal. ${inventory}eSewa checkout, cash on delivery, and NCM delivery nationwide.`
}

export async function generateMetadata({
  params,
}: ComboPageProps): Promise<Metadata> {
  const { city: citySlug, category: categorySlug } = await params
  const city = getCityBySlug(citySlug)
  const category = getSeoCategoryBySlug(categorySlug)
  if (!city || !category) return {}

  const catalogue = await getSeoCatalogue()
  const count = productsInCategory(
    productsInCity(catalogue, city.slug),
    category
  ).length
  const label = category.label.toLowerCase()
  const name = city.name.toLowerCase()

  return buildPageMetadata({
    title: titleFor(category.label, city.name),
    description: descriptionFor(category.term, city.name, count),
    path: pathFor(city.slug, category.slug),
    keywords: [
      ...SITE_KEYWORDS,
      `thrift ${label} ${name}`,
      `secondhand ${label} ${name}`,
      `preloved ${label} ${name}`,
    ],
    indexable: isComboIndexable(count),
  })
}

export default async function CityCategoryPage({ params }: ComboPageProps) {
  const { city: citySlug, category: categorySlug } = await params
  const city = getCityBySlug(citySlug)
  const category = getSeoCategoryBySlug(categorySlug)

  // notFound(), not a redirect: an unknown slug is not a moved page, and a
  // redirect from inside this ISR route would answer 200 with an empty body.
  if (!city || !category) notFound()

  const catalogue = await getSeoCatalogue()
  const cityProducts = productsInCity(catalogue, city.slug)
  const products = productsInCategory(cityProducts, category)

  // A thin combo renders rather than redirecting. This used to call
  // permanentRedirect() here, which cannot work: the route is ISR, so Next
  // bakes the redirect into the cached payload and serves it as an HTTP 200
  // with an empty body. Verified against a production build - 82 of the 96
  // combos were answering 200 with zero words, visible only to clients that
  // execute JavaScript. Crawlers saw 82 blank pages.
  //
  // There is nothing to consolidate by redirecting anyway: a combo below the
  // index gate is noindex, absent from the sitemap, and never linked from
  // another page, so it accumulates no equity. What it does get is the
  // occasional direct or external hit, and those deserve a real page. The
  // metadata above still marks it noindex until it clears isComboIndexable,
  // so this cannot become a doorway page.

  const sellerCount = new Set(products.map((p) => p.store_id)).size

  const siblingCounts = SEO_CATEGORIES.filter(
    (other) => other.slug !== category.slug
  ).map((other) => ({
    other,
    count: productsInCategory(cityProducts, other).length,
  }))

  const toSiblingLink = ({
    other,
    count,
  }: (typeof siblingCounts)[number]) => ({
    href: pathFor(city.slug, other.slug),
    label: `${other.label} in ${city.name}`,
    meta: String(count),
  })

  // Prefer the categories that clear the index gate. When none do - which is
  // exactly the case on a thin page - fall back to any category in this city
  // with stock, so the reader is never handed a dead end.
  const indexableSiblings = siblingCounts.filter(({ count }) =>
    isComboIndexable(count)
  )
  const siblingCategories = (
    indexableSiblings.length > 0
      ? indexableSiblings
      : siblingCounts.filter(({ count }) => count > 0)
  ).map(toSiblingLink)

  // Same category, other cities that actually have it. On a zero-stock page
  // this is the most useful onward link there is.
  const otherCities = NEPAL_CITIES.filter((other) => other.slug !== city.slug)
    .map((other) => ({
      other,
      count: productsInCategory(productsInCity(catalogue, other.slug), category)
        .length,
    }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 6)
    .map(({ other, count }) => ({
      href: pathFor(other.slug, category.slug),
      label: `${category.label} in ${other.name}`,
      meta: String(count),
    }))

  const trail: Crumb[] = [
    { name: 'Thrift Nepal', path: '/' },
    { name: `Thrift in ${city.name}`, path: `/thrift-store/${city.slug}` },
    { name: category.label, path: pathFor(city.slug, category.slug) },
  ]

  const faqs = [
    {
      question: `Where can I buy secondhand ${category.term} in ${city.name}?`,
      answer: `Thriftverse lists preloved ${category.term} from sellers based in and around ${city.name}: ${city.localities.slice(0, 3).join(', ')} and nearby. Order online with eSewa or cash on delivery; local delivery is usually ${city.deliveryEstimate}.`,
    },
    {
      question: `How long does delivery to ${city.name} take?`,
      answer: `Orders from ${city.name} sellers typically arrive in ${city.deliveryEstimate}. Sellers elsewhere in Nepal ship to ${city.name} through NCM, with a tracking code emailed as soon as the parcel is dropped.`,
    },
    ...category.faqs.slice(0, 2),
  ]

  return (
    <div className="bg-background min-h-screen">
      <ExploreNavbar />

      <JsonLd
        data={[
          buildCollectionPageSchema({
            name: `Thrift ${category.label} in ${city.name}`,
            description: descriptionFor(
              category.term,
              city.name,
              products.length
            ),
            path: pathFor(city.slug, category.slug),
          }),
          buildBreadcrumbSchema(trail),
          buildProductItemListSchema(
            products,
            `Thrift ${category.label} in ${city.name}`
          ),
          buildFaqSchema(faqs),
        ]}
      />

      <SeoIntro
        eyebrow={`${city.name} · ${city.district}`}
        heading={`Thrift ${category.label} in ${city.name}`}
        paragraphs={[
          `Preloved ${category.term} listed by thrift sellers based in and around ${city.name}. Every piece is photographed as it actually is, with condition noted, and sold by the person who curated it, not a warehouse.`,
          `Pay with eSewa or cash on delivery. NCM handles delivery, so you can order from a ${city.name} seller wherever you are in Nepal; locally it usually lands in ${city.deliveryEstimate}.`,
        ]}
        stats={[
          { value: String(products.length), label: 'Items listed' },
          { value: String(sellerCount), label: 'Sellers' },
          { value: city.deliveryEstimate, label: 'Local delivery' },
        ]}
        breadcrumbs={trail}
      />

      <LandingProductGrid
        heading={`${category.label} from ${city.name} sellers`}
        products={products}
        emptyMessage="Nothing listed right now."
        moreHref={`/thrift-store/${city.slug}`}
        moreLabel={`Everything in ${city.name}`}
      />

      <LandingLinks
        heading={`More from ${city.name}`}
        links={siblingCategories}
      />

      <LandingLinks
        heading={`${category.label} elsewhere in Nepal`}
        links={[
          ...otherCities,
          {
            href: `/thrift/${category.slug}`,
            label: `All ${category.label.toLowerCase()} in Nepal`,
          },
        ]}
      />

      <FaqBlock
        heading={`${category.label} in ${city.name}: common questions`}
        faqs={faqs}
      />

      <StoreMinimalFooter className={PAGE_FOOTER_LAYOUT} />
    </div>
  )
}

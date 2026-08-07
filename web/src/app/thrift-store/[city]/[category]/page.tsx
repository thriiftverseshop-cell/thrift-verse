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
import { CITY_SLUGS, getCityBySlug } from '@/lib/seo/locations'
import { buildPageMetadata } from '@/lib/seo/metadata'
import {
  buildBreadcrumbSchema,
  buildCollectionPageSchema,
  buildFaqSchema,
  buildProductItemListSchema,
  type Crumb,
} from '@/lib/seo/schemas'
import { SITE_KEYWORDS } from '@/lib/seo/site'
import { isComboIndexable, shouldRedirectCombo } from '@/lib/seo/thresholds'
import type { Metadata } from 'next'
import { permanentRedirect } from 'next/navigation'

export const revalidate = 3600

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
  `Thrift ${label} in ${cityName} | Buy Secondhand Online`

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

  if (!city || !category) permanentRedirect('/')

  const catalogue = await getSeoCatalogue()
  const cityProducts = productsInCity(catalogue, city.slug)
  const products = productsInCategory(cityProducts, category)

  if (shouldRedirectCombo(products.length)) {
    permanentRedirect(`/thrift-store/${city.slug}`)
  }

  const sellerCount = new Set(products.map((p) => p.store_id)).size

  const siblingCategories = SEO_CATEGORIES.filter(
    (other) => other.slug !== category.slug
  )
    .map((other) => ({
      other,
      count: productsInCategory(cityProducts, other).length,
    }))
    .filter(({ count }) => isComboIndexable(count))
    .map(({ other, count }) => ({
      href: pathFor(city.slug, other.slug),
      label: `${other.label} in ${city.name}`,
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

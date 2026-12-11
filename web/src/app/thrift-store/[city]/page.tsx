import ExploreNavbar from '@/_components/explore/ExploreNavbar'
import FaqBlock from '@/_components/seo/FaqBlock'
import JsonLd from '@/_components/seo/JsonLd'
import {
  LandingProductGrid,
  LandingStoreGrid,
} from '@/_components/seo/LandingGrids'
import LandingLinks from '@/_components/seo/LandingLinks'
import SeoIntro from '@/_components/seo/SeoIntro'
import Footer from '@/_components/landing/Footer'
import { getSeoCatalogue } from '@/actions/catalogue'
import { SEO_CATEGORIES } from '@/lib/seo/categories-seo'
import {
  formatInventorySentence,
  productsInCategory,
  productsInCity,
  storesInCity,
} from '@/lib/seo/landing'
import { CITY_SLUGS, NEPAL_CITIES, getCityBySlug } from '@/lib/seo/locations'
import { buildPageMetadata, fitTitle } from '@/lib/seo/metadata'
import {
  buildBreadcrumbSchema,
  buildCityBusinessSchema,
  buildCollectionPageSchema,
  buildFaqSchema,
  buildProductItemListSchema,
  type Crumb,
} from '@/lib/seo/schemas'
import { SITE_KEYWORDS } from '@/lib/seo/site'
import { isCityIndexable, isComboIndexable } from '@/lib/seo/thresholds'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

export const revalidate = 86400

export async function generateStaticParams() {
  return CITY_SLUGS.map((city) => ({ city }))
}

interface CityPageProps {
  params: Promise<{ city: string }>
}

const titleFor = (cityName: string) =>
  fitTitle([
    `Thrift Store in ${cityName} | Buy Preloved Clothes Online`,
    `Thrift Store in ${cityName} | Preloved Clothes`,
    `Thrift Store in ${cityName}`,
  ])

const pathFor = (slug: string) => `/thrift-store/${slug}`

/**
 * Kept near Google's ~160-character snippet. The district is named only when
 * it differs from the city ("Butwal, Rupandehi"), never "Kathmandu, Kathmandu".
 */
function descriptionFor(cityName: string, district: string, count: number) {
  const place = district && district !== cityName ? `${cityName}, ${district}` : cityName
  const inventory = count > 0 ? `${count} preloved clothes, shoes and bags` : 'Preloved clothes, shoes and bags'
  return `Thrift shopping in ${place}: ${inventory} from local thrift sellers. Pay by eSewa or cash on delivery, NCM delivery across Nepal.`
}

export async function generateMetadata({
  params,
}: CityPageProps): Promise<Metadata> {
  const { city: slug } = await params
  const city = getCityBySlug(slug)
  if (!city) return {}

  const catalogue = await getSeoCatalogue()
  const count = productsInCity(catalogue, city.slug).length
  const name = city.name.toLowerCase()

  return buildPageMetadata({
    title: titleFor(city.name),
    description: descriptionFor(city.name, city.district, count),
    path: pathFor(city.slug),
    keywords: [
      ...SITE_KEYWORDS,
      `thrift ${name}`,
      `thrift in ${name}`,
      `thrift store ${name}`,
      `thrift shop ${name}`,
      `secondhand clothes ${name}`,
      `preloved ${name}`,
    ],
    // Cities with no inventory still render - they double as seller-acquisition
    // landing pages - but stay out of the index until a seller lists there.
    indexable: isCityIndexable(count),
  })
}

export default async function CityPage({ params }: CityPageProps) {
  const { city: slug } = await params
  const city = getCityBySlug(slug)
  if (!city) notFound()

  const catalogue = await getSeoCatalogue()
  const products = productsInCity(catalogue, city.slug)
  const stores = storesInCity(catalogue, city.slug)

  const categoryLinks = SEO_CATEGORIES.map((category) => ({
    category,
    count: productsInCategory(products, category).length,
  }))
    .filter(({ count }) => isComboIndexable(count))
    .map(({ category, count }) => ({
      href: `${pathFor(city.slug)}/${category.slug}`,
      label: `${category.label} in ${city.name}`,
      meta: String(count),
    }))

  const otherCityLinks = NEPAL_CITIES.filter(
    (other) => other.slug !== city.slug
  ).map((other) => ({ href: pathFor(other.slug), label: other.name }))

  const trail: Crumb[] = [
    { name: 'Thrift Nepal', path: '/' },
    { name: `Thrift in ${city.name}`, path: pathFor(city.slug) },
  ]

  const localities = city.localities
  const localityLine = `Sellers here list from ${localities.slice(0, -1).join(', ')} and ${localities[localities.length - 1]}.`

  return (
    <div className="bg-background min-h-screen">
      <ExploreNavbar />

      <JsonLd
        data={[
          buildCollectionPageSchema({
            name: `Thrift Stores in ${city.name}, Nepal`,
            description: descriptionFor(
              city.name,
              city.district,
              products.length
            ),
            path: pathFor(city.slug),
          }),
          buildCityBusinessSchema(city, { path: pathFor(city.slug) }),
          buildBreadcrumbSchema(trail),
          buildProductItemListSchema(
            products,
            `Thrift items available in ${city.name}`
          ),
          buildFaqSchema(city.faqs),
        ]}
      />

      <SeoIntro
        eyebrow={`${city.district} · ${city.province} Province`}
        heading={`Thrift Stores in ${city.name}, Nepal`}
        paragraphs={[
          ...city.intro,
          `${formatInventorySentence(products.length, stores.length, city.name)} ${localityLine}`,
        ]}
        stats={[
          { value: String(products.length), label: 'Items listed' },
          { value: String(stores.length), label: 'Verified sellers' },
          { value: city.deliveryEstimate, label: 'Local delivery' },
        ]}
        breadcrumbs={trail}
      />

      <LandingProductGrid
        heading={`Preloved finds from ${city.name} sellers`}
        products={products}
        emptyMessage={`No ${city.name} sellers have listed anything yet. If you thrift in ${city.name}, you can open a free store and be the first.`}
        moreHref="/"
        moreLabel="Browse every city"
      />

      <LandingStoreGrid
        heading={`Thrift stores based in ${city.name}`}
        stores={stores}
        products={products}
        emptyMessage={`No verified stores in ${city.name} yet, but sellers from across Nepal deliver here in ${city.deliveryEstimate}.`}
      />

      <LandingLinks
        heading={`Shop ${city.name} by category`}
        description={`Categories with enough ${city.name} stock to browse on their own.`}
        links={categoryLinks}
      />

      <FaqBlock
        heading={`Thrifting in ${city.name}: common questions`}
        faqs={city.faqs}
      />

      <section className="mx-auto max-w-6xl px-4 pb-4 sm:px-6 lg:px-8">
        <div className="border-border/60 bg-surface rounded-3xl border border-dashed px-6 py-8 text-center sm:px-10 sm:py-10">
          <h2 className="font-heading text-primary text-xl font-bold tracking-tight sm:text-2xl">
            Selling in {city.name}?
          </h2>
          <p className="text-primary/70 mx-auto mt-2 max-w-xl font-sans text-sm leading-relaxed sm:text-[15px]">
            Open a free store and get your own address at
            yourname.thriftverse.shop. No listing fee, no monthly fee, and a
            small commission only when something sells.
          </p>
          <Link
            href="/start-selling"
            className="bg-primary text-surface hover:bg-primary/90 mt-5 inline-flex items-center gap-2 rounded-full px-5 py-2.5 font-sans text-sm font-semibold tracking-wide shadow-sm transition-colors duration-200"
          >
            Open your store
          </Link>
        </div>
      </section>

      <LandingLinks heading="Thrift in other cities" links={otherCityLinks} />

      <Footer />
    </div>
  )
}

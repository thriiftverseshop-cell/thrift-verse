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
import { NEPAL_CITIES } from '@/lib/seo/locations'
import { buildPageMetadata, fitTitle } from '@/lib/seo/metadata'
import {
  buildBreadcrumbSchema,
  buildCollectionPageSchema,
  buildFaqSchema,
  buildProductItemListSchema,
  type Crumb,
} from '@/lib/seo/schemas'
import { SITE_KEYWORDS } from '@/lib/seo/site'
import { isCategoryIndexable, isComboIndexable } from '@/lib/seo/thresholds'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

export const revalidate = 86400

export async function generateStaticParams() {
  return CATEGORY_SLUGS.map((category) => ({ category }))
}

interface CategoryPageProps {
  params: Promise<{ category: string }>
}

const titleFor = (label: string) =>
  fitTitle([
    `Thrift ${label} Nepal | Buy Secondhand ${label} Online`,
    `Thrift ${label} Nepal | Buy Secondhand Online`,
    `Thrift ${label} in Nepal`,
  ])

const pathFor = (slug: string) => `/thrift/${slug}`

function descriptionFor(term: string, count: number) {
  const inventory = count > 0 ? `${count} ${count === 1 ? 'item' : 'items'} ` : ''
  return `Buy preloved ${term} in Nepal from independent thrift sellers. ${inventory}listed across Kathmandu, Pokhara, Butwal and beyond, with eSewa checkout and NCM delivery nationwide.`
}

export async function generateMetadata({
  params,
}: CategoryPageProps): Promise<Metadata> {
  const { category: slug } = await params
  const category = getSeoCategoryBySlug(slug)
  if (!category) return {}

  const catalogue = await getSeoCatalogue()
  const count = productsInCategory(catalogue.products, category).length
  const label = category.label.toLowerCase()

  return buildPageMetadata({
    title: titleFor(category.label),
    description: descriptionFor(category.term, count),
    path: pathFor(category.slug),
    keywords: [
      ...SITE_KEYWORDS,
      `thrift ${label} nepal`,
      `secondhand ${label} nepal`,
      `preloved ${label} nepal`,
    ],
    // Thin category pages stay crawlable and internally linked but out of the
    // index until they carry enough stock to be worth landing on.
    indexable: isCategoryIndexable(count),
  })
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { category: slug } = await params
  const category = getSeoCategoryBySlug(slug)
  if (!category) notFound()

  const catalogue = await getSeoCatalogue()
  const products = productsInCategory(catalogue.products, category)
  const sellerCount = new Set(products.map((p) => p.store_id)).size

  // Only surface combo links that clear the indexable threshold - anything
  // thinner would be a link to a page we are telling Google to ignore.
  const cityLinks = NEPAL_CITIES.map((city) => ({
    city,
    count: productsInCategory(productsInCity(catalogue, city.slug), category)
      .length,
  }))
    .filter(({ count }) => isComboIndexable(count))
    .map(({ city, count }) => ({
      href: `/thrift-store/${city.slug}/${category.slug}`,
      label: `${category.label} in ${city.name}`,
      meta: String(count),
    }))

  const otherCategories = SEO_CATEGORIES.filter(
    (other) =>
      other.slug !== category.slug &&
      productsInCategory(catalogue.products, other).length > 0
  ).map((other) => ({
    href: pathFor(other.slug),
    label: other.label,
  }))

  const trail: Crumb[] = [
    { name: 'Thrift Nepal', path: '/' },
    { name: category.label, path: pathFor(category.slug) },
  ]

  return (
    <div className="bg-background min-h-screen">
      <ExploreNavbar />

      <JsonLd
        data={[
          buildCollectionPageSchema({
            name: `Thrift ${category.label} in Nepal`,
            description: descriptionFor(category.term, products.length),
            path: pathFor(category.slug),
          }),
          buildBreadcrumbSchema(trail),
          buildProductItemListSchema(
            products,
            `Thrift ${category.label} in Nepal`
          ),
          buildFaqSchema(category.faqs),
        ]}
      />

      <SeoIntro
        eyebrow="Category"
        heading={`Thrift ${category.label} in Nepal`}
        paragraphs={category.intro}
        stats={[
          { value: String(products.length), label: 'Items listed' },
          { value: String(sellerCount), label: 'Sellers' },
        ]}
        breadcrumbs={trail}
      />

      <LandingProductGrid
        heading={`Preloved ${category.label.toLowerCase()} available now`}
        products={products}
        emptyMessage={`No ${category.label.toLowerCase()} listed at the moment. New stock goes up daily. Browse the full marketplace in the meantime.`}
        moreHref="/"
        moreLabel="Browse the whole marketplace"
      />

      <LandingLinks
        heading={`${category.label} by city`}
        description={`Sellers listing ${category.term} in specific cities.`}
        links={cityLinks}
      />

      <LandingLinks heading="Other categories" links={otherCategories} />

      <FaqBlock
        heading={`Buying secondhand ${category.term} in Nepal`}
        faqs={category.faqs}
      />

      <StoreMinimalFooter className={PAGE_FOOTER_LAYOUT} />
    </div>
  )
}

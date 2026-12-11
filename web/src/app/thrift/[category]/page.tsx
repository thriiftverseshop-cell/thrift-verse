import ExploreNavbar from '@/_components/explore/ExploreNavbar'
import SubcategoryPills from '@/_components/explore/SubcategoryPills'
import FaqBlock from '@/_components/seo/FaqBlock'
import JsonLd from '@/_components/seo/JsonLd'
import { LandingProductGrid } from '@/_components/seo/LandingGrids'
import LandingLinks from '@/_components/seo/LandingLinks'
import SeoIntro from '@/_components/seo/SeoIntro'
import Footer from '@/_components/landing/Footer'
import { getSeoCatalogue } from '@/actions/catalogue'
import {
  getBrands,
  getCategories,
  getProductSubcategories,
  getSubcategories,
} from '@/actions/categories'
import {
  brandBySlug,
  chipBrands,
  countByBrand,
  inBrand,
  splitTopBrands,
} from '@/lib/brands'
import {
  CATEGORY_SLUGS,
  SEO_CATEGORIES,
  getSeoCategoryBySlug,
  productMatchesCategory,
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
import {
  activeSubcategoriesOf,
  chipSubcategories,
  countBySubcategory,
  inSubcategory,
  subcategoryBySlug,
} from '@/lib/subcategories'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

export const revalidate = 86400

export async function generateStaticParams() {
  return CATEGORY_SLUGS.map((category) => ({ category }))
}

interface CategoryPageProps {
  params: Promise<{ category: string }>
  /**
   * ?sub=<sub-category slug> narrows the grid (app migration 071), and
   * ?brand=<brand slug> narrows it further (075).
   */
  searchParams?: Promise<{ sub?: string | string[]; brand?: string | string[] }>
}

const titleFor = (label: string) =>
  fitTitle([
    `Thrift ${label} Nepal | Buy Secondhand ${label} Online`,
    `Thrift ${label} Nepal | Buy Secondhand Online`,
    `Thrift ${label} in Nepal`,
  ])

const pathFor = (slug: string) => `/thrift/${slug}`

/** Near Google's ~160-character snippet; reads as a sentence with or without a count. */
function descriptionFor(term: string, count: number) {
  const inventory = count > 0 ? `${count} ${count === 1 ? 'piece' : 'pieces'} listed` : 'Listed'
  return `Buy preloved ${term} in Nepal from independent thrift sellers. ${inventory} in Kathmandu, Pokhara, Butwal and beyond. eSewa or cash on delivery.`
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

export default async function CategoryPage({
  params,
  searchParams,
}: CategoryPageProps) {
  const { category: slug } = await params
  const category = getSeoCategoryBySlug(slug)
  if (!category) notFound()

  const [catalogue, dbCategories, allSubcategories, productSubcategories, brands, query] =
    await Promise.all([
      getSeoCatalogue(),
      getCategories(),
      getSubcategories(),
      getProductSubcategories(),
      getBrands(),
      searchParams,
    ])
  const products = productsInCategory(catalogue.products, category)
  const sellerCount = new Set(products.map((p) => p.store_id)).size

  // Sub-category chips: the live category row behind this page, its
  // sub-categories that have stock here, and ?sub= to narrow the grid. The
  // canonical URL stays the plain category page.
  const dbCategory = dbCategories.find((c) => productMatchesCategory(c.name, category))
  const subcategories = activeSubcategoriesOf(allSubcategories, dbCategory?.id)
  const picked = subcategoryBySlug(subcategories, query?.sub)
  const subCounts = countBySubcategory(products, productSubcategories)
  const inPickedSub = inSubcategory(products, productSubcategories, picked?.id)
  const chips = chipSubcategories(subcategories, subCounts, picked?.id)

  // Brand pills (app migration 075): approved brands with stock in what the
  // sub-category pill left, most stock first, top 12 then "More brands".
  // They keep ?sub=; a sub-category pill starts the brand over.
  const pickedBrand = brandBySlug(brands, query?.brand)
  const brandCounts = countByBrand(inPickedSub)
  const brandChips = splitTopBrands(
    chipBrands(brands, brandCounts, pickedBrand?.id),
    pickedBrand?.id
  )
  const shown = inBrand(inPickedSub, pickedBrand?.id)
  const brandHref = (brandSlug?: string) => {
    const params = new URLSearchParams()
    if (picked) params.set('sub', picked.slug)
    if (brandSlug) params.set('brand', brandSlug)
    const search = params.toString()
    return `${pathFor(category.slug)}${search ? `?${search}` : ''}`
  }
  const brandPill = (brand: { id: string; name: string; slug: string }) => ({
    key: brand.id,
    label: brand.name,
    count: brandCounts[brand.id] ?? 0,
    active: pickedBrand?.id === brand.id,
    href: brandHref(brand.slug),
  })
  const brandPills = [
    {
      key: 'all',
      label: 'All brands',
      count: inPickedSub.length,
      active: !pickedBrand,
      href: brandHref(),
    },
    ...brandChips.top.map(brandPill),
  ]
  const pills = [
    {
      key: 'all',
      label: 'All',
      count: products.length,
      active: !picked,
      href: pathFor(category.slug),
    },
    ...chips.map((sub) => ({
      key: sub.id,
      label: sub.name,
      count: subCounts[sub.id] ?? 0,
      active: picked?.id === sub.id,
      href: `${pathFor(category.slug)}?sub=${encodeURIComponent(sub.slug)}`,
    })),
  ]
  const gridLabel = [pickedBrand?.name, (picked?.name ?? category.label).toLowerCase()]
    .filter(Boolean)
    .join(' ')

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

      {chips.length > 0 && <SubcategoryPills pills={pills} className="pt-6 sm:pt-8" />}
      {brandChips.top.length > 0 && (
        <SubcategoryPills
          label="Brands"
          pills={brandPills}
          more={{ label: 'More brands', pills: brandChips.more.map(brandPill) }}
          className={chips.length > 0 ? 'pt-2' : 'pt-6 sm:pt-8'}
        />
      )}

      <LandingProductGrid
        heading={`Preloved ${gridLabel} available now`}
        products={shown}
        emptyMessage={`No ${gridLabel} listed at the moment. New stock goes up daily. Browse the full marketplace in the meantime.`}
        moreHref="/"
        moreLabel="Browse the whole marketplace"
        lookingForCategory={category.dbNames[0]}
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

      <Footer />
    </div>
  )
}

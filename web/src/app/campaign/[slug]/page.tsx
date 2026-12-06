import CampaignEventView from '@/_components/campaign/CampaignEventView'
import ExploreNavbar from '@/_components/explore/ExploreNavbar'
import Footer from '@/_components/landing/Footer'
import { getCampaignPage, getOfferProducts } from '@/actions/campaign-page'
import { getCategories, getSubcategories } from '@/actions/categories'
import { offerProductFilter, type CategoryNames } from '@/lib/campaign-page'
import { buildPageMetadata } from '@/lib/seo/metadata'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cache } from 'react'

// Offers and countdowns move; five minutes is fresh enough for both.
export const revalidate = 300

interface CampaignPageProps {
  params: Promise<{ slug: string }>
}

// generateMetadata and the page share one read per request. readAt is when
// it was read: the countdown is worked out from it, as of that read (the page
// is re-rendered every five minutes).
const loadPage = cache(async (slug: string) => ({
  page: await getCampaignPage(slug),
  readAt: Date.now(),
}))

export async function generateMetadata({ params }: CampaignPageProps): Promise<Metadata> {
  const { slug } = await params
  const { page } = await loadPage(slug)
  if (!page) return {}
  return buildPageMetadata({
    title: page.name,
    description:
      page.summary ??
      `${page.name} on Thriftverse — offers on preloved finds across Nepal.`,
    path: `/campaign/${page.slug}`,
    // Only a live campaign is worth indexing (and it's in the sitemap only
    // while live). Coming soon and ended pages stay reachable from posters.
    indexable: page.isLive,
  })
}

export default async function CampaignPage({ params }: CampaignPageProps) {
  const { slug } = await params
  const { page, readAt } = await loadPage(slug)
  if (!page) notFound()

  const filter = offerProductFilter(page.offers)
  const [categories, subcategories, products] = await Promise.all([
    getCategories(),
    getSubcategories(),
    filter ? getOfferProducts(filter) : Promise.resolve([]),
  ])
  const names: CategoryNames = {
    categories: Object.fromEntries(categories.map((c) => [c.id, c.name])),
    subcategories: Object.fromEntries(subcategories.map((s) => [s.id, s.name])),
  }

  return (
    <div className="bg-background min-h-screen">
      <ExploreNavbar />
      <CampaignEventView page={page} names={names} products={products} now={readAt} />
      <Footer />
    </div>
  )
}

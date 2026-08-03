import DiscoverResults from '@/_components/discover/DiscoverResults'
import { ExploreNavbar } from '@/_components/explore'
import { getAvailableProducts } from '@/actions/products'
import { Metadata } from 'next'
import { Suspense } from 'react'

// Same catalogue as /explore and noindex'd, so it never needs a tighter
// window than the page it mirrors. On-demand revalidation keeps it current.
export const revalidate = 3600

export const metadata: Metadata = {
  title: 'Your Personalized Picks | Thriftverse',
  description:
    'Tell us your style and budget and we’ll match you with preloved finds picked just for you.',
  robots: { index: false }, // results are query-driven, not a canonical page
}

export default async function DiscoverPage() {
  const productsResult = await getAvailableProducts()
  const products = productsResult.data

  return (
    <div className="bg-background min-h-screen">
      <ExploreNavbar />
      <Suspense>
        <DiscoverResults initialProducts={products} />
      </Suspense>
    </div>
  )
}

import { getBuyerRequestByToken } from '@/actions/buyer-requests'
import ExploreNavbar from '@/_components/explore/ExploreNavbar'
import Footer from '@/_components/landing/Footer'
import Link from 'next/link'
import ManageRequest from './ManageRequest'

// A private link: never indexed, never cached.
export const metadata = {
  title: 'Your request',
  robots: { index: false, follow: false },
}
export const dynamic = 'force-dynamic'

export default async function ManageRequestPage({
  params,
}: {
  params: Promise<{ token: string }>
}) {
  const { token } = await params
  const request = await getBuyerRequestByToken(token)

  return (
    <div className="bg-background text-primary flex min-h-screen flex-col">
      <ExploreNavbar seamless />

      <main className="mx-auto flex w-full max-w-[640px] flex-1 flex-col gap-5 px-4 pt-8 pb-[72px] sm:px-6">
        {request ? (
          <ManageRequest token={token} request={request} />
        ) : (
          <div className="bg-fill rounded-3xl px-6 py-12 text-center">
            <b className="text-lg">We couldn&apos;t find that request</b>
            <p className="text-muted mt-2 text-sm">
              The link may be wrong or the request was removed.{' '}
              <Link prefetch={false} href="/requests" className="underline">
                Post a new one
              </Link>
              .
            </p>
          </div>
        )}
      </main>

      <Footer />
    </div>
  )
}

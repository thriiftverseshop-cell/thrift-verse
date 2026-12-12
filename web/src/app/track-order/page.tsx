import ExploreNavbar from '@/_components/explore/ExploreNavbar'
import Footer from '@/_components/landing/Footer'
import LookingForCard from '@/_components/looking-for/LookingForCard'
import Link from 'next/link'
import TrackOrderForm from './TrackOrderForm'
import { buildPageMetadata } from '@/lib/seo/metadata'

export const metadata = buildPageMetadata({
  title: 'Track Your Order',
  description:
    'Track a Thriftverse order with the code from your confirmation email. No account needed: see where your preloved find is, from packing to NCM delivery.',
  path: '/track-order',
})

export default function TrackOrderPage() {
  return (
    <div className="bg-background text-primary flex min-h-screen flex-col">
      <ExploreNavbar seamless />

      <main className="mx-auto flex w-full max-w-[760px] flex-1 flex-col gap-5 px-4 pt-8 pb-[72px] sm:px-6">
        <div className="text-center">
          <h1 className="mb-1.5 text-4xl font-extrabold tracking-[-0.03em]">Track your order</h1>
          <p className="text-muted text-[15px]">
            No account needed. Use the order code from your email.
          </p>
        </div>

        <TrackOrderForm />

        <p className="text-muted text-center text-[13px]">
          Lost your code? Call 9700046319 or{' '}
          <Link href="/contact" className="underline">
            contact support
          </Link>{' '}
          with your phone number.
        </p>

        <p className="text-center">
          <LookingForCard variant="link" cta="Looking for something else? Tell sellers what you want" />
        </p>
      </main>

      <Footer />
    </div>
  )
}

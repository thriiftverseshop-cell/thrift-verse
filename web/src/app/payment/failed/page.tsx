import TrackOnView from '@/_components/analytics/TrackOnView'
import FlowHeader from '@/_components/checkout/FlowHeader'
import RetryCheckoutLink from '@/_components/checkout/RetryCheckoutLink'
import { handlePaymentFailure } from '@/actions/payment'
import { ClarityEvents } from '@/lib/analytics/clarity'
import { X } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Payment Failed',
  robots: { index: false, follow: false },
}

interface PaymentFailedPageProps {
  searchParams: Promise<{
    transaction_uuid?: string
    reason?: string
  }>
}

export default async function PaymentFailedPage({
  searchParams,
}: PaymentFailedPageProps) {
  const params = await searchParams
  const reason = params.reason || 'unknown_error'
  const transactionUuid = params.transaction_uuid

  // Handle the failure using server action
  await handlePaymentFailure(transactionUuid)

  const reasonMessages: Record<string, string> = {
    user_cancelled: 'You cancelled the payment process.',
    invalid_signature: 'Payment verification failed for security reasons.',
    missing_data: 'Payment data is incomplete or missing.',
    missing_signature: 'Payment signature is missing from the response.',
    invalid_data: 'Payment data could not be decoded.',
    processing_error: 'An error occurred while processing your payment.',
    verification_failed: 'Payment could not be verified.',
    unknown_error: 'An unexpected error occurred.',
  }

  const message = reasonMessages[reason] || reasonMessages.unknown_error

  // The gateway's own failure redirect carries no reason, and it is almost
  // always a shopper backing out of the payment page, so it counts as
  // cancelled. Every reason given is our own verification failing.
  const cancelled = !params.reason || reason === 'user_cancelled'

  return (
    <div className="bg-background text-primary flex min-h-screen flex-col">
      <TrackOnView
        event={cancelled ? ClarityEvents.PAYMENT_CANCELLED : ClarityEvents.PAYMENT_FAILED}
        onceKey={transactionUuid ? `payment_failed:${transactionUuid}` : undefined}
      />
      <FlowHeader action={{ href: '/cart', label: 'Back to cart' }} />
      <main className="flex flex-1 items-center justify-center px-6 py-12">
        <div className="flex w-full max-w-md flex-col items-center gap-3 text-center">
          <span
            aria-hidden
            className="bg-tint-rose flex h-[72px] w-[72px] items-center justify-center rounded-full"
          >
            <X className="text-deal-was h-8 w-8" strokeWidth={2.4} />
          </span>
          <h1 className="text-[32px] font-extrabold tracking-[-0.03em]">Payment failed</h1>
          <p className="text-muted text-base leading-[1.6]">{message}</p>

          <p className="text-muted text-sm">Your cart and details are still here.</p>

          <div className="mt-3 flex w-full flex-col gap-2.5">
            <RetryCheckoutLink className="bg-primary text-surface flex h-[52px] items-center justify-center rounded-full font-bold" />
            <Link
              href="/shop"
              className="bg-fill flex h-[52px] items-center justify-center rounded-full font-bold"
            >
              Back to shopping
            </Link>
            <Link href="/contact" className="text-muted pt-1 text-sm font-semibold underline">
              Contact support
            </Link>
          </div>
        </div>
      </main>
    </div>
  )
}

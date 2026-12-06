import { verifyEsewaPayment, verifyFonepayPayment, createOrderFromPayment } from '@/actions/payment'
import TrackOnView from '@/_components/analytics/TrackOnView'
import DownloadReceipt from '@/_components/DownloadReceipt'
import { getOrderByTransactionUuid } from '@/actions'
import { ClarityEvents } from '@/lib/analytics/clarity'
import { orderAccessKey } from '@/lib/order-access'
import { Check } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'

export const metadata: Metadata = {
  title: 'Order Confirmed',
  robots: { index: false, follow: false },
}
import { Suspense } from 'react'
import PaymentSuccessToast from './PaymentSuccessToast'
import { formatCheckoutPrice } from '@/utils/formatPrice'

interface PaymentSuccessPageProps {
  searchParams: Promise<{
    data?: string
    // FonePay parameters
    PRN?: string
    UID?: string
    BC?: string
    INI?: string
    P_AMT?: string
    R_AMT?: string
    DV?: string
  }>
}

export default async function PaymentSuccessPage({
  searchParams,
}: PaymentSuccessPageProps) {
  const params = await searchParams
  const data = params.data
  const fonepayPRN = params.PRN // Payment Reference Number
  const fonepaySignature = params.DV // Digital Signature

  // Check if this is a FonePay payment
  const isFonepayPayment = fonepayPRN && fonepaySignature

  let result

  if (isFonepayPayment) {
    // FonePay payment verification
    const amount = params.P_AMT || params.R_AMT || '0'
    const uid = params.UID || ''

    if (!fonepayPRN || !amount || !fonepaySignature) {
      redirect('/payment/failed?reason=missing_data')
    }

    result = await verifyFonepayPayment(fonepayPRN, amount, fonepaySignature, uid)

    if (!result.success || !result.data) {
      redirect('/payment/failed?reason=verification_failed')
    }
  } else {
    // eSewa payment verification
    if (!data) {
      redirect('/payment/failed?reason=missing_data')
    }

    // Decode the data to extract signature
    let signature: string
    try {
      const decodedData = Buffer.from(data, 'base64').toString('utf-8')
      const paymentData = JSON.parse(decodedData)
      signature = paymentData.signature

      if (!signature) {
        redirect('/payment/failed?reason=missing_signature')
      }
    } catch (error) {
      console.error('Error decoding payment data:', error)
      redirect('/payment/failed?reason=invalid_data')
    }

    // Verify the payment using server action
    result = await verifyEsewaPayment(data, signature)

    // If verification failed, redirect to failed page
    if (!result.success || !result.data) {
      redirect('/payment/failed?reason=verification_failed')
    }
  }

  const { transactionCode, amount, transactionUuid, metadata } = result.data
  const quantity = metadata?.quantity || 1

  // Create order and send emails only if payment is verified and not already processed
  let orderCreationError = false
  if (metadata && !metadata.is_processed) {
    const orderResult = await createOrderFromPayment(transactionUuid, transactionCode)

    if (!orderResult.success) {
      console.error('Failed to create order after payment verification:', orderResult.error)
      orderCreationError = true
      // Note: We don't redirect here because payment was successful
      // The order creation failure should be logged for manual processing
    }
  }

  // The order page is the confirmation. Reloading this URL lands there too, since
  // the order is looked up rather than created again. If the order is missing,
  // the payment still went through, so say that here rather than show an error.
  const order = orderCreationError
    ? null
    : await getOrderByTransactionUuid(transactionUuid)
  if (order) {
    redirect(`/order/${order.id}?view=buyer&placed=1&k=${orderAccessKey(order.id)}`)
  }

  return (
    <div className="bg-background text-primary flex min-h-screen items-center justify-center px-6 py-12">
      <Suspense fallback={null}>
        <PaymentSuccessToast orderError={orderCreationError} />
      </Suspense>
      {/* Only reached when the order couldn't be found: the usual path redirects
          to the order page, which records the payment there. */}
      <TrackOnView
        event={ClarityEvents.PAYMENT_SUCCESS}
        tags={{ payment_method: isFonepayPayment ? 'fonepay' : 'esewa' }}
        onceKey={`payment_success:${transactionUuid}`}
      />
      <div className="flex w-full max-w-md flex-col items-center gap-3 text-center">
        <span
          aria-hidden
          className="bg-tint-sage flex h-[72px] w-[72px] items-center justify-center rounded-full"
        >
          <Check className="text-deal h-8 w-8" strokeWidth={2.4} />
        </span>
        <h1 className="text-[32px] font-extrabold tracking-[-0.03em]">Payment received</h1>
        <p className="text-muted text-base leading-[1.6]">
          Your payment went through. We’ll email your order code as soon as your order is ready.
        </p>

        {transactionCode && (
          <div className="bg-panel mt-2 w-full rounded-[28px] p-6">
            <p className="text-muted text-[13px]">Transaction code</p>
            <p className="font-semibold break-all">{transactionCode}</p>
            {quantity > 1 && (
              <p className="text-muted mt-2 text-sm">{quantity} items</p>
            )}
            {amount && (
              <p className="mt-2 text-2xl font-extrabold">
                {formatCheckoutPrice(parseFloat(amount), 'NPR')}
              </p>
            )}
          </div>
        )}

        <div className="mt-2 flex w-full flex-col gap-2.5">
          <DownloadReceipt
            transactionCode={transactionCode}
            amount={amount}
            transactionUuid={transactionUuid}
            currency="NPR"
            quantity={quantity}
            paymentMethod={isFonepayPayment ? 'FonePay' : 'eSewa'}
          />
          <Link
            href="/shop"
            className="bg-fill flex h-[52px] items-center justify-center rounded-full font-bold"
          >
            Keep shopping
          </Link>
        </div>
      </div>
    </div>
  )
}

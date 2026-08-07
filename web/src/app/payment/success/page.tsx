import { verifyEsewaPayment, verifyFonepayPayment, createOrderFromPayment } from '@/actions/payment'
import DownloadReceipt from '@/_components/DownloadReceipt'
import { CheckCircle } from 'lucide-react'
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

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <Suspense fallback={null}>
        <PaymentSuccessToast orderError={orderCreationError} />
      </Suspense>
      <div className="w-full max-w-md text-center">
        <div className="mb-6 inline-flex h-24 w-24 items-center justify-center rounded-full bg-linear-to-br from-green-400/20 to-green-600/20">
          <CheckCircle className="h-12 w-12 text-green-600" strokeWidth={2} />
        </div>

        <h1 className="font-heading mb-3 text-3xl font-bold text-primary sm:text-4xl">
          Payment Successful!
        </h1>

        <p className="mb-6 text-base text-primary/70 sm:text-lg">
          Your payment has been processed successfully. Thank you for your purchase!
        </p>

        {transactionCode && (
          <div className="mb-6 rounded-2xl bg-linear-to-br from-secondary/5 to-accent-2/5 p-6">
            <div className="mb-3">
              <p className="text-sm text-primary/60">Transaction Code</p>
              <p className="font-mono text-lg font-semibold text-primary">
                {transactionCode}
              </p>
            </div>
            {quantity > 1 && (
              <div className="mb-3">
                <p className="text-sm text-primary/60">Quantity Purchased</p>
                <p className="text-lg font-semibold text-primary">
                  {quantity} {quantity === 1 ? 'item' : 'items'}
                </p>
              </div>
            )}
            {amount && (
              <div>
                <p className="text-sm text-primary/60">Amount Paid</p>
                <p className="font-heading text-2xl font-bold text-[#e8b647]">
                  {formatCheckoutPrice(parseFloat(amount), 'NPR')}
                </p>
              </div>
            )}
          </div>
        )}

        <div className="space-y-3">
          <DownloadReceipt
            transactionCode={transactionCode}
            amount={amount}
            transactionUuid={transactionUuid}
            currency="NPR"
            quantity={quantity}
            paymentMethod={isFonepayPayment ? 'FonePay' : 'eSewa'}
          />
          <Link
            href="/"
            className="block w-full rounded-2xl border-2 border-primary/20 bg-white px-6 py-3 font-semibold text-primary shadow-md transition-all hover:border-primary/40 hover:bg-primary/5"
          >
            Back to Store
          </Link>
        </div>
      </div>
    </div>
  )
}

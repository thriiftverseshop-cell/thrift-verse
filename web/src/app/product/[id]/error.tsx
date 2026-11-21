'use client'

import * as Sentry from '@sentry/nextjs'
import { PackageX } from 'lucide-react'
import Link from 'next/link'
import { useEffect } from 'react'

export default function ProductError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    Sentry.captureException(error)
  }, [error])

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4">
      <div className="flex max-w-md flex-col items-center text-center">
        <div className="bg-tint-peach mb-6 flex h-20 w-20 items-center justify-center rounded-[22px]">
          <PackageX className="text-primary h-10 w-10" strokeWidth={1.5} />
        </div>

        <h1 className="text-primary mb-2 text-[28px] leading-[1.1] font-extrabold tracking-[-0.035em]">
          Something went wrong
        </h1>
        <p className="text-muted mb-7 text-base leading-[1.6]">
          We couldn&apos;t load this piece. Try again, or keep browsing the shop.
        </p>

        <div className="flex flex-wrap justify-center gap-2.5">
          <button
            onClick={reset}
            className="bg-primary text-surface inline-flex h-[50px] cursor-pointer items-center rounded-full px-6 font-bold"
          >
            Try again
          </button>
          <Link
            href="/shop"
            className="bg-fill text-primary inline-flex h-[50px] items-center rounded-full px-6 font-bold"
          >
            Back to shop
          </Link>
        </div>
      </div>
    </div>
  )
}

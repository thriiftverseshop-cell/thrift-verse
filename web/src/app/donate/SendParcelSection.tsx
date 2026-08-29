'use client'

import {
  DonationForm,
  DonationSuccess,
  type DonationSuccessData,
} from '@/_components/donate'
import type { NCMBranch } from '@/lib/ncm/client'
import { useEffect, useRef, useState } from 'react'

/**
 * Owns the one piece of state the donation section needs: booked or not.
 * Kept here so the page itself stays a server component and the branch list
 * is fetched with the server-only NCM token.
 */
export default function SendParcelSection({ branches }: { branches: NCMBranch[] }) {
  const [success, setSuccess] = useState<DonationSuccessData | null>(null)
  const anchorRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (success) {
      anchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [success])

  return (
    <section id="send-a-parcel" className="scroll-mt-24 bg-surface py-16 sm:py-20">
      <div ref={anchorRef} className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        {success ? (
          <DonationSuccess data={success} />
        ) : (
          <>
            <h2 className="font-heading text-3xl font-bold text-primary sm:text-4xl">
              Send a parcel
            </h2>
            <p className="mt-3 text-primary/60">
              Three short steps. At the end you get an NCM pickup code, the only
              thing you need to hand over the parcel.
            </p>

            <div className="mt-10">
              <DonationForm branches={branches} onSuccess={setSuccess} />
            </div>
          </>
        )}
      </div>
    </section>
  )
}

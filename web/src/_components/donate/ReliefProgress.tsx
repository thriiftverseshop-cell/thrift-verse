import { PackageCheck, Weight } from 'lucide-react'

interface ReliefProgressProps {
  parcelCount: number
  totalWeightKg: number
}

/**
 * Names-free momentum strip.
 *
 * Deliberately aggregate only. Donor names, phones and districts stay in the
 * database: people gave those details to get a parcel delivered, not to be
 * listed on a public page. Counts come from get_relief_donation_stats(), a
 * SECURITY DEFINER function that can only ever return totals.
 *
 * Hidden entirely at zero. A drive that opens with "0 parcels" argues against
 * itself, and the hero already carries the ask.
 */
export default function ReliefProgress({
  parcelCount,
  totalWeightKg,
}: ReliefProgressProps) {
  if (parcelCount < 1) return null

  const roundedWeight = Math.round(totalWeightKg)

  return (
    <section className="border-y border-border bg-surface">
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="flex flex-col items-center gap-6 text-center sm:flex-row sm:justify-center sm:gap-12 sm:text-left">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-secondary/15">
              <PackageCheck className="h-5 w-5 text-secondary" />
            </span>
            <span>
              <span className="font-heading block text-2xl font-bold text-primary sm:text-3xl">
                {parcelCount.toLocaleString('en-NP')}
              </span>
              <span className="block text-sm text-primary/55">
                {parcelCount === 1 ? 'parcel pledged' : 'parcels pledged'}
              </span>
            </span>
          </div>

          {roundedWeight > 0 && (
            <>
              <div
                aria-hidden="true"
                className="hidden h-10 w-px bg-border sm:block"
              />

              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-1/15">
                  <Weight className="h-5 w-5 text-accent-1" />
                </span>
                <span>
                  <span className="font-heading block text-2xl font-bold text-primary sm:text-3xl">
                    {roundedWeight.toLocaleString('en-NP')} kg
                  </span>
                  <span className="block text-sm text-primary/55">
                    of goods on the way
                  </span>
                </span>
              </div>
            </>
          )}
        </div>

        <p className="mt-6 text-center text-sm text-primary/50">
          Sent by people across Nepal who packed a box and walked it to their
          nearest NCM counter.
        </p>
      </div>
    </section>
  )
}

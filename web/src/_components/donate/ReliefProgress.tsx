import { ArrowRight, PackageCheck, Weight } from 'lucide-react';
import Link from 'next/link';

interface ReliefProgressProps {
  parcelCount: number;
  totalWeightKg: number;
}

/**
 * Names-free momentum strip.
 *
 * Deliberately aggregate only. Donor names, phones and districts stay in the
 * database: people gave those details to get a parcel delivered, not to be
 * listed on a public page. Counts come from get_relief_donation_stats(), a
 * SECURITY DEFINER function that can only ever return totals.
 *
 * The figures are hidden at zero: a drive that opens with "0 parcels" argues
 * against itself. The band itself still renders, because the link to the donor
 * list has to be reachable from the first day of the drive, not only once
 * someone has already given.
 */
export default function ReliefProgress({
  parcelCount,
  totalWeightKg,
}: ReliefProgressProps) {
  const hasParcels = parcelCount > 0;
  const roundedWeight = Math.round(totalWeightKg);

  return (
    <section className="border-border bg-surface border-y">
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        {hasParcels && (
          <div className="flex flex-col items-center gap-6 text-center sm:flex-row sm:justify-center sm:gap-12 sm:text-left">
            <div className="flex items-center gap-3">
              <span className="bg-secondary/15 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
                <PackageCheck className="text-secondary h-5 w-5" />
              </span>
              <span>
                <span className="font-heading text-primary block text-2xl font-bold sm:text-3xl">
                  {parcelCount.toLocaleString('en-NP')}
                </span>
                <span className="text-primary/55 block text-sm">
                  {parcelCount === 1 ? 'parcel pledged' : 'parcels pledged'}
                </span>
              </span>
            </div>

            {roundedWeight > 0 && (
              <>
                <div
                  aria-hidden="true"
                  className="bg-border hidden h-10 w-px sm:block"
                />

                <div className="flex items-center gap-3">
                  <span className="bg-accent-1/15 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
                    <Weight className="text-accent-1 h-5 w-5" />
                  </span>
                  <span>
                    <span className="font-heading text-primary block text-2xl font-bold sm:text-3xl">
                      {roundedWeight.toLocaleString('en-NP')} kg
                    </span>
                    <span className="text-primary/55 block text-sm">
                      of goods on the way
                    </span>
                  </span>
                </div>
              </>
            )}
          </div>
        )}

        <p
          className={`text-primary/50 text-center text-sm ${hasParcels ? 'mt-6' : ''}`}
        >
          {hasParcels
            ? 'Sent by people across Nepal who packed a box and walked it to their nearest NCM counter.'
            : 'Every parcel booked for this drive is listed publicly as it comes in.'}
        </p>

        <div className="mt-5 text-center">
          <Link
            href="/donate/donors"
            className="border-primary text-primary hover:bg-primary hover:text-surface inline-flex items-center justify-center gap-2 rounded-xl border px-6 py-2.5 text-sm font-semibold transition-colors"
          >
            View active donors
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}

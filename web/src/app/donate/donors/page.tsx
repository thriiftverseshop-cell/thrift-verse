import Footer from '@/_components/landing/Footer'
import { ReliefNavbar } from '@/_components/donate'
import { getReliefDonorList } from '@/actions/relief-donation'
import { RELIEF_DESTINATION_LABEL } from '@/lib/constants/relief-campaign'
import { ArrowLeft, PackageCheck } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Donors: Rasuwa Flood Relief Drive',
  description:
    'People who have booked a parcel for the Rasuwa flood relief drive, with the NCM order ID for each shipment.',
  // Deliberately not indexed. This page lists real people by name alongside a
  // live courier shipment id; it exists for transparency to visitors of the
  // drive, not to be crawled, cached and surfaced in search results.
  robots: { index: false, follow: false },
}

// Fresh enough that a donor sees themselves shortly after booking.
export const revalidate = 60

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export default async function DonorsPage() {
  const donors = await getReliefDonorList()

  return (
    <div className="min-h-screen bg-background">
      <ReliefNavbar />

      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <Link
          href="/donate"
          className="mb-8 inline-flex items-center gap-2 text-sm text-primary/50 transition-colors hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to the drive
        </Link>

        <h1 className="font-heading text-3xl font-bold text-primary sm:text-4xl">
          Everyone who has sent a parcel
        </h1>
        <p className="mt-3 text-primary/60">
          Every parcel below is booked with Nepal Can Move and addressed to{' '}
          <span className="font-semibold text-primary">{RELIEF_DESTINATION_LABEL}</span>, where
          our team sorts it for the convoy up to Rasuwa.
        </p>

        {donors.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-border bg-surface p-10 text-center">
            <PackageCheck className="mx-auto mb-3 h-8 w-8 text-primary/25" />
            <h2 className="font-heading text-lg font-bold text-primary">
              No parcels booked yet
            </h2>
            <p className="mx-auto mt-2 max-w-sm text-sm text-primary/55">
              The drive is open and waiting for its first box. Yours could be it.
            </p>
            <Link
              href="/donate#send-a-parcel"
              className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-surface transition-colors hover:bg-primary/90"
            >
              Send a parcel
            </Link>
          </div>
        ) : (
          <>
            <p className="mt-8 text-sm text-primary/45">
              {donors.length} {donors.length === 1 ? 'parcel' : 'parcels'} booked
            </p>

            {/* Wide content scrolls inside its own container so the page body
                never scrolls sideways on a narrow phone. */}
            <div className="mt-3 overflow-x-auto rounded-2xl border border-border bg-surface">
              <table className="w-full min-w-[32rem] border-collapse text-left">
                <caption className="sr-only">
                  Donors to the Rasuwa flood relief drive, with the NCM order ID
                  and date for each parcel.
                </caption>
                <thead>
                  <tr className="border-b border-border">
                    <th
                      scope="col"
                      className="px-5 py-3.5 text-xs font-semibold tracking-wider text-primary/50 uppercase"
                    >
                      Donor
                    </th>
                    <th
                      scope="col"
                      className="px-5 py-3.5 text-xs font-semibold tracking-wider text-primary/50 uppercase"
                    >
                      NCM Order ID
                    </th>
                    <th
                      scope="col"
                      className="px-5 py-3.5 text-xs font-semibold tracking-wider text-primary/50 uppercase"
                    >
                      Booked
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {donors.map((donor) => (
                    <tr
                      key={donor.ncm_order_id}
                      className="border-b border-border/60 last:border-b-0 hover:bg-background/60"
                    >
                      <th
                        scope="row"
                        className="px-5 py-4 text-sm font-medium text-primary"
                      >
                        {donor.donor_name}
                      </th>
                      {/* No tabular-nums here: Folito ships no `tnum` OpenType feature, so
                          asking for it makes the browser fall back for the digits and
                          mangles the glyphs (a "4" renders as a broken symbol). */}
                      <td className="px-5 py-4 font-heading text-sm font-bold text-primary/80">
                        #{donor.ncm_order_id}
                      </td>
                      <td className="px-5 py-4 text-sm text-primary/55">
                        {formatDate(donor.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-10 text-center">
              <Link
                href="/donate#send-a-parcel"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-7 py-3.5 text-base font-semibold text-surface transition-colors hover:bg-primary/90"
              >
                <PackageCheck className="h-4 w-4" />
                Add your name to this list
              </Link>
            </div>
          </>
        )}
      </main>

      <Footer />
    </div>
  )
}

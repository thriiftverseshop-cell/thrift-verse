import ExploreNavbar from '@/_components/explore/ExploreNavbar'
import FadeImage from '@/_components/common/FadeImage'
import Footer from '@/_components/landing/Footer'
import { PRODUCT_CATEGORIES } from '@/lib/constants/categories'
import { formatNpr, URGENCIES } from '@/lib/buyer-requests'
import { getPublicBuyerRequests, type PublicBuyerRequest } from '@/lib/buyer-requests-board'
import { Search } from 'lucide-react'
import { Suspense } from 'react'
import MakeOfferButton from './MakeOfferButton'
import RequestButton from './RequestButton'
import RequestsInfo from './RequestsInfo'

// What shoppers wrote is user content: keep it out of search results.
export const metadata = {
  title: 'Looking for?',
  description: "See what shoppers are looking for on Thriftverse, or post something you want.",
  robots: { index: false, follow: true },
}

// New posts, closes and renewals revalidate this page on demand (see
// actions/buyer-requests.ts). The window only has to cover what bypasses those:
// admin approval from the admin app, and requests that expire on their own.
// A minute made this the most-read cache entry on the project.
export const revalidate = 600

function budgetText(r: PublicBuyerRequest) {
  if (!r.budgetMax) return r.openToOffers ? 'Open to offers' : ''
  const range = r.budgetMin ? `${formatNpr(r.budgetMin)} – ${formatNpr(r.budgetMax)}` : `Up to ${formatNpr(r.budgetMax)}`
  return r.openToOffers ? `${range} · open to offers` : range
}

function postedText(days: number) {
  if (days <= 0) return 'Today'
  if (days === 1) return 'Yesterday'
  return `${days} days ago`
}

// Soft tints, picked from the name so a buyer keeps the same colour on every visit.
const AVATAR_COLORS = ['#F6D9C8', '#D8E6D3', '#D6E0F0', '#EFDDF0', '#F5EBC4', '#CFE8E4']
function avatarColor(name: string): string {
  let hash = 0
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
  return AVATAR_COLORS[hash % AVATAR_COLORS.length]
}

export default async function RequestsPage() {
  const requests = await getPublicBuyerRequests()

  return (
    <div className="bg-background text-primary flex min-h-screen flex-col">
      <ExploreNavbar seamless />

      <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 pt-8 pb-[72px] sm:px-6">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-4xl font-extrabold tracking-[-0.03em]">Looking for?</h1>
            <p className="text-muted mt-1.5 max-w-xl text-[15px]">
              Shoppers post what they&apos;re after, and sellers offer what they have. Got the item? Make an
              offer. Can&apos;t find something yourself? Post it here.
            </p>
          </div>
          <Suspense
            fallback={
              <span className="bg-primary text-surface flex h-12 shrink-0 items-center rounded-full px-6 text-[15px] font-bold">
                Post what you&apos;re looking for
              </span>
            }
          >
            <RequestButton
              categories={PRODUCT_CATEGORIES}
              className="bg-primary text-surface flex h-12 shrink-0 cursor-pointer items-center rounded-full px-6 text-[15px] font-bold"
            />
          </Suspense>
        </div>

        {requests.length === 0 ? (
          <div className="bg-fill mt-8 flex flex-col items-center gap-3 rounded-3xl px-6 py-14 text-center">
            <span className="bg-surface text-primary flex h-14 w-14 items-center justify-center rounded-full">
              <Search className="h-6 w-6" strokeWidth={1.8} aria-hidden />
            </span>
            <b className="text-lg">No requests on the board right now</b>
            <p className="text-muted max-w-sm text-sm">
              New requests show up here as soon as they&apos;re posted. Can&apos;t find something yourself? Ask for it.
            </p>
          </div>
        ) : (
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {requests.map((r) => {
              const urgency = URGENCIES.find((u) => u.value === r.urgency)
              return (
                <li
                  key={r.id}
                  className="border-border bg-surface flex flex-col gap-3 rounded-3xl border p-4 sm:p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span
                      className={`inline-flex h-7 items-center rounded-full px-3 text-[11px] font-extrabold tracking-[0.06em] uppercase ${
                        r.urgency === 'asap' ? 'bg-deal/10 text-deal' : 'bg-fill text-primary'
                      }`}
                    >
                      {urgency?.hint ?? 'Open'}
                    </span>
                    <span className="text-muted text-xs">{r.daysLeft === 1 ? 'Ends soon' : `${r.daysLeft} days left`}</span>
                  </div>

                  <div className="-mb-1 flex items-center gap-2">
                    <span
                      aria-hidden
                      className="text-primary flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                      style={{ backgroundColor: avatarColor(r.buyerName) }}
                    >
                      {r.buyerName.charAt(0).toUpperCase()}
                    </span>
                    <p className="text-muted text-xs font-semibold">{r.buyerName} is looking for</p>
                  </div>

                  <div className="flex gap-3">
                    <div className="min-w-0 flex-1">
                      <h2 className="line-clamp-2 text-lg leading-snug font-bold tracking-[-0.02em]">{r.title}</h2>
                      <p className="text-muted mt-1 line-clamp-3 text-sm">{r.description}</p>
                    </div>
                    {r.imageUrl && (
                      <span className="bg-fill relative block h-20 w-20 shrink-0 overflow-hidden rounded-2xl">
                        <FadeImage src={r.imageUrl} alt="" className="object-cover" sizes="80px" />
                      </span>
                    )}
                  </div>

                  <div className="mt-auto space-y-1 pt-1">
                    {budgetText(r) && <p className="text-deal text-sm font-bold">{budgetText(r)}</p>}
                    <p className="text-muted text-xs">
                      {[r.category, r.city, `posted ${postedText(r.postedDaysAgo).toLowerCase()}`]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>

                  {r.offersCount !== null && (
                    <p
                      className={`-mb-1 flex items-center gap-1.5 text-xs font-semibold ${
                        r.offersCount === 0 ? 'text-deal' : 'text-muted'
                      }`}
                    >
                      <span
                        aria-hidden
                        className={`size-1.5 rounded-full ${r.offersCount === 0 ? 'bg-deal' : 'bg-muted/60'}`}
                      />
                      {r.offersCount === 0
                        ? 'No offers yet. Be the first'
                        : `${r.offersCount} ${r.offersCount === 1 ? 'offer' : 'offers'} so far`}
                    </p>
                  )}

                  <MakeOfferButton
                    requestId={r.id}
                    requestTitle={r.title}
                    className="bg-primary text-surface mt-1 h-11 w-full cursor-pointer rounded-full text-sm font-bold"
                  />
                </li>
              )
            })}
          </ul>
        )}

        <RequestsInfo />
      </main>

      <Footer />
    </div>
  )
}

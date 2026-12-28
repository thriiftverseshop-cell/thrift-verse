import CopyButton from '@/_components/CopyButton'
import FadeImage from '@/_components/common/FadeImage'
import ExploreNavbar from '@/_components/explore/ExploreNavbar'
import Footer from '@/_components/landing/Footer'
import { URGENCIES } from '@/lib/buyer-requests'
import { getPublicBuyerRequest } from '@/lib/buyer-requests-board'
import { SITE_URL } from '@/lib/seo/site'
import { ArrowLeft } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { avatarColor, budgetText, daysLeftText, offersText, postedText } from '../format'
import MakeOfferButton from '../MakeOfferButton'
import RequestsInfo from '../RequestsInfo'

// Same window as the board; closes and new posts revalidate it on demand.
export const revalidate = 600

// Nothing is built ahead: each request's page is cached on its first visit.
export function generateStaticParams() {
  return []
}

interface PageProps {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const request = await getPublicBuyerRequest((await params).id)
  // What shoppers wrote is user content: keep it out of search results.
  const robots = { index: false, follow: true }
  if (!request) return { title: 'Request not available', robots }
  return {
    title: `Looking for: ${request.title}`,
    description: request.description,
    robots,
  }
}

export default async function RequestPage({ params }: PageProps) {
  const request = await getPublicBuyerRequest((await params).id)
  if (!request) notFound()

  const urgency = URGENCIES.find((u) => u.value === request.urgency)
  const [cover, ...morePhotos] = request.imageUrls
  const facts = [
    { label: 'Budget', value: budgetText(request) },
    { label: 'Category', value: request.category },
    ...request.attributes,
    { label: "Buyer's city", value: request.city },
    { label: 'Posted', value: postedText(request.postedDaysAgo) },
    { label: 'Open for', value: daysLeftText(request.daysLeft) },
  ].filter((fact) => fact.value)

  return (
    <div className="bg-background text-primary flex min-h-screen flex-col">
      <ExploreNavbar seamless />

      <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 pt-6 pb-[72px] sm:px-6">
        <Link
          href="/requests"
          className="text-muted hover:text-primary inline-flex items-center gap-1.5 text-sm font-semibold"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={2.2} aria-hidden />
          All requests
        </Link>

        <div className={`mt-5 grid items-start gap-8 ${cover ? 'md:grid-cols-2' : 'max-w-2xl'}`}>
          {cover && (
            <div className="grid grid-cols-2 gap-3">
              <Photo url={cover} label="Reference photo from the buyer" className="col-span-2 aspect-square" />
              {morePhotos.map((url, i) => (
                <Photo key={url} url={url} label={`Reference photo ${i + 2} from the buyer`} className="aspect-square" />
              ))}
            </div>
          )}

          <article>
            <span
              className={`inline-flex h-7 items-center rounded-full px-3 text-[11px] font-extrabold tracking-[0.06em] uppercase ${
                request.urgency === 'asap' ? 'bg-deal/10 text-deal' : 'bg-fill text-primary'
              }`}
            >
              {urgency?.hint ?? 'Open'}
            </span>

            <div className="mt-4 flex items-center gap-2">
              <span
                aria-hidden
                className="text-primary flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold"
                style={{ backgroundColor: avatarColor(request.buyerName) }}
              >
                {request.buyerName.charAt(0).toUpperCase()}
              </span>
              <p className="text-muted text-sm font-semibold">{request.buyerName} is looking for</p>
            </div>

            <h1 className="mt-2 text-3xl leading-tight font-extrabold tracking-[-0.03em] break-words">
              {request.title}
            </h1>
            <p className="text-primary/80 mt-3 text-[15px] leading-relaxed break-words whitespace-pre-line">
              {request.description}
            </p>

            <dl className="border-border mt-6 border-t">
              {facts.map((fact) => (
                <div key={fact.label} className="border-border flex justify-between gap-4 border-b py-3 text-sm">
                  <dt className="text-muted">{fact.label}</dt>
                  <dd className={`text-right font-semibold ${fact.label === 'Budget' ? 'text-deal' : ''}`}>
                    {fact.value}
                  </dd>
                </div>
              ))}
            </dl>

            {request.offersCount !== null && (
              <p
                className={`mt-5 text-sm font-semibold ${request.offersCount === 0 ? 'text-deal' : 'text-muted'}`}
              >
                {offersText(request.offersCount)}
              </p>
            )}

            <MakeOfferButton
              requestId={request.id}
              requestTitle={request.title}
              className="bg-primary text-surface mt-3 h-12 w-full cursor-pointer rounded-full text-[15px] font-bold"
            />

            <div className="mt-4 flex items-center justify-center gap-2 text-sm font-semibold">
              <span className="text-muted">Copy link to this request</span>
              <CopyButton text={`${SITE_URL}/requests/${request.id}`} label="Copy link to this request" />
            </div>
          </article>
        </div>

        <RequestsInfo />
      </main>

      <Footer />
    </div>
  )
}

/** Opens the full picture, since the frame crops it. */
function Photo({ url, label, className }: { url: string; label: string; className: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={`bg-fill relative block overflow-hidden rounded-3xl ${className}`}
    >
      <FadeImage src={url} alt={label} className="object-cover" sizes="(max-width: 768px) 100vw, 540px" />
    </a>
  )
}

'use client'

import { submitOfferByLink } from '@/actions/buyer-requests'
import { ArrowUpRight, Check, Download, Link2, ListPlus, Loader2, X } from 'lucide-react'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

const APP_STORE_URL = 'https://apps.apple.com/np/app/thriftverse/id6758267809'
const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.thriftverse.app'

// Offers sent from this browser, so the card says so after a reload too. The
// board is public and has no sign-in, so this is the only memory it has.
const SENT_EVENT = 'offer-sent'
const sentKey = (requestId: string) => `offer-sent:${requestId}`

function readSent(requestId: string): boolean {
  try {
    return localStorage.getItem(sentKey(requestId)) === '1'
  } catch {
    return false
  }
}

function rememberSent(requestId: string) {
  try {
    localStorage.setItem(sentKey(requestId), '1')
  } catch {
    // Private mode: the modal's own confirmation still shows.
  }
  window.dispatchEvent(new Event(SENT_EVENT))
}

function subscribeSent(onChange: () => void) {
  window.addEventListener(SENT_EVENT, onChange)
  window.addEventListener('storage', onChange)
  return () => {
    window.removeEventListener(SENT_EVENT, onChange)
    window.removeEventListener('storage', onChange)
  }
}

interface MakeOfferButtonProps {
  requestId: string
  /** What the buyer is looking for, quoted in the steps. */
  requestTitle: string
  className?: string
}

/**
 * "Make an offer" on a request card. Offers are made with a listing, and
 * listings live in the app, so the modal walks a seller through it: get the app,
 * list the item, then paste the listing's link here. Every offer is checked by
 * Thriftverse before the buyer hears about it.
 */
export default function MakeOfferButton({ requestId, requestTitle, className }: MakeOfferButtonProps) {
  const [open, setOpen] = useState(false)
  const sent = useSyncExternalStore(
    subscribeSent,
    () => readSent(requestId),
    () => false
  )

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`${className ?? ''} ${sent ? 'bg-fill! text-primary!' : ''}`}
      >
        {sent ? (
          <span className="inline-flex items-center justify-center gap-1.5">
            <Check className="h-4 w-4" strokeWidth={2.6} aria-hidden />
            Offer sent
          </span>
        ) : (
          'Make an offer'
        )}
      </button>
      {open && <OfferModal requestId={requestId} requestTitle={requestTitle} onClose={() => setOpen(false)} />}
    </>
  )
}

function OfferModal({
  requestId,
  requestTitle,
  onClose,
}: {
  requestId: string
  requestTitle: string
  onClose: () => void
}) {
  const [link, setLink] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [sentTitle, setSentTitle] = useState<string | null>(null)
  const honeypot = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = 'unset'
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  const send = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!link.trim()) {
      setError("Paste the link to your listing.")
      return
    }
    setError(null)
    setSending(true)
    const result = await submitOfferByLink({ requestId, link, website: honeypot.current?.value })
    setSending(false)
    if (result.success) {
      setSentTitle(result.productTitle ?? 'your listing')
      rememberSent(requestId)
    }
    else setError(result.error ?? 'Something went wrong. Please try again.')
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="How to make an offer"
      className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center"
    >
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-[#2B211C]/60 backdrop-blur-sm"
      />
      <div className="animate-fade-up border-border/60 bg-surface relative z-10 flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border shadow-2xl sm:rounded-3xl">
        <div className="border-border/50 flex items-start justify-between gap-3 border-b px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 className="font-heading text-primary text-xl font-bold tracking-tight">
              {sentTitle ? 'Offer sent' : 'Make an offer'}
            </h2>
            <p className="text-muted mt-0.5 truncate text-sm">For &ldquo;{requestTitle}&rdquo;</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="text-primary hover:bg-fill flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full"
          >
            <X className="h-5 w-5" strokeWidth={2.2} />
          </button>
        </div>

        {sentTitle ? (
          <div className="space-y-4 overflow-y-auto px-5 py-6 sm:px-6">
            <span className="bg-tint-sage text-primary flex h-12 w-12 items-center justify-center rounded-full">
              <Check className="h-6 w-6" strokeWidth={2.4} aria-hidden />
            </span>
            <p className="text-primary text-[15px] leading-relaxed">
              We&apos;ve got <b>{sentTitle}</b>. Thriftverse checks every offer, then shares the good ones with the
              buyer. You can follow it in the app under &ldquo;Looking for?&rdquo;.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="bg-primary text-surface h-12 w-full cursor-pointer rounded-full text-sm font-bold"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={send} noValidate className="flex min-h-0 flex-1 flex-col">
            <ol className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6" aria-label="How to make an offer">
              {/* Step 1 */}
              <Step n={1} icon={Download} title="Download the Thriftverse app">
                <p className="text-muted text-sm leading-relaxed">
                  Offers are made with a listing, and sellers list and manage items in the app. Get it and sign up as a
                  seller.
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2">
                  <a
                    href={APP_STORE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary inline-flex items-center gap-1 text-sm font-bold underline underline-offset-4 hover:opacity-70"
                  >
                    App Store
                    <ArrowUpRight className="h-4 w-4" strokeWidth={2.4} aria-hidden />
                  </a>
                  <a
                    href={PLAY_STORE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary inline-flex items-center gap-1 text-sm font-bold underline underline-offset-4 hover:opacity-70"
                  >
                    Google Play
                    <ArrowUpRight className="h-4 w-4" strokeWidth={2.4} aria-hidden />
                  </a>
                </div>
              </Step>

              {/* Step 2 */}
              <Step n={2} icon={ListPlus} title="Register your product">
                <p className="text-muted text-sm leading-relaxed">
                  In the app, add the item that matches what the buyer wants: photos, price and condition. Once it is
                  live, open the listing and tap <b className="text-primary">Share</b> to copy its link.
                </p>
              </Step>

              {/* Step 3 */}
              <Step n={3} icon={Link2} title="Send the link here" last>
                <p className="text-muted text-sm leading-relaxed">
                  Paste the link to your listing. Thriftverse checks it, then shares it with the buyer.
                </p>
                {error && (
                  <p role="alert" className="bg-deal/10 text-deal mt-3 rounded-2xl px-4 py-3 text-sm font-semibold">
                    {error}
                  </p>
                )}
                <input
                  ref={honeypot}
                  type="text"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden
                  className="absolute -left-[9999px] h-0 w-0 opacity-0"
                />
                <label htmlFor="offer-link" className="text-primary mt-3 mb-1.5 block text-sm font-bold">
                  Product link
                </label>
                <input
                  id="offer-link"
                  type="url"
                  inputMode="url"
                  value={link}
                  onChange={(e) => setLink(e.target.value)}
                  placeholder="https://thriftverse.shop/product/…"
                  autoComplete="off"
                  className="bg-fill text-primary placeholder:text-muted focus:ring-primary/20 w-full rounded-2xl px-4 py-3 text-base outline-none focus:ring-2"
                />
              </Step>
            </ol>

            <div className="border-border/50 flex items-center justify-end border-t px-5 py-4 sm:px-6">
              <button
                type="submit"
                disabled={sending}
                className="bg-primary text-surface flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full px-7 text-sm font-bold disabled:opacity-60 sm:w-auto"
              >
                {sending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                {sending ? 'Sending…' : 'Send offer'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}

/** One row of the vertical stepper: a numbered marker, a line down to the next step, and the content. */
function Step({
  n,
  icon: Icon,
  title,
  last,
  children,
}: {
  n: number
  icon: typeof Download
  title: string
  last?: boolean
  children: React.ReactNode
}) {
  return (
    <li className="flex gap-4">
      <div className="flex flex-col items-center">
        <span className="bg-primary text-surface flex h-10 w-10 shrink-0 items-center justify-center rounded-full">
          <Icon className="h-[18px] w-[18px]" strokeWidth={2.2} aria-hidden />
        </span>
        {!last && <span aria-hidden className="bg-border my-1 w-0.5 flex-1 rounded-full" />}
      </div>
      <div className={`min-w-0 flex-1 ${last ? '' : 'pb-6'}`}>
        <h3 className="text-primary pt-2 text-base font-bold tracking-tight">
          <span className="text-muted mr-1.5 text-xs font-semibold tracking-wide uppercase">Step {n}</span>
          <br />
          {title}
        </h3>
        <div className="mt-1.5">{children}</div>
      </div>
    </li>
  )
}

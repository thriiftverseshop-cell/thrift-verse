'use client'

import {
  closeBuyerRequest,
  renewBuyerRequest,
  type ManagedBuyerRequest,
} from '@/actions/buyer-requests'
import { formatNpr, URGENCIES } from '@/lib/buyer-requests'
import { Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'

const date = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

export default function ManageRequest({
  token,
  request,
}: {
  token: string
  request: ManagedBuyerRequest
}) {
  const [state, setState] = useState(request)
  const [busy, setBusy] = useState<'renew' | 'close' | null>(null)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [confirmClose, setConfirmClose] = useState(false)

  // Escape dismisses the confirmation, and the page behind it stays put.
  useEffect(() => {
    if (!confirmClose || busy === 'close') return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setConfirmClose(false)
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = 'unset'
      window.removeEventListener('keydown', onKey)
    }
  }, [confirmClose, busy])

  const budget = state.openToOffers
    ? 'Open to offers'
    : state.budgetMax
      ? `${state.budgetMin ? `${formatNpr(state.budgetMin)} – ` : 'Up to '}${formatNpr(state.budgetMax)}`
      : '-'
  const urgency = URGENCIES.find((u) => u.value === state.urgency)?.hint ?? ''

  const renew = async () => {
    setBusy('renew')
    setMessage(null)
    const result = await renewBuyerRequest(token)
    setBusy(null)
    if (result.success && result.expiresAt) {
      setState((s) => ({ ...s, status: 'open', isLive: true, expiresAt: result.expiresAt! }))
      setMessage({ ok: true, text: `Extended. Your request now stays open until ${date(result.expiresAt)}.` })
    } else {
      setMessage({ ok: false, text: result.error ?? 'Could not extend the request.' })
    }
  }

  const close = async () => {
    setBusy('close')
    setMessage(null)
    const result = await closeBuyerRequest(token)
    setBusy(null)
    setConfirmClose(false)
    if (result.success) {
      setState((s) => ({ ...s, status: 'closed', isLive: false }))
      setMessage({ ok: true, text: 'Request closed. Thank you.' })
    } else {
      setMessage({ ok: false, text: result.error ?? 'Could not close the request.' })
    }
  }

  const statusText = state.isLive
    ? `Open until ${date(state.expiresAt)}`
    : state.status === 'fulfilled'
      ? 'Found'
      : state.status === 'closed'
        ? 'Closed'
        : 'Expired'

  return (
    <>
      <div>
        <p className="text-muted text-sm font-semibold">{state.publicCode}</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-[-0.03em]">{state.title}</h1>
      </div>

      <dl className="bg-fill grid gap-3 rounded-3xl p-5 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-muted">Status</dt>
          <dd className="font-bold">{statusText}</dd>
        </div>
        <div>
          <dt className="text-muted">Category</dt>
          <dd className="font-bold">{state.category}</dd>
        </div>
        <div>
          <dt className="text-muted">Budget</dt>
          <dd className="font-bold">{budget}</dd>
        </div>
        <div>
          <dt className="text-muted">Needed</dt>
          <dd className="font-bold">{urgency}</dd>
        </div>
      </dl>

      {message && (
        <p
          role="status"
          className={`rounded-2xl px-4 py-3 text-sm font-semibold ${
            message.ok ? 'bg-tint-sage text-primary' : 'bg-deal/10 text-deal'
          }`}
        >
          {message.text}
        </p>
      )}

      <div className="flex flex-col gap-3 sm:flex-row">
        {state.canRenew && state.status !== 'closed' && (
          <button
            type="button"
            onClick={renew}
            disabled={busy !== null}
            className="bg-primary text-surface flex h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full text-[15px] font-bold disabled:opacity-60"
          >
            {busy === 'renew' && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {state.isLive ? 'Keep looking for longer' : 'Reopen my request'}
          </button>
        )}
        {state.isLive && (
          <button
            type="button"
            onClick={() => setConfirmClose(true)}
            disabled={busy !== null}
            className="bg-fill text-primary hover:bg-primary/10 flex h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full text-[15px] font-bold disabled:opacity-60"
          >
            I found it, close request
          </button>
        )}
      </div>

      {confirmClose && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="close-request-title"
          aria-describedby="close-request-body"
          className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center"
        >
          <button
            type="button"
            aria-label="Keep my request"
            disabled={busy === 'close'}
            onClick={() => setConfirmClose(false)}
            className="absolute inset-0 cursor-default bg-[#2B211C]/60 backdrop-blur-sm"
          />
          <div className="animate-fade-up border-border/60 bg-surface relative z-10 w-full max-w-sm rounded-t-3xl border p-6 shadow-2xl sm:rounded-3xl">
            <h2 id="close-request-title" className="font-heading text-primary text-xl font-bold tracking-tight">
              Close this request?
            </h2>
            <p id="close-request-body" className="text-muted mt-1.5 text-sm leading-relaxed">
              We&apos;ll stop looking for <b className="text-primary">{state.title}</b>. You can post a new
              request any time.
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={close}
                disabled={busy === 'close'}
                className="bg-primary text-surface flex h-12 cursor-pointer items-center justify-center gap-2 rounded-full text-[15px] font-bold disabled:opacity-60"
              >
                {busy === 'close' && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                Yes, close it
              </button>
              <button
                type="button"
                onClick={() => setConfirmClose(false)}
                disabled={busy === 'close'}
                className="bg-fill text-primary hover:bg-primary/10 h-12 cursor-pointer rounded-full text-[15px] font-bold disabled:opacity-60"
              >
                Keep looking
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

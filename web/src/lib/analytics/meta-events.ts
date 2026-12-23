/**
 * Meta Pixel conversion events. Meta ad campaigns can only optimise for events
 * the pixel has actually received, and names must be Meta's standard ones.
 */

export interface MetaEventParams {
  content_ids?: string[]
  content_type?: 'product'
  value?: number
  currency?: string
  num_items?: number
  search_string?: string
}

export type MetaStandardEvent =
  | 'ViewContent'
  | 'AddToCart'
  | 'InitiateCheckout'
  | 'Search'
  | 'Purchase'

const RETRY_MS = 300
const MAX_TRIES = 20

/**
 * The pixel snippet loads after hydration, so events fired as a page mounts can
 * arrive before `window.fbq` exists. Wait briefly instead of dropping them.
 */
export function trackMeta(
  event: MetaStandardEvent,
  params: MetaEventParams,
  eventId?: string,
  tries = 0
) {
  if (typeof window === 'undefined') return

  if (!window.fbq) {
    if (tries < MAX_TRIES) {
      window.setTimeout(() => trackMeta(event, params, eventId, tries + 1), RETRY_MS)
    }
    return
  }

  // eventID lets Meta drop a repeat of the same event.
  window.fbq('track', event, params, eventId ? { eventID: eventId } : undefined)
}

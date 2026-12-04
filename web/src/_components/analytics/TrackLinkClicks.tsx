'use client'

import { ClarityEvents, trackClarity, type ClarityEvent } from '@/lib/analytics/clarity'
import { ROOT_DOMAIN } from '@/utils/domainHelpers'
import { useEffect } from 'react'

const APP_STORE_HOSTS = new Set(['apps.apple.com', 'play.google.com'])

/** The Clarity event a link stands for, or null for an ordinary link. */
function eventForLink(link: HTMLAnchorElement): ClarityEvent | null {
  let url: URL
  try {
    url = new URL(link.href, window.location.href)
  } catch {
    return null
  }
  if (APP_STORE_HOSTS.has(url.hostname)) return ClarityEvents.APP_DOWNLOAD_CLICKED
  // Ours whether relative or written out absolute (a storefront subdomain
  // links back to the main site).
  const ours = url.origin === window.location.origin || url.hostname.endsWith(ROOT_DOMAIN)
  if (ours && url.pathname === '/start-selling') return ClarityEvents.START_SELLING_CLICKED
  return null
}

/**
 * Counts clicks on two kinds of link that sit in a couple of dozen places,
 * many of them server components: "Start selling" (/start-selling) and the
 * App Store / Google Play download links. One listener on the document covers
 * every one of them, including links added later, without a client wrapper
 * around each. Renders nothing.
 */
export default function TrackLinkClicks() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!(e.target instanceof Element)) return
      const link = e.target.closest('a[href]')
      if (!(link instanceof HTMLAnchorElement)) return
      const event = eventForLink(link)
      if (event) trackClarity(event)
    }

    // Capture phase, so a handler that stops propagation can't hide the click.
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [])

  return null
}

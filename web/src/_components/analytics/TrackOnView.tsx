'use client'

import { trackClarity, type ClarityEvent, type ClarityTags } from '@/lib/analytics/clarity'
import { useEffect, useRef } from 'react'

interface TrackOnViewProps {
  event: ClarityEvent
  tags?: ClarityTags
  /**
   * Fire at most once per browser tab for this key, so reloading a
   * confirmation page doesn't count it again. It stays in sessionStorage and
   * is never sent to Clarity, so an order id is fine here.
   */
  onceKey?: string
}

/**
 * Fires a Clarity event when it mounts, for server-rendered pages and for
 * moments that are a piece of UI appearing (an empty state). Renders nothing.
 *
 * Fires once per mount: guarded by a ref because React runs effects twice in
 * development Strict Mode, and because `tags` is a new object every render.
 * Give it a React `key` where the same page can show another item (a store,
 * an order) without remounting, so the new one is counted too.
 */
export default function TrackOnView({ event, tags, onceKey }: TrackOnViewProps) {
  const sent = useRef(false)

  useEffect(() => {
    if (sent.current) return
    sent.current = true

    if (onceKey) {
      const storageKey = `thriftverse:clarity:${onceKey}`
      try {
        if (window.sessionStorage.getItem(storageKey)) return
        window.sessionStorage.setItem(storageKey, '1')
      } catch {
        /* storage unavailable: count it, a rare repeat beats a miss */
      }
    }

    trackClarity(event, tags)
  }, [event, tags, onceKey])

  return null
}

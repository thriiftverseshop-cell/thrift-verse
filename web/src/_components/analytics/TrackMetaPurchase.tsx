'use client'

import { trackMeta } from '@/lib/analytics/meta-events'
import { useEffect } from 'react'

interface TrackMetaPurchaseProps {
  orderId: string
  value: number
  currency: string
  productIds: string[]
  quantity: number
}

/**
 * Reports Meta's `Purchase` from the order confirmation page, once per order in
 * this browser, so reopening the page doesn't count the sale again.
 */
export default function TrackMetaPurchase({
  orderId,
  value,
  currency,
  productIds,
  quantity,
}: TrackMetaPurchaseProps) {
  useEffect(() => {
    const storageKey = `thriftverse:meta:purchase:${orderId}`
    try {
      if (window.localStorage.getItem(storageKey)) return
      window.localStorage.setItem(storageKey, '1')
    } catch {
      /* storage unavailable: Meta still dedupes on the event ID */
    }

    trackMeta(
      'Purchase',
      {
        content_ids: productIds,
        content_type: 'product',
        value,
        currency,
        num_items: quantity,
      },
      orderId
    )
  }, [orderId, value, currency, productIds, quantity])

  return null
}

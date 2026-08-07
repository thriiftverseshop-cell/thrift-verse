'use client'

import { AnalyticsEvents, trackEvent } from '@/lib/analytics/events'
import { useEffect, useRef } from 'react'

interface TrackViewItemProps {
  itemId: string
  itemName: string
  price: number
  currency: string
  category?: string | null
  brand?: string | null
}

/**
 * Fires GA4's `view_item` for a product page.
 *
 * The product page is a server component, so this is a tiny client island whose
 * only job is the analytics call - it renders nothing. Guarded by a ref because
 * React runs effects twice in development Strict Mode, which would otherwise
 * double-count every product view.
 */
export default function TrackViewItem({
  itemId,
  itemName,
  price,
  currency,
  category,
  brand,
}: TrackViewItemProps) {
  const sent = useRef(false)

  useEffect(() => {
    if (sent.current) return
    sent.current = true

    trackEvent(AnalyticsEvents.VIEW_ITEM, {
      currency,
      value: price,
      items: [
        {
          item_id: itemId,
          item_name: itemName,
          item_category: category ?? undefined,
          item_brand: brand ?? undefined,
          price,
          quantity: 1,
        },
      ],
    })
  }, [itemId, itemName, price, currency, category, brand])

  return null
}

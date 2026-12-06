'use client'

import { usePlatformOffers } from '@/hooks/usePlatformOffers'
import type { OfferProduct } from '@/lib/platform-offers'
import {
  formatProductPrice,
  getDisplayPrice,
  getOriginalPriceRange,
} from '@/utils/formatPrice'

interface ProductPriceRowProps {
  product: OfferProduct & {
    details?: Record<string, string | number | null> | null
  }
  currency: string
  /** No sale price on a sold item. */
  isOutOfStock?: boolean
}

/**
 * The product page's price: a live Thriftverse offer's sale price with the
 * list price struck through, else the seller's "original price" deal.
 *
 * A client component because the page is cached for a week and offers start
 * and end far more often. The server renders the list price (or deal); the
 * sale price appears once the live offers load. The order is always re-priced
 * on the server.
 */
export default function ProductPriceRow({
  product,
  currency,
  isOutOfStock = false,
}: ProductPriceRowProps) {
  const liveOffers = usePlatformOffers()
  const shown = getDisplayPrice(product, isOutOfStock ? null : liveOffers)

  const range = shown.offerBadge ? null : getOriginalPriceRange(product.details)
  const showRange = !!shown.wasPrice && !!range && range.max > range.min

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1.5">
        <b
          className={`text-2xl font-extrabold tracking-[-0.02em] tabular-nums md:text-[28px] ${
            shown.wasPrice ? 'text-deal' : 'text-primary'
          }`}
        >
          {formatProductPrice(shown.price, currency)}
        </b>
        {shown.wasPrice &&
          (showRange && range ? (
            <span className="text-deal-was inline-flex items-baseline gap-1.5 text-[15px] md:text-base">
              <s>{formatProductPrice(range.min, currency)}</s>
              <span className="font-bold text-purple-600">–</span>
              <s>{formatProductPrice(range.max, currency).replace(/^\D+/, '')}</s>
            </span>
          ) : (
            <s className="text-deal-was text-[15px] md:text-base">
              {formatProductPrice(shown.wasPrice, currency)}
            </s>
          ))}
        {shown.offerBadge ? (
          <span className="bg-deal-was rounded-full px-2.5 py-1 text-xs font-bold text-white md:text-[13px]">
            {shown.offerBadge}
          </span>
        ) : (
          shown.wasPrice &&
          shown.percentOff > 0 && (
            <span className="bg-tint-sage text-primary rounded-full px-2.5 py-1 text-xs font-bold md:text-[13px]">
              Save {shown.percentOff}%
            </span>
          )
        )}
      </div>
      {shown.offerBadge && (
        <span className="text-muted text-[13px]">
          Thriftverse offer{shown.offerNote ? ` · ${shown.offerNote}` : ''}
        </span>
      )}
    </div>
  )
}

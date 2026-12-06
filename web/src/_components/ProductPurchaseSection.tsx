'use client'

import PriceTag from '@/_components/product/PriceTag'
import { useCart } from '@/contexts/CartContext'
import { usePlatformOffers } from '@/hooks/usePlatformOffers'
import type { OfferProduct } from '@/lib/platform-offers'
import { getDisplayPrice } from '@/utils/formatPrice'
import { Minus, Plus } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import toast from 'react-hot-toast'

interface ProductPurchaseSectionProps {
  productId: string
  productName: string
  price: number
  /** Seller-declared original price, for the deal colour in the phone bar. */
  originalPrice?: number | null
  /**
   * What a Thriftverse offer's sale price needs (072). The phone bar then
   * shows the sale price; the cart and checkout still carry the list price,
   * since the server applies the offer when the order is placed.
   */
  offerProduct?: OfferProduct & {
    details?: Record<string, string | number | null> | null
  }
  currency: string
  availabilityCount: number
  isOutOfStock: boolean
  storeId?: string
  storeName?: string
  coverImage?: string
}

const STEP_BUTTON =
  'text-primary hover:bg-surface flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-30'

/**
 * Buy now / Add to cart. On phones the buttons sit in a bar pinned to the
 * bottom of the screen (the page pads for it); from md up they stay inline.
 * Quantity only appears when the seller has more than one.
 */
export default function ProductPurchaseSection({
  productId,
  productName,
  price,
  originalPrice,
  offerProduct,
  currency,
  availabilityCount,
  isOutOfStock,
  storeId,
  storeName,
  coverImage,
}: ProductPurchaseSectionProps) {
  const router = useRouter()
  const { addItem, getItemQuantity } = useCart()
  const [quantity, setQuantity] = useState(1)
  const liveOffers = usePlatformOffers()
  const shown = offerProduct
    ? getDisplayPrice(offerProduct, isOutOfStock ? null : liveOffers)
    : { price, wasPrice: originalPrice ?? null }

  const isBuyDisabled =
    isOutOfStock || quantity < 1 || quantity > availabilityCount

  const handleBuyNow = () => {
    if (isBuyDisabled) return

    const params = new URLSearchParams({
      productId,
      productName,
      price: price.toString(),
      currency,
      quantity: quantity.toString(),
    })
    router.push(`/checkout?${params.toString()}`)
  }

  const handleAddToCart = () => {
    if (isBuyDisabled) return
    if (!storeId || !storeName) {
      toast.error('Store information is missing')
      return
    }

    const currentCartQty = getItemQuantity(storeId, productId)
    const totalQty = currentCartQty + quantity

    if (totalQty > availabilityCount) {
      toast.error(`Only ${availabilityCount - currentCartQty} more available`)
      return
    }

    addItem(storeId, storeName, currency, {
      productId,
      productName,
      price,
      quantity: totalQty,
      coverImage: coverImage || undefined,
      availabilityCount,
    })

    toast.success(
      quantity === 1 ? 'Added to cart' : `${quantity} added to cart`
    )
  }

  return (
    <div className="flex flex-col gap-3">
      {!isOutOfStock && availabilityCount > 1 && (
        <div className="flex items-center justify-between">
          <span className="text-[15px] font-bold">Quantity</span>
          <div className="bg-fill flex items-center gap-1 rounded-full p-1">
            <button
              type="button"
              aria-label="Fewer"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              disabled={quantity <= 1}
              className={STEP_BUTTON}
            >
              <Minus className="h-4 w-4" strokeWidth={2.4} />
            </button>
            <span aria-live="polite" className="w-8 text-center text-[15px] font-bold tabular-nums">
              {quantity}
            </span>
            <button
              type="button"
              aria-label="More"
              onClick={() => setQuantity((q) => Math.min(availabilityCount, q + 1))}
              disabled={quantity >= availabilityCount}
              className={STEP_BUTTON}
            >
              <Plus className="h-4 w-4" strokeWidth={2.4} />
            </button>
          </div>
        </div>
      )}

      <div className="bg-surface border-border fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 border-t px-3.5 pt-3 pb-[max(18px,env(safe-area-inset-bottom))] md:static md:z-auto md:block md:border-0 md:p-0">
        {/* The price panel is far above once a phone scrolls, so the bar
            repeats it next to the buttons. */}
        <div className="shrink-0 md:hidden">
          <PriceTag
            price={shown.price}
            currency={currency}
            originalPrice={shown.wasPrice}
            size="sm"
          />
        </div>
        {isOutOfStock ? (
          <button
            type="button"
            disabled
            className="bg-fill text-muted h-[50px] w-full rounded-full text-[15px] font-bold md:h-[52px]"
          >
            Sold
          </button>
        ) : (
          <div className="grid flex-1 grid-cols-2 gap-2 md:gap-2.5">
            <button
              type="button"
              onClick={handleBuyNow}
              disabled={isBuyDisabled}
              className="bg-fill text-primary hover:bg-primary/10 h-[50px] cursor-pointer rounded-full text-[15px] font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50 md:h-[52px]"
            >
              Buy now
            </button>
            {storeId && (
              <button
                type="button"
                onClick={handleAddToCart}
                disabled={isBuyDisabled}
                className="bg-primary text-surface hover:bg-primary/90 h-[50px] cursor-pointer rounded-full text-[15px] font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50 md:h-[52px]"
              >
                Add to cart
              </button>
            )}
          </div>
        )}
      </div>

      {!isOutOfStock && (
        <span className="text-muted text-center text-xs">
          No account needed · Cash on delivery or eSewa
        </span>
      )}
    </div>
  )
}

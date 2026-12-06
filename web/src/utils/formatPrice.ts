import {
  bestAutoOffer,
  minOrderText,
  offerBadgeText,
  type LivePlatformOffer,
  type OfferProduct,
} from '@/lib/platform-offers'

/**
 * Currency configuration with symbols
 */
const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$',
  NPR: 'NPR',
  INR: '₹',
  Rs: 'Rs.',
}

/**
 * Format a price with proper currency symbol and decimal places
 * @param price - The price to format (number or string)
 * @param currency - The currency code (e.g., 'USD', 'NPR', 'INR')
 * @param options - Formatting options
 * @returns Formatted price string
 */
export function formatPrice(
  price: number | string,
  currency: string = 'USD',
  options: {
    showDecimals?: boolean
    symbolPosition?: 'before' | 'after'
    spaceAfterSymbol?: boolean
  } = {}
): string {
  const {
    showDecimals = true,
    symbolPosition = 'before',
    spaceAfterSymbol = true,
  } = options

  // Convert to number if string
  const numericPrice = typeof price === 'string' ? parseFloat(price) : price

  // Handle invalid numbers
  if (isNaN(numericPrice)) {
    return '0.00'
  }

  // Format the number with comma separators and decimals
  const formattedNumber = numericPrice.toLocaleString('en-US', {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  })

  // Get currency symbol (fallback to currency code if not in map)
  const symbol = CURRENCY_SYMBOLS[currency] || currency

  // Build the formatted string
  const space = spaceAfterSymbol ? ' ' : ''

  if (symbolPosition === 'after') {
    return `${formattedNumber}${space}${symbol}`
  }

  return `${symbol}${space}${formattedNumber}`
}

/**
 * Get currency symbol for a given currency code
 * @param currency - The currency code
 * @returns The currency symbol
 */
export function getCurrencySymbol(currency: string): string {
  return CURRENCY_SYMBOLS[currency] || currency
}

/**
 * Format price for display in product cards and listings
 * @param price - The price to format
 * @param currency - The currency code
 * @param showDecimals - Whether to show decimal places (default: false for product prices)
 * @returns Formatted price string
 */
export function formatProductPrice(
  price: number | string,
  currency: string = 'USD',
  showDecimals: boolean = false
): string {
  return formatPrice(price, currency, { showDecimals })
}

/**
 * Resolve the seller-declared "Original price" for a product.
 *
 * Sellers enter it as a structured category field (`original_price`, see the
 * `categories.fields` seed), so it lives in the product's `details` JSON rather
 * than its own column. Only returns a value when it is a valid number that is
 * actually higher than the listed price - otherwise there is no saving to show.
 *
 * @param details - The product's `details` map
 * @param price - The product's current (listed) price
 * @returns The original price, or null when there is nothing to strike through
 */
export function getOriginalPrice(
  details: Record<string, string | number | null> | null | undefined,
  price: number
): number | null {
  const range = getOriginalPriceRange(details)
  if (!range || range.min <= price) return null

  // For a range the saving is measured from the low end, so it is never overstated.
  return range.min
}

/**
 * Parse the seller-declared "Original price", which may be a single amount
 * ("60,000") or a range ("60,000 - 100,000", "60000-100000", "60,000 to 100,000").
 * `min === max` for a single amount. Returns null when nothing valid is entered.
 */
export function getOriginalPriceRange(
  details: Record<string, string | number | null> | null | undefined
): { min: number; max: number } | null {
  const raw = details?.original_price
  if (raw == null || String(raw).trim() === '') return null

  const nums = (typeof raw === 'number' ? [String(raw)] : String(raw).split(/\s*[-–—]\s*|\s+to\s+/i))
    .map((part) => parseFloat(part.replace(/[^0-9.]/g, '')))
    .filter((n) => !isNaN(n) && n > 0)

  if (nums.length === 0) return null
  return { min: Math.min(...nums), max: Math.max(...nums) }
}

/**
 * Percentage saved off the original price, rounded to a whole number.
 * @param originalPrice - The original (pre-discount) price
 * @param price - The current price
 * @returns The discount percentage (0 when the inputs make no sense)
 */
export function getDiscountPercent(originalPrice: number, price: number): number {
  if (!originalPrice || originalPrice <= price) return 0
  return Math.round(((originalPrice - price) / originalPrice) * 100)
}

/**
 * Format price for checkout and payment flows
 * @param price - The price to format
 * @param currency - The currency code
 * @returns Formatted price string without decimal places
 */
export function formatCheckoutPrice(
  price: number | string,
  currency: string = 'USD'
): string {
  return formatPrice(price, currency, { showDecimals: false })
}

/**
 * A money amount in the buying flow: whole rupees without the ".00", but the
 * paisa when there are any, so what is shown is exactly what is charged.
 */
export function formatAmount(amount: number, currency: string): string {
  return Number.isInteger(amount)
    ? formatProductPrice(amount, currency)
    : formatCheckoutPrice(amount, currency)
}

/**
 * The price to show for a product, with any saving: a live Thriftverse offer
 * (app migration 072) wins over the seller's "original price" deal, so a card
 * never shows two different savings.
 *
 * - offer: `price` is the sale price, `wasPrice` the list price, `badge`
 *   "15% off" / "Rs 200 off".
 * - deal: `price` is the list price, `wasPrice` the seller's original price.
 * - neither: just the list price.
 */
export interface DisplayPrice {
  price: number
  wasPrice: number | null
  /** Whole-number % saved off `wasPrice` (0 when there is none). */
  percentOff: number
  /** Thriftverse offer badge text, or null for a seller deal / no saving. */
  offerBadge: string | null
  /** "On orders of Rs 1,000 or more" when the offer has a minimum order. */
  offerNote: string | null
}

export function getDisplayPrice(
  product: OfferProduct & {
    details?: Record<string, string | number | null> | null
  },
  liveOffers: readonly LivePlatformOffer[] | null | undefined
): DisplayPrice {
  const listPrice = Number(product.price)
  const best = bestAutoOffer(product, liveOffers)
  if (best) {
    return {
      price: best.salePrice,
      wasPrice: best.listPrice,
      percentOff: getDiscountPercent(best.listPrice, best.salePrice),
      offerBadge: offerBadgeText(best.offer),
      offerNote: minOrderText(best.offer),
    }
  }
  const original = getOriginalPrice(product.details, listPrice)
  return {
    price: listPrice,
    wasPrice: original,
    percentOff: original ? getDiscountPercent(original, listPrice) : 0,
    offerBadge: null,
    offerNote: null,
  }
}

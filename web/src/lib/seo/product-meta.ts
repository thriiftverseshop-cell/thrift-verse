import { SITE_NAME } from './site'

/**
 * Title and description composition for /product/[id].
 *
 * Product pages are the largest indexed group on the site (~300 URLs), and
 * both fields used to come straight from seller input. That produced titles of
 * 90-110 characters, which Google truncates mid-phrase, and descriptions that
 * were the raw listing text - "Condition - 5/5\nNot worn\nSummer fit" - complete
 * with newlines, at 31 characters, with no category, price, brand or location
 * in them. Sellers write for a buyer already looking at the photo; a SERP
 * snippet has to work for someone who has seen neither.
 *
 * Seller voice is still worth keeping where it exists, so it is cleaned and
 * used as the opening clause rather than discarded, with the facts appended.
 */

/** The root layout appends " | Thriftverse" to every title. */
const BRAND_SUFFIX_LENGTH = ` | ${SITE_NAME}`.length

/** Google truncates display titles around 60 characters. */
const TITLE_BUDGET = 60 - BRAND_SUFFIX_LENGTH

/** Below this the seller's own text is too thin to open a snippet with. */
const MIN_USABLE_SELLER_TEXT = 40
const DESCRIPTION_MAX = 158

/**
 * Collapse newlines and runs of whitespace, drop a trailing separator, and
 * strip text that is only punctuation or emoji. Seller descriptions arrive
 * from a mobile text field and routinely contain hard line breaks.
 */
export function cleanSellerText(raw: string | null | undefined): string {
  if (!raw) return ''
  const collapsed = raw.replace(/\s+/g, ' ').trim().replace(/[-–—,;:]+$/, '')
  // Require at least one run of letters or digits; "✨🌸" is not a description.
  if (!/[\p{L}\p{N}]{2,}/u.test(collapsed)) return ''
  return collapsed
}

/** Truncate on a word boundary, appending a single-character ellipsis. */
function truncateWords(text: string, max: number): string {
  if (text.length <= max) return text
  const clipped = text.slice(0, max - 1)
  const lastSpace = clipped.lastIndexOf(' ')
  // Prefer a word boundary fairly aggressively: "Coverage…" reads better than
  // "Coverage Foundati…". Only hard-clip when the first word alone overflows.
  const body = lastSpace > max * 0.35 ? clipped.slice(0, lastSpace) : clipped
  // Also drop a dangling joiner: "Straight /…" reads as broken.
  return `${body.replace(/[\s.,–—\-/|&+(]+$/, '')}…`
}

export interface ProductMetaInput {
  name: string
  category?: string | null
  /** Already formatted for display, e.g. "NPR 1,200". */
  formattedPrice: string
  storeName?: string | null
  sellerDescription?: string | null
}

/**
 * Title, without the brand suffix. The product name is given whatever the
 * facts do not need, so the price and category always survive truncation -
 * they are the parts a shopper scans for.
 */
export function buildProductTitle({
  name: rawName,
  category,
  formattedPrice,
}: ProductMetaInput): string {
  // Seller titles arrive with doubled spaces ("Washed Black  Ripped").
  const name = rawName.replace(/\s+/g, ' ').trim()
  const withCategory = category ? ` - ${category} ${formattedPrice}` : null
  const withoutCategory = ` - ${formattedPrice}`

  // The full product name is the most valuable part of the title: it is what
  // someone searching for this exact item types. So the category yields first.
  // Order of preference: name + category + price, then name + price, then a
  // truncated name + price.
  if (withCategory && name.length + withCategory.length <= TITLE_BUDGET) {
    return `${name}${withCategory}`
  }
  if (name.length + withoutCategory.length <= TITLE_BUDGET) {
    return `${name}${withoutCategory}`
  }
  const nameBudget = TITLE_BUDGET - withoutCategory.length
  if (nameBudget < 12) return truncateWords(name, TITLE_BUDGET)
  return `${truncateWords(name, nameBudget)}${withoutCategory}`
}

/**
 * Description. Opens with the seller's own words when they carry any substance,
 * then states category, price, store and how the transaction works - the
 * questions a search snippet actually has to answer.
 */
export function buildProductDescription({
  name,
  category,
  formattedPrice,
  storeName,
  sellerDescription,
}: ProductMetaInput): string {
  const store = storeName || SITE_NAME
  // "preloved other" is not a phrase anyone would write; fall back to the
  // generic term when the category carries no meaning.
  const raw = (category || '').toLowerCase()
  const term = !raw || raw === 'other' || raw === 'others' ? 'thrift' : raw
  const seller = cleanSellerText(sellerDescription)

  const facts =
    `Preloved ${term} from ${store}, ${formattedPrice}. ` +
    `eSewa or cash on delivery, NCM delivery across Nepal.`

  if (seller.length >= MIN_USABLE_SELLER_TEXT) {
    const opener = seller.endsWith('.') ? seller : `${seller}.`
    const combined = `${opener} ${facts}`
    if (combined.length <= DESCRIPTION_MAX) return combined
    // Give the facts priority; the seller's line yields the remainder.
    const openerBudget = DESCRIPTION_MAX - facts.length - 1
    if (openerBudget >= MIN_USABLE_SELLER_TEXT) {
      return `${truncateWords(seller, openerBudget)} ${facts}`
    }
    return truncateWords(combined, DESCRIPTION_MAX)
  }

  // No usable seller text. Build up from the shortest form that still answers
  // what, how much, from whom and how it ships, and only add the extra clause
  // when it fits - so the snippet never ends mid-phrase.
  const base = `Buy ${name} - preloved ${term} for ${formattedPrice} from ${store} on ${SITE_NAME}.`
  const withShipping = `${base} eSewa or cash on delivery, NCM delivery across Nepal.`
  const withCondition = `${base} Photographed as it is, condition noted. eSewa or cash on delivery, NCM delivery across Nepal.`

  if (withCondition.length <= DESCRIPTION_MAX) return withCondition
  if (withShipping.length <= DESCRIPTION_MAX) return withShipping
  return truncateWords(base, DESCRIPTION_MAX)
}

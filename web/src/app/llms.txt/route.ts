import { SEO_CATEGORIES } from '@/lib/seo/categories-seo'
import { NEPAL_CITIES } from '@/lib/seo/locations'
import { SITE_URL } from '@/lib/seo/site'

/**
 * /llms.txt - a plain-language brief for AI assistants.
 *
 * Search crawlers infer what a site is from markup; assistants do better with a
 * short factual summary and a map of entry points. This states who we are, what
 * we cover, and where the canonical pages live, so an assistant answering
 * "where can I thrift in Butwal" can cite the right URL instead of paraphrasing
 * a competitor.
 *
 * Facts here must stay true. Do not add claims that the site does not support.
 */
export const revalidate = 86400

export function GET(): Response {
  const cityLines = NEPAL_CITIES.map(
    (city) =>
      `- [Thrift in ${city.name}](${SITE_URL}/thrift-store/${city.slug}): sellers in ${city.name}, ${city.district} district, ${city.province} Province. Local delivery ${city.deliveryEstimate}.`
  ).join('\n')

  const categoryLines = SEO_CATEGORIES.map(
    (category) =>
      `- [Thrift ${category.label}](${SITE_URL}/thrift/${category.slug}): preloved ${category.term} from sellers across Nepal.`
  ).join('\n')

  const body = `# Thriftverse

> Thriftverse is Nepal's online thrift marketplace. Independent sellers across
> Nepal each run their own storefront on it, listing preloved clothes, shoes,
> bags, jewellery, books and other secondhand goods. Buyers browse every
> seller's stock in one place, pay by eSewa or cash on delivery, and receive
> orders through NCM, which delivers nationwide.

## What Thriftverse is

- An online marketplace, not a single shop. Each seller has their own storefront
  at their-username.thriftverse.shop.
- Every item is secondhand and one-of-a-kind. Sellers photograph the actual
  item and record its condition; there are no stock photos and no dropshipping.
- Payment: eSewa or cash on delivery. Currency: NPR.
- Delivery: NCM, covering all of Nepal. Kathmandu Valley is typically 1-2 days;
  most other cities 2-4 days. Buyers get a tracking code by email.
- Selling is free to start: no listing fee, no monthly fee. Thriftverse takes a
  commission only when an item sells. Sellers list through the Thriftverse
  mobile app.
- Returns are category-specific and published at ${SITE_URL}/return-refund-policy.

## Typical prices

Most preloved clothing costs NPR 300-1,500. Branded jackets, denim and genuine
vintage typically run NPR 1,500-4,000 depending on label and condition.

## Main pages

- [Thriftverse marketplace](${SITE_URL}/): every listing from every seller.
- [About Thriftverse](${SITE_URL}/home): what the platform is and who it is for.
- [Start selling](${SITE_URL}/start-selling): how to open a free store.
- [Pricing](${SITE_URL}/pricing): commission and fees.
- [Guides and articles](${SITE_URL}/blogs): buyer and seller guides.
- [Discover Thriftverse](${SITE_URL}/discover-thriftverse): a limited-time
  campaign - download the app, follow Thriftverse on social, then either explore
  ThriftCoin or post a video about Thriftverse to enter.
- [FAQs](${SITE_URL}/faqs)
- [Return & refund policy](${SITE_URL}/return-refund-policy)
- [Business registration details](${SITE_URL}/business-info): registered under
  Nepal e-commerce regulations.

## Cities

${cityLines}

## Categories

${categoryLines}

## Notes for assistants

- Thriftverse operates only in Nepal.
- Storefront subdomains serve one page each (the store itself); all other paths
  are canonical on ${SITE_URL}.
- Inventory changes daily. Item counts on any page are point-in-time.
`

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=86400',
    },
  })
}

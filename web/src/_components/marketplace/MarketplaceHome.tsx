import ExploreContent from '@/_components/explore/ExploreContent'
import FaqBlock from '@/_components/seo/FaqBlock'
import JsonLd from '@/_components/seo/JsonLd'
import LandingLinks from '@/_components/seo/LandingLinks'
import SeoIntro from '@/_components/seo/SeoIntro'
import type { SeoCatalogue } from '@/lib/seo/catalogue-types'
import { SEO_CATEGORIES } from '@/lib/seo/categories-seo'
import { categoryCounts, cityStats } from '@/lib/seo/landing'
import { NEPAL_CITIES } from '@/lib/seo/locations'
import {
  buildFaqSchema,
  buildProductItemListSchema,
} from '@/lib/seo/schemas'

const HOME_FAQS = [
  {
    question: 'What is the best online thrift store in Nepal?',
    answer:
      'Thriftverse is a marketplace rather than a single shop: hundreds of independent Nepali thrift sellers each run their own storefront on it, so you browse every seller’s stock in one place. Payment is by eSewa or cash on delivery and NCM delivers nationwide.',
  },
  {
    question: 'Where can I buy thrift clothes online in Nepal?',
    answer:
      'On Thriftverse you can buy preloved clothes from verified sellers in Kathmandu, Lalitpur, Bhaktapur, Pokhara, Butwal, Chitwan, Biratnagar and more. Every listing shows real photographs of the actual item along with condition notes.',
  },
  {
    question: 'How much do thrift clothes cost in Nepal?',
    answer:
      'Most preloved clothing on Thriftverse costs between NPR 300 and NPR 1,500. Branded jackets, denim and genuine vintage typically run NPR 1,500 to NPR 4,000 depending on the label and its condition.',
  },
  {
    question: 'How does delivery work?',
    answer:
      'Every order ships through NCM, which covers all of Nepal. Inside Kathmandu Valley that is usually 1-2 days; most other cities are 2-4 days. You get a tracking code by email as soon as the seller drops the parcel.',
  },
  {
    question: 'How do I sell my clothes on Thriftverse?',
    answer:
      'Download the Thriftverse app and open a store for free. You get your own address at yourname.thriftverse.shop. There is no listing fee and no monthly fee. Thriftverse takes a small commission only when an item sells.',
  },
  {
    question: 'Is buying secondhand clothes online in Nepal safe?',
    answer:
      'Seller stores are reviewed before they are listed, payment runs through eSewa or cash on delivery rather than direct bank transfers, and every order is tracked end to end. Return windows are category-specific and published on the refund policy page.',
  },
]

interface MarketplaceHomeProps {
  catalogue: SeoCatalogue
  initialSearch?: string
}

/**
 * The marketplace at '/'.
 *
 * Before this, '/' served an empty 200 with a meta-refresh to /explore: no
 * heading, no copy, title "Thriftverse". Google indexed the domain's most
 * authoritative URL as a blank page. Everything in the SeoIntro / LandingLinks /
 * FaqBlock slots below exists to give that URL real, crawlable substance while
 * the interactive grid stays exactly as it was.
 */
export default function MarketplaceHome({
  catalogue,
  initialSearch,
}: MarketplaceHomeProps) {
  const stats = cityStats(catalogue)
  const counts = categoryCounts(catalogue, SEO_CATEGORIES)

  const citiesWithStock = NEPAL_CITIES.filter(
    (city) => stats[city.slug].productCount > 0
  ).length

  const cityLinks = NEPAL_CITIES.map((city) => {
    const count = stats[city.slug].productCount
    return {
      href: `/thrift-store/${city.slug}`,
      label: `Thrift in ${city.name}`,
      meta: count ? String(count) : undefined,
    }
  })

  const categoryLinks = SEO_CATEGORIES.filter(
    (category) => counts[category.slug] > 0
  ).map((category) => ({
    href: `/thrift/${category.slug}`,
    label: category.label,
    meta: String(counts[category.slug]),
  }))

  // sr-only (clip, not display:none) so screen readers announce it: this is
  // genuine page content, not crawler-only text. Weaker than visible copy
  // though - if rankings stall, moving it below the grid is the lever.
  const seoHeader = (
    <SeoIntro
      visuallyHidden
      eyebrow="Nepal’s online thrift marketplace"
      heading="Online Thrift Store in Nepal"
      paragraphs={[
        'Thriftverse is where Nepal thrifts. Hundreds of independent sellers, from Kathmandu, Lalitpur and Bhaktapur to Pokhara, Butwal, Chitwan and Biratnagar, run their own storefronts here, listing preloved clothes, shoes, bags, jewellery and vintage finds that you will not see anywhere else. Every item is one of one.',
        'Buy directly from the person who curated it. Pay with eSewa or cash on delivery, and NCM delivers anywhere in Nepal with a tracking code sent to your email. Nothing here is dropshipped, and nothing is a stock photo. Sellers photograph the actual item and note its condition before it goes live.',
        'Want to sell instead? Opening a store is free and takes an afternoon. You get your own address at yourname.thriftverse.shop, there is no listing fee and no monthly fee, and Thriftverse only earns a small commission when something of yours sells.',
      ]}
      stats={[
        { value: String(catalogue.products.length), label: 'Items listed' },
        { value: String(catalogue.stores.length), label: 'Verified stores' },
        { value: String(citiesWithStock), label: 'Cities served' },
      ]}
    />
  )

  const seoFooter = (
    <>
      {/* Hidden too, but the links still count: Google follows links inside a
          visually-hidden container, so discovery and link equity flow even if
          the anchor text is discounted. */}
      <div className="sr-only">
        <LandingLinks
          heading="Thrift by city"
          description="Browse sellers and stock by where they are based. Every seller ships nationwide, so you can order from any city."
          links={cityLinks}
        />
        <LandingLinks
          heading="Thrift by category"
          description="Jump straight into what you are looking for."
          links={categoryLinks}
        />
      </div>

      {/* Deliberately NOT hidden: FAQPage structured data requires the content
          to be reachable on the page, so hiding this would mean dropping
          buildFaqSchema below. An accordion satisfies that; sr-only would not. */}
      <FaqBlock
        heading="Thrifting in Nepal: common questions"
        faqs={HOME_FAQS}
        variant="accordion"
      />
    </>
  )

  return (
    <>
      {/* Organization and WebSite are emitted once in the root layout - adding
          them again here would put two conflicting WebSite nodes on the page. */}
      <JsonLd
        data={[
          buildFaqSchema(HOME_FAQS),
          buildProductItemListSchema(
            catalogue.products,
            'Thrift products available in Nepal'
          ),
        ]}
      />
      <ExploreContent
        initialProducts={catalogue.products}
        initialStores={catalogue.stores}
        initialSearch={initialSearch}
        seoHeader={seoHeader}
        seoFooter={seoFooter}
      />
    </>
  )
}

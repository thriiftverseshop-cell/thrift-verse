// Category slug definitions behind /thrift/[category].
//
// `products.category` is free text matched against `categories.name`, and the
// categories table carries retired duplicates alongside their replacements
// ("Accessories" and "Jewelry" were folded into "Accessories & Jewelry",
// "Home & Decor" into "Home & Garden"). Legacy products still carry the retired
// names, so each SEO slug maps to a LIST of database names rather than one.
//
// "Other" is intentionally absent - there is no search intent to target.

export interface SeoCategory {
  slug: string
  /** Display label used in headings and breadcrumbs. */
  label: string
  /** Noun used inside title/description templates. */
  term: string
  /** Every `products.category` value that belongs to this slug. */
  dbNames: string[]
  intro: string[]
  faqs: Array<{ question: string; answer: string }>
}

export const SEO_CATEGORIES: SeoCategory[] = [
  {
    slug: 'clothing',
    label: 'Clothing',
    term: 'clothes',
    dbNames: ['Clothing'],
    intro: [
      'Preloved clothing is the heart of thrifting in Nepal, and it is by far the biggest category on Thriftverse. Tops, dresses, denim, jackets, kurtas, hoodies and outerwear come from independent sellers across Kathmandu, Pokhara, Butwal and beyond. Most of it is one-of-a-kind, and all of it is cheaper than buying new.',
      'Every listing shows real photographs of the actual item, a condition note, and whatever measurements the seller recorded. Nothing here is a stock photo. If something fits and you like it, it is the only one. Thrift moves fast.',
    ],
    faqs: [
      {
        question: 'How much do thrift clothes cost in Nepal?',
        answer:
          'Most preloved clothing on Thriftverse sits between NPR 300 and NPR 1,500. Branded jackets, denim and genuine vintage typically run NPR 1,500 to NPR 4,000 depending on label and condition.',
      },
      {
        question: 'Are thrift clothes in Nepal washed before sale?',
        answer:
          'Sellers are expected to clean items before listing and to disclose any flaws in the condition notes. We still recommend washing anything secondhand before first wear.',
      },
      {
        question: 'Can I return thrift clothing if it does not fit?',
        answer:
          'Return windows are category-specific and published on the refund policy page. Because most thrift pieces are one-of-a-kind, check the measurements on the listing before ordering.',
      },
    ],
  },
  {
    slug: 'shoes',
    label: 'Shoes',
    term: 'shoes',
    dbNames: ['Shoes'],
    intro: [
      'Secondhand sneakers, boots, heels and sandals from thrift sellers across Nepal. Footwear is where thrifting pays off hardest. Branded shoes that would cost five figures new regularly turn up here for a fraction of that.',
      'Sizing and wear are the two things that matter with preloved shoes, so sellers list the size and describe sole and upper condition on every pair. Read those notes before you order.',
    ],
    faqs: [
      {
        question: 'Can I buy secondhand branded shoes in Nepal?',
        answer:
          'Yes. Thriftverse sellers regularly list preloved sneakers and boots from major brands. Each listing includes size, condition notes and photographs of actual wear.',
      },
      {
        question: 'How do I check shoe sizing when buying thrift online?',
        answer:
          'Sellers list the size marked on the shoe. Because sizing varies between brands, message the seller through the app if you need an inner-sole measurement before ordering.',
      },
    ],
  },
  {
    slug: 'accessories',
    label: 'Accessories & Jewelry',
    term: 'accessories and jewellery',
    dbNames: ['Accessories & Jewelry', 'Accessories', 'Jewelry'],
    intro: [
      'Preloved accessories and jewellery from independent sellers across Nepal: belts, scarves, watches, sunglasses, earrings, necklaces and rings. This is the category where thrifting turns up the most genuinely unusual pieces, because accessories survive decades of wear in a way clothing does not.',
      'Every item is photographed as it actually is, with condition disclosed. Vintage and handmade pieces sit alongside branded items.',
    ],
    faqs: [
      {
        question: 'Is secondhand jewellery worth buying in Nepal?',
        answer:
          'For fashion and vintage jewellery, yes. It is usually a fraction of retail and much of it is no longer produced. Sellers disclose material and condition on each listing.',
      },
      {
        question: 'Can I find vintage accessories in Nepal?',
        answer:
          'Regularly. Accessories outlast clothing, so this category carries a higher proportion of genuinely old pieces than any other on Thriftverse.',
      },
    ],
  },
  {
    slug: 'bags',
    label: 'Bags',
    term: 'bags',
    dbNames: ['Bags'],
    intro: [
      'Secondhand handbags, backpacks, totes, slings and travel bags from thrift sellers across Nepal. Bags hold their structure far better than clothing, which makes them one of the safest things to buy preloved.',
      'Sellers photograph interiors, hardware and any wear before listing, so you can judge condition properly before ordering.',
    ],
    faqs: [
      {
        question: 'Where can I buy secondhand bags in Nepal?',
        answer:
          'Thriftverse lists preloved bags from independent sellers nationwide, with eSewa or cash-on-delivery payment and NCM shipping to any address in Nepal.',
      },
    ],
  },
  {
    slug: 'books',
    label: 'Books',
    term: 'books',
    dbNames: ['Books'],
    intro: [
      'Used books from sellers across Nepal: fiction, textbooks, non-fiction and the kind of out-of-print titles that never reach Nepali bookshops new. Secondhand books are the oldest form of thrifting there is, and the economics have never stopped making sense.',
      'Each listing shows the actual copy, with any highlighting, spine wear or missing pages noted.',
    ],
    faqs: [
      {
        question: 'Where can I buy secondhand books online in Nepal?',
        answer:
          'Thriftverse sellers list used books nationwide with NCM delivery, so you are not limited to bookshops in your own city.',
      },
      {
        question: 'Can I find secondhand textbooks in Nepal?',
        answer:
          'Yes. Academic and school textbooks turn up regularly, usually at a large discount to new copies. Availability changes constantly, so check back.',
      },
    ],
  },
  {
    slug: 'beauty-health',
    label: 'Beauty & Health',
    term: 'beauty and health items',
    dbNames: ['Beauty & Health'],
    intro: [
      'Preloved and surplus beauty and personal-care items from sellers across Nepal: tools, devices, unopened products and lightly used items sold on rather than thrown away.',
      'Hygiene matters here more than in any other category, so sellers are required to state clearly whether an item is sealed, unused or gently used.',
    ],
    faqs: [
      {
        question: 'Is it safe to buy secondhand beauty products?',
        answer:
          'Stick to sealed, unopened products and to tools and devices that can be sanitised. Every Thriftverse listing states whether an item is sealed, unused or used.',
      },
    ],
  },
  {
    slug: 'electronics',
    label: 'Electronics',
    term: 'electronics',
    dbNames: ['Electronics'],
    intro: [
      'Used electronics from sellers across Nepal: phones, headphones, cameras, accessories and small gadgets. Buying preloved electronics keeps working hardware out of landfill and costs far less than new.',
      'Sellers describe working condition and included accessories on each listing. Check those notes carefully before ordering.',
    ],
    faqs: [
      {
        question: 'Where can I buy used electronics in Nepal?',
        answer:
          'Thriftverse sellers list preloved electronics with condition notes and photographs, payable by eSewa or cash on delivery and shipped nationwide by NCM.',
      },
    ],
  },
  {
    slug: 'home-garden',
    label: 'Home & Garden',
    term: 'home and garden items',
    dbNames: ['Home & Garden', 'Home & Decor'],
    intro: [
      'Secondhand homeware, decor, kitchen items and garden pieces from sellers across Nepal. Preloved decor is how you furnish a room with things nobody else has, at a fraction of the price of new.',
      'Condition and dimensions are listed on each item, and larger pieces ship through NCM like everything else.',
    ],
    faqs: [
      {
        question: 'Can I buy secondhand home decor in Nepal?',
        answer:
          'Yes. Thriftverse sellers list preloved homeware and decor nationwide, with NCM delivery to any address in Nepal.',
      },
    ],
  },
  {
    slug: 'furniture',
    label: 'Furniture',
    term: 'furniture',
    dbNames: ['Furniture'],
    intro: [
      'Used furniture from sellers across Nepal. Secondhand furniture is where thrifting saves the most money and the most material. A solid piece outlasts several cheap new ones.',
      'Dimensions and condition are listed on each item. Check delivery arrangements with the seller for anything large.',
    ],
    faqs: [
      {
        question: 'How is secondhand furniture delivered in Nepal?',
        answer:
          'Smaller pieces ship through NCM like any other order. For larger items, confirm delivery arrangements with the seller before ordering.',
      },
    ],
  },
  {
    slug: 'toys',
    label: 'Toys',
    term: 'toys',
    dbNames: ['Toys'],
    intro: [
      'Preloved toys and games from sellers across Nepal. Children outgrow toys long before the toys wear out, which makes this one of the most obviously sensible things to buy secondhand.',
      'Sellers note condition and whether all pieces are present.',
    ],
    faqs: [
      {
        question: 'Where can I buy secondhand toys in Nepal?',
        answer:
          'Thriftverse sellers list preloved toys and games nationwide with NCM delivery and eSewa or cash-on-delivery payment.',
      },
    ],
  },
  {
    slug: 'sports',
    label: 'Sports',
    term: 'sports gear',
    dbNames: ['Sports'],
    intro: [
      'Used sports and outdoor gear from sellers across Nepal: equipment, kit and trekking-adjacent pieces that hold value far better secondhand than they lose it.',
      'Pokhara and Kathmandu sellers in particular list outdoor gear that passed through Nepal’s trekking routes.',
    ],
    faqs: [
      {
        question: 'Can I buy secondhand trekking gear in Nepal?',
        answer:
          'Often, yes, especially from Pokhara and Kathmandu sellers. Check this category and Clothing for jackets and fleeces.',
      },
    ],
  },
  {
    slug: 'automotive',
    label: 'Automotive',
    term: 'automotive items',
    dbNames: ['Automotive'],
    intro: [
      'Used automotive parts and accessories from sellers across Nepal.',
      'Sellers list compatibility and condition on each item. Confirm fitment with the seller before ordering.',
    ],
    faqs: [
      {
        question: 'Where can I buy used automotive parts in Nepal?',
        answer:
          'Thriftverse sellers list preloved automotive parts and accessories with NCM delivery nationwide. Confirm fitment with the seller before you order.',
      },
    ],
  },
]

export const CATEGORY_SLUGS = SEO_CATEGORIES.map((c) => c.slug)

const CATEGORY_BY_SLUG = new Map(SEO_CATEGORIES.map((c) => [c.slug, c]))

export function getSeoCategoryBySlug(slug: string): SeoCategory | undefined {
  return CATEGORY_BY_SLUG.get(slug.toLowerCase())
}

/** Reverse lookup: a raw `products.category` value -> its SEO slug. */
const SLUG_BY_DB_NAME = new Map<string, string>(
  SEO_CATEGORIES.flatMap((c) =>
    c.dbNames.map((name) => [name.toLowerCase(), c.slug] as [string, string])
  )
)

export function getCategorySlugForDbName(
  dbName: string | null | undefined
): string | null {
  if (!dbName) return null
  return SLUG_BY_DB_NAME.get(dbName.toLowerCase()) ?? null
}

/** True when a product's raw category belongs to the given SEO slug. */
export function productMatchesCategory(
  productCategory: string | null | undefined,
  category: SeoCategory
): boolean {
  if (!productCategory) return false
  const value = productCategory.toLowerCase()
  return category.dbNames.some((name) => name.toLowerCase() === value)
}

import { productBrandName } from '@/lib/brands'
import { Product, ProductWithStore } from '@/types/database'
import { getStorefrontUrl } from '@/utils/domainHelpers'
import type { CatalogueStore } from './catalogue-types'
import type { NepalCity } from './locations'
import {
  absoluteUrl,
  SITE_ADDRESS,
  SITE_DESCRIPTION,
  SITE_EMAIL,
  SITE_LOGO,
  SITE_NAME,
  SITE_PHONES,
  SITE_SAME_AS,
  SITE_URL,
} from './site'

/** Cap on how many items a listing page advertises in its ItemList. */
const ITEM_LIST_LIMIT = 30

// All builders return plain JSON-serializable objects shaped for schema.org.
// Pages compose them via <JsonLd data={[...]} /> from _components/seo/JsonLd.
//
// Rule: never emit a field we cannot back with real data. Fabricated ratings or
// invented return windows are structured-data spam and risk a manual action.

type JsonLdObject = Record<string, unknown>

/**
 * Organization schema - declares the brand entity to Google.
 * Place once at the root layout. `sameAs` ties the brand to its off-site proof,
 * which is how both Google and AI assistants resolve "Thriftverse" to us.
 */
export function buildOrganizationSchema(opts?: {
  sameAs?: string[]
}): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${SITE_URL}/#organization`,
    name: SITE_NAME,
    url: SITE_URL,
    logo: SITE_LOGO,
    description: SITE_DESCRIPTION,
    sameAs: opts?.sameAs ?? SITE_SAME_AS,
    // The registered address and a reachable contact point. Both were already
    // published on /business-info and /contact; emitting them here is what
    // makes them verifiable to a machine rather than only to a reader.
    address: {
      '@type': 'PostalAddress',
      ...SITE_ADDRESS,
    },
    // One entry per line. schema.org accepts an array here, and listing both
    // means a knowledge panel or an assistant reading this can offer either.
    contactPoint: SITE_PHONES.map((telephone, index) => ({
      '@type': 'ContactPoint',
      contactType: 'customer support',
      telephone,
      // The email belongs to the primary line only; repeating it would imply
      // two separate inboxes.
      ...(index === 0 ? { email: SITE_EMAIL } : {}),
      areaServed: 'NP',
      availableLanguage: ['en', 'ne'],
    })),
    areaServed: {
      '@type': 'Country',
      name: 'Nepal',
    },
    knowsAbout: [
      'thrift shopping',
      'preloved fashion',
      'secondhand clothing',
      'vintage clothing',
      'sustainable fashion',
    ],
  }
}

/**
 * WebSite schema with SearchAction - unlocks the sitelinks search box in SERP.
 * The `urlTemplate` must hit a route that accepts `?q=` (the marketplace at /shop).
 */
export function buildWebsiteSchema(): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    name: SITE_NAME,
    url: SITE_URL,
    inLanguage: 'en-NP',
    publisher: { '@id': `${SITE_URL}/#organization` },
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${SITE_URL}/shop?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  }
}

/**
 * Product schema - drives Google Shopping eligibility and rich product snippets.
 * Pass the canonical product URL (always main domain) plus the resolved store URL.
 *
 * `priceValidUntil`, `shippingDetails` and `hasMerchantReturnPolicy` are the
 * three fields Google flags as recommended-but-missing on merchant listings.
 * Ratings are only emitted when real review data is supplied.
 */
export function buildProductSchema(
  product: Product | ProductWithStore,
  opts: {
    productUrl: string
    storeUrl?: string
    images?: string[]
    isOutOfStock: boolean
    currency: string
    /** ISO date string; offers without one are treated as stale by Google. */
    priceValidUntil?: string
    /** Days allowed for return on this product's category, if any. */
    returnWindowDays?: number
    rating?: { value: number; count: number }
  }
): JsonLdObject {
  const store = 'store' in product && product.store ? product.store : null
  const productBrand = productBrandName(product, { legacyKeys: false })
  const images =
    opts.images && opts.images.length > 0
      ? opts.images
      : [product.cover_image].filter(Boolean)

  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    description:
      product.description ||
      `${product.title} available at ${store?.name || SITE_NAME}.`,
    image: images,
    sku: product.id,
    category: product.category,
    itemCondition: 'https://schema.org/UsedCondition',
    // The listing's own brand (app migration 075, else the seller's old
    // free-text answer); the store's name when it has none.
    brand: productBrand || store?.name
      ? {
          '@type': 'Brand',
          name: productBrand || store?.name,
        }
      : undefined,
    aggregateRating: opts.rating
      ? {
          '@type': 'AggregateRating',
          ratingValue: opts.rating.value,
          reviewCount: opts.rating.count,
        }
      : undefined,
    offers: {
      '@type': 'Offer',
      url: opts.productUrl,
      priceCurrency: opts.currency,
      price: product.price,
      priceValidUntil: opts.priceValidUntil,
      availability: opts.isOutOfStock
        ? 'https://schema.org/OutOfStock'
        : 'https://schema.org/InStock',
      itemCondition: 'https://schema.org/UsedCondition',
      shippingDetails: {
        '@type': 'OfferShippingDetails',
        shippingDestination: {
          '@type': 'DefinedRegion',
          addressCountry: 'NP',
        },
        deliveryTime: {
          '@type': 'ShippingDeliveryTime',
          handlingTime: {
            '@type': 'QuantitativeValue',
            minValue: 1,
            maxValue: 2,
            unitCode: 'DAY',
          },
          transitTime: {
            '@type': 'QuantitativeValue',
            minValue: 1,
            maxValue: 5,
            unitCode: 'DAY',
          },
        },
      },
      hasMerchantReturnPolicy:
        opts.returnWindowDays && opts.returnWindowDays > 0
          ? {
              '@type': 'MerchantReturnPolicy',
              applicableCountry: 'NP',
              returnPolicyCategory:
                'https://schema.org/MerchantReturnFiniteReturnWindow',
              merchantReturnDays: opts.returnWindowDays,
              returnMethod: 'https://schema.org/ReturnByMail',
              returnFees: 'https://schema.org/FreeReturn',
            }
          : {
              '@type': 'MerchantReturnPolicy',
              applicableCountry: 'NP',
              returnPolicyCategory:
                'https://schema.org/MerchantReturnNotPermitted',
            },
      seller:
        store?.name && opts.storeUrl
          ? {
              '@type': 'Organization',
              name: store.name,
              url: opts.storeUrl,
            }
          : { '@id': `${SITE_URL}/#organization` },
    },
  }
}

/**
 * Store schema - each subdomain becomes its own rankable brand entity.
 */
export function buildStoreSchema(profile: CatalogueStore): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@type': 'Store',
    name: profile.name,
    alternateName: profile.store_username
      ? `@${profile.store_username}`
      : undefined,
    url: profile.store_username
      ? getStorefrontUrl(profile.store_username)
      : SITE_URL,
    description:
      profile.bio ||
      `${profile.name} - independent thrift store on ${SITE_NAME} offering curated preloved fashion and secondhand finds.`,
    image: profile.profile_image || undefined,
    address: profile.address
      ? {
          '@type': 'PostalAddress',
          addressLocality: profile.address,
          addressCountry: 'NP',
        }
      : undefined,
    parentOrganization: { '@id': `${SITE_URL}/#organization` },
  }
}

/** One trail per page, consumed by both the schema and the visible breadcrumb. */
export interface Crumb {
  name: string
  /** Site-relative path; absolutised for the schema, used as-is for the link. */
  path: string
}

/**
 * BreadcrumbList - Google replaces the URL in SERPs with the breadcrumb trail.
 * Pass items in order from root to leaf; positions are auto-assigned.
 */
export function buildBreadcrumbSchema(items: Crumb[]): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  }
}

/**
 * FAQPage - the single highest-leverage schema for answer engines. Both Google's
 * featured snippets and LLM retrieval pull directly from these pairs.
 */
export function buildFaqSchema(
  faqs: Array<{ question: string; answer: string }>
): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  }
}

/**
 * ItemList - tells crawlers that a listing page is a real collection, and which
 * items are on it, without duplicating Product schema. Capped at
 * ITEM_LIST_LIMIT so a large category page does not ship a huge JSON-LD blob.
 */
export function buildProductItemListSchema(
  products: Array<Pick<Product, 'id' | 'title' | 'cover_image'>>,
  name: string
): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name,
    numberOfItems: Math.min(products.length, ITEM_LIST_LIMIT),
    itemListElement: products
      .slice(0, ITEM_LIST_LIMIT)
      .map((product, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: product.title,
        url: absoluteUrl(`/product/${product.id}`),
        image: product.cover_image || undefined,
      })),
  }
}

/**
 * CollectionPage - the wrapper type for category, city, and combo pages.
 */
export function buildCollectionPageSchema(opts: {
  name: string
  description: string
  path: string
}): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: opts.name,
    description: opts.description,
    url: absoluteUrl(opts.path),
    inLanguage: 'en-NP',
    isPartOf: { '@id': `${SITE_URL}/#website` },
    publisher: { '@id': `${SITE_URL}/#organization` },
  }
}

/**
 * LocalBusiness for a city page. We have no physical storefront per city, so
 * this describes Thriftverse as an online business *serving* that city - the
 * strongest local signal available without a street address.
 */
export function buildCityBusinessSchema(
  city: NepalCity,
  opts: { path: string }
): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@type': 'OnlineStore',
    name: `${SITE_NAME} - Thrift Store in ${city.name}`,
    url: absoluteUrl(opts.path),
    image: SITE_LOGO,
    description: `Buy and sell preloved clothes, shoes, bags and accessories from independent thrift sellers in ${city.name}, ${city.district}, Nepal.`,
    parentOrganization: { '@id': `${SITE_URL}/#organization` },
    areaServed: [
      {
        '@type': 'City',
        name: city.name,
        containedInPlace: {
          '@type': 'AdministrativeArea',
          name: `${city.district}, ${city.province} Province, Nepal`,
        },
      },
    ],
    geo: {
      '@type': 'GeoCoordinates',
      latitude: city.geo.lat,
      longitude: city.geo.lng,
    },
    address: {
      '@type': 'PostalAddress',
      addressLocality: city.name,
      addressRegion: city.province,
      addressCountry: 'NP',
    },
    currenciesAccepted: 'NPR',
    paymentAccepted: 'eSewa, Cash on Delivery',
  }
}

/**
 * BlogPosting - required for article rich results and for AI assistants to
 * attribute a guide back to us rather than paraphrasing it anonymously.
 */
export function buildBlogPostingSchema(opts: {
  title: string
  description: string
  url: string
  datePublished: string
  dateModified?: string
  author?: string
  /** Absolute URLs, cover first. Google picks from several when it has them. */
  images?: string[]
}): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: opts.title,
    description: opts.description,
    url: opts.url,
    mainEntityOfPage: { '@type': 'WebPage', '@id': opts.url },
    datePublished: opts.datePublished,
    dateModified: opts.dateModified || opts.datePublished,
    image: opts.images?.length ? opts.images : SITE_LOGO,
    inLanguage: 'en-NP',
    author: {
      '@type': 'Organization',
      name: opts.author || SITE_NAME,
      url: SITE_URL,
    },
    publisher: { '@id': `${SITE_URL}/#organization` },
  }
}

/**
 * HowTo schema for sequential instructional pages.
 *
 * Google renders HowTo as a step-by-step rich result and AI assistants lift it
 * directly when asked "how do I ...". /seller-guide was 698 words of numbered
 * instructions carrying no markup at all, so none of that was reachable.
 *
 * Each step needs a `url` with a fragment so a result can deep-link into the
 * individual step; the caller is responsible for rendering matching ids.
 */
export function buildHowToSchema(opts: {
  name: string
  description: string
  path: string
  steps: { name: string; text: string; anchor: string }[]
  totalTime?: string
}): JsonLdObject {
  const url = absoluteUrl(opts.path)
  return {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: opts.name,
    description: opts.description,
    url,
    inLanguage: 'en-NP',
    ...(opts.totalTime ? { totalTime: opts.totalTime } : {}),
    step: opts.steps.map((step, index) => ({
      '@type': 'HowToStep',
      position: index + 1,
      name: step.name,
      text: step.text,
      url: `${url}#${step.anchor}`,
    })),
  }
}

import { getLiveCampaignSlugs } from '@/actions/campaign-page'
import { getSeoCatalogue } from '@/actions/catalogue'
import { getAllBlogs } from '@/lib/blogs-data'
import { SEO_CATEGORIES } from '@/lib/seo/categories-seo'
import { productsInCategory, productsInCity } from '@/lib/seo/landing'
import { NEPAL_CITIES } from '@/lib/seo/locations'
import { absoluteUrl, SITE_URL } from '@/lib/seo/site'
import {
  isCategoryIndexable,
  isCityIndexable,
  isComboIndexable,
} from '@/lib/seo/thresholds'
import { getStorefrontUrl } from '@/utils/domainHelpers'
import type { MetadataRoute } from 'next'

// Crawlers re-fetch on their own schedule, well below hourly.
export const revalidate = 21600

/**
 * Only indexable pages belong here. Routes disallowed in robots.ts, and the
 * generated landing pages below their inventory threshold, are omitted so the
 * sitemap never advertises a URL we are asking Google to skip - a contradiction
 * Search Console reports as a coverage error.
 */
const STATIC_ROUTES: MetadataRoute.Sitemap = [
  { url: SITE_URL, changeFrequency: 'hourly', priority: 1.0 },
  { url: absoluteUrl('/shop'), changeFrequency: 'hourly', priority: 0.9 },
  { url: absoluteUrl('/watch'), changeFrequency: 'daily', priority: 0.7 },
  { url: absoluteUrl('/home'), changeFrequency: 'weekly', priority: 0.7 },
  { url: absoluteUrl('/blogs'), changeFrequency: 'weekly', priority: 0.7 },
  { url: absoluteUrl('/start-selling'), changeFrequency: 'monthly', priority: 0.6 },
  { url: absoluteUrl('/pricing'), changeFrequency: 'monthly', priority: 0.6 },
  { url: absoluteUrl('/faqs'), changeFrequency: 'monthly', priority: 0.6 },
  { url: absoluteUrl('/help'), changeFrequency: 'monthly', priority: 0.5 },
  { url: absoluteUrl('/seller-guide'), changeFrequency: 'monthly', priority: 0.5 },
  { url: absoluteUrl('/success-stories'), changeFrequency: 'monthly', priority: 0.5 },
  { url: absoluteUrl('/track-order'), changeFrequency: 'monthly', priority: 0.4 },
  { url: absoluteUrl('/contact'), changeFrequency: 'yearly', priority: 0.4 },
  { url: absoluteUrl('/business-info'), changeFrequency: 'yearly', priority: 0.3 },
  { url: absoluteUrl('/return-refund-policy'), changeFrequency: 'yearly', priority: 0.3 },
  { url: absoluteUrl('/terms'), changeFrequency: 'yearly', priority: 0.2 },
  { url: absoluteUrl('/privacy'), changeFrequency: 'yearly', priority: 0.2 },
  { url: absoluteUrl('/cookies'), changeFrequency: 'yearly', priority: 0.2 },
]

/**
 * Products, stores and landing pages all come from the one catalogue snapshot
 * the landing pages already share, rather than re-querying Supabase for rows it
 * has in hand. A failure returns the static routes rather than an empty
 * document, because Google reads an empty sitemap as "these URLs are gone".
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [
    ...STATIC_ROUTES,
    ...(await blogEntries()),
    ...(await campaignEntries()),
  ]

  try {
    const catalogue = await getSeoCatalogue()
    entries.push(
      ...landingEntries(catalogue),
      ...productEntries(catalogue),
      ...storeEntries(catalogue)
    )
  } catch (error) {
    console.error('Sitemap: catalogue fetch failed', error)
  }

  return entries
}

function toDate(value: string | null | undefined): Date | undefined {
  if (!value) return undefined
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? undefined : date
}

/** Live campaign pages only (app migration 073); [] when none or on failure. */
async function campaignEntries(): Promise<MetadataRoute.Sitemap> {
  const campaigns = await getLiveCampaignSlugs()
  return campaigns.map((campaign) => ({
    url: absoluteUrl(`/campaign/${campaign.slug}`),
    lastModified: toDate(campaign.updatedAt),
    changeFrequency: 'daily',
    priority: 0.8,
  }))
}

/** Published posts from the blogs table. If it can't be read, they're left out this time (the static routes still go out). */
async function blogEntries(): Promise<MetadataRoute.Sitemap> {
  try {
    const posts = await getAllBlogs()
    return posts.map((post) => ({
      url: absoluteUrl(`/blogs/${post.slug}`),
      lastModified: toDate(post.updatedAt ?? post.publishedAt),
      changeFrequency: 'monthly',
      priority: 0.7,
    }))
  } catch {
    return []
  }
}

type Catalogue = Awaited<ReturnType<typeof getSeoCatalogue>>

/** Mirrors each page's own `robots` metadata - see lib/seo/thresholds.ts. */
function landingEntries(catalogue: Catalogue): MetadataRoute.Sitemap {
  const entries: MetadataRoute.Sitemap = []

  for (const category of SEO_CATEGORIES) {
    if (isCategoryIndexable(productsInCategory(catalogue.products, category).length)) {
      entries.push({
        url: absoluteUrl(`/thrift/${category.slug}`),
        changeFrequency: 'daily',
        priority: 0.8,
      })
    }
  }

  for (const city of NEPAL_CITIES) {
    const cityProducts = productsInCity(catalogue, city.slug)
    if (isCityIndexable(cityProducts.length)) {
      entries.push({
        url: absoluteUrl(`/thrift-store/${city.slug}`),
        changeFrequency: 'daily',
        priority: 0.9,
      })
    }

    for (const category of SEO_CATEGORIES) {
      if (isComboIndexable(productsInCategory(cityProducts, category).length)) {
        entries.push({
          url: absoluteUrl(`/thrift-store/${city.slug}/${category.slug}`),
          changeFrequency: 'daily',
          priority: 0.7,
        })
      }
    }
  }

  return entries
}

function productEntries(catalogue: Catalogue): MetadataRoute.Sitemap {
  return catalogue.products.map((product) => ({
    url: absoluteUrl(`/product/${product.id}`),
    lastModified: toDate(product.updated_at),
    changeFrequency: 'daily',
    priority: 0.8,
  }))
}

/**
 * Storefronts live on wildcard subdomains, so these are cross-host entries.
 * Google only honours them if *.thriftverse.shop is verified as a domain
 * property in Search Console alongside www; without that they are dropped.
 */
function storeEntries(catalogue: Catalogue): MetadataRoute.Sitemap {
  return catalogue.stores
    .filter((profile) => profile.store_username)
    .map((profile) => ({
      url: getStorefrontUrl(profile.store_username),
      lastModified: toDate(profile.updated_at),
      changeFrequency: 'daily',
      priority: 0.7,
    }))
}

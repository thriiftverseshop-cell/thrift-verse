import type { Metadata } from 'next'
import { absoluteUrl, SITE_LOCALE, SITE_NAME, SITE_OG_IMAGE } from './site'

interface PageMetadataOptions {
  /** Without the brand suffix; the root layout's title template appends it. */
  title: string
  description: string
  /** Site-relative path, e.g. '/thrift/clothing'. */
  path: string
  keywords?: string[]
  /** Generated pages below their inventory threshold pass false. */
  indexable?: boolean
  type?: 'website' | 'article'
}

/**
 * One canonical + openGraph + twitter block for every page.
 *
 * OG and Twitter titles are not covered by the layout's title template, so the
 * brand suffix is applied here rather than being written out at each call site.
 */
export function buildPageMetadata({
  title,
  description,
  path,
  keywords,
  indexable = true,
  type = 'website',
}: PageMetadataOptions): Metadata {
  const url = absoluteUrl(path)
  const socialTitle = `${title} | ${SITE_NAME}`

  return {
    title,
    description,
    keywords,
    alternates: { canonical: url },
    robots: indexable ? undefined : { index: false, follow: true },
    openGraph: {
      title: socialTitle,
      description,
      url,
      siteName: SITE_NAME,
      type,
      locale: SITE_LOCALE,
      images: [{ url: SITE_OG_IMAGE, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: 'summary_large_image',
      title: socialTitle,
      description,
      images: [SITE_OG_IMAGE],
    },
  }
}

/** Transactional and private routes: reachable, never indexed. */
export const NOINDEX: Metadata['robots'] = { index: false, follow: true }

/**
 * Longest title Google will render before truncating, minus the brand suffix
 * the root layout appends.
 */
export const TITLE_BUDGET = 60 - ` | ${SITE_NAME}`.length

/**
 * Pick the first title that fits the budget, falling back to the last one.
 *
 * Generated titles interpolate a category label, and the labels are not the
 * same length: "Thrift Clothing Nepal | Buy Secondhand Clothing Online" fits,
 * while the same pattern with "Accessories & Jewelry" ran to 102 characters
 * live and was truncated mid-phrase in every result. Callers pass their
 * preferred phrasing first and progressively shorter ones after, so the label
 * that needs the room gets it.
 */
export function fitTitle(candidates: string[]): string {
  const fitting = candidates.find((c) => c.length <= TITLE_BUDGET)
  return fitting ?? candidates[candidates.length - 1]
}

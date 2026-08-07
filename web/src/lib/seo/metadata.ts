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

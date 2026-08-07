import type { Metadata } from 'next'
import { absoluteUrl, SITE_NAME } from './site'

/**
 * Metadata for a route whose page is a client component.
 *
 * A client component cannot export `metadata`, but a segment layout can - so
 * these routes get an `app/<route>/layout.tsx` that re-exports the pass-through
 * component below and calls this. Without it they shipped no title, no
 * description and no canonical at all.
 */
export function segmentMetadata(options: {
  title: string
  description: string
  /** Omit for transactional routes, which are noindex and need no canonical. */
  path?: string
  noindex?: boolean
}): Metadata {
  const { title, description, path, noindex } = options

  return {
    title,
    description,
    ...(path ? { alternates: { canonical: absoluteUrl(path) } } : {}),
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
    ...(path
      ? {
          openGraph: {
            title: `${title} | ${SITE_NAME}`,
            description,
            url: absoluteUrl(path),
            siteName: SITE_NAME,
          },
        }
      : {}),
  }
}

export default function SegmentLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <>{children}</>
}

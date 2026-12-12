// Single source of truth for site-wide SEO constants.
// Every schema builder, sitemap, robots, and metadata file pulls from here so
// updating the brand or canonical URL is a one-line change.
//
// IMPORTANT: `www` is the canonical origin. The apex (thriftverse.shop) 308s to
// www at the platform level, and Search Console is verified on www. Do not
// reintroduce apex literals - import SITE_URL instead.

export const SITE_URL = 'https://www.thriftverse.shop'
export const SITE_NAME = 'Thriftverse'
export const SITE_LOGO = `${SITE_URL}/images/horizontal-logo.png`
export const SITE_OG_IMAGE = `${SITE_URL}/images/cover-image.png`

/** English written for a Nepali audience, priced in NPR, delivered in Nepal. */
export const SITE_LOCALE = 'en_NP'
export const SITE_LANG = 'en-NP'

export const SITE_DESCRIPTION =
  'Nepal’s online thrift marketplace. Buy and sell preloved clothes, shoes, bags, and vintage fashion from independent thrift sellers across Kathmandu, Pokhara, Butwal, and the rest of Nepal.'

/** Absolute URL helper so callers never hand-concatenate the origin. */
export function absoluteUrl(path = '/'): string {
  if (path.startsWith('http')) return path
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`
}

/** Social + app profiles. Feeds Organization.sameAs, which is how Google and
 *  AI assistants tie the brand entity to its off-site proof. */
export const SITE_SAME_AS = [
  'https://www.instagram.com/thriftverse.shop',
  'https://www.tiktok.com/@thriftverse.shop',
  'https://www.facebook.com/profile.php?id=61576514767983',
  'https://www.youtube.com/@thriftverse_shop',
  'https://apps.apple.com/us/app/thriftverse/id6758267809',
  'https://play.google.com/store/apps/details?id=com.thriftverse.app',
]

export const SITE_KEYWORDS = [
  // Generic - broad reach, low ranking odds, but cheap to include
  'thrift',
  'thrifting',
  'thrift store',
  'thrift shop',
  'online thrift',
  'preloved fashion',
  'secondhand shopping',
  'vintage clothing',
  'Thriftverse',
  // Nepal-specific - long-tail terms we can realistically rank for
  'thrift nepal',
  'thrift store nepal',
  'thrift shop nepal',
  'thrifting nepal',
  'online thrift nepal',
  'online thrift store nepal',
  'thrift clothes nepal',
  'preloved fashion nepal',
  'preloved clothes nepal',
  'secondhand clothes nepal',
  'second hand clothes nepal',
  'vintage clothing nepal',
  'sustainable fashion nepal',
  'sell clothes online nepal',
  'buy and sell thrift nepal',
  'thrift marketplace nepal',
  // City-level - the pages under /thrift-store/[city] target these directly
  'thrift kathmandu',
  'thrift store kathmandu',
  'thrift shop kathmandu',
  'thrift butwal',
  'thrift store butwal',
  'thrift in butwal',
  'thrift pokhara',
  'thrift lalitpur',
  'thrift bhaktapur',
  'thrift chitwan',
  'thrift biratnagar',
  'preloved kathmandu',
  'secondhand kathmandu',
] as const

/**
 * Name, address and phone, in one place.
 *
 * These facts were already published on /business-info and /contact, but only
 * as rendered text - Organization schema carried neither, so nothing
 * machine-readable tied the brand to a real, registered, contactable business.
 * That is one of the strongest trust signals available to both local search
 * and AI answer engines, and it was being thrown away.
 *
 * Registration details are from the Cottage and Small Industries Office,
 * Rupandehi, as published on /business-info. Keep the two in step.
 */
/**
 * Support lines, primary first.
 *
 * Both are real. Before this, /contact dialled +977 9849975282 behind the
 * masked placeholder text "+977 981*****19", while /business-info published
 * 9700046319 - so the click-to-call button reached a number that appears on no
 * page of the site and in no filing.
 */
export const SITE_PHONES = ['+977 9700046319', '+977 9700046329'] as const

/** The number filed with the registering authority as the complaint contact. */
export const SITE_PHONE = SITE_PHONES[0]

export const SITE_EMAIL = 'thriiftverse.shop@gmail.com'

export const SITE_ADDRESS = {
  streetAddress: 'Butwal-11, Devinagar',
  addressLocality: 'Butwal',
  addressRegion: 'Lumbini Province',
  addressCountry: 'NP',
} as const

/**
 * Posters (app migration 070_posters.sql): an image with a tap link that the
 * admin ticks for a spot. The website reads two spots:
 *   * web_home -> 3:1 (1080x360), a slide in the homepage hero carousel
 *   * web_feed -> 4:5 (864x1080), tiles scattered through the /shop feed
 * Live campaigns with a poster come first, then ads by priority.
 */

export type WebPosterSpot = 'web_home' | 'web_feed';

export const WEB_POSTER_SPOTS: WebPosterSpot[] = ['web_home', 'web_feed'];

export interface Poster {
  id: string;
  source: 'campaign' | 'ad';
  title: string;
  imageUrl: string;
  /**
   * 'campaign' (value = slug), 'route' (an APP path), 'external_url' (https),
   * 'none', or an older ad's 'product' | 'store' | 'category' | 'reel'.
   */
  linkType: string;
  linkValue: string | null;
  /** A campaign announced but not open yet. */
  comingSoon: boolean;
}

export interface PosterLink {
  href: string;
  /** Opens in a new tab. */
  external: boolean;
}

const PRODUCT_PATH = /^\/product\/([^/?#]+)\/?$/;

/**
 * Where a tap on a poster goes on the website, or null when it isn't tappable.
 *
 * In-app links are app paths. Only the ones the website has too are followed:
 * a product page (/product/<id> on both). A store link carries the store's id,
 * while the website's store pages use the username, so it isn't followed; nor
 * are app-only screens like /thriftcoin/buy. A campaign opens its own page,
 * /campaign/<slug> (app migration 073).
 */
export function posterHref(poster: Pick<Poster, 'linkType' | 'linkValue'>): PosterLink | null {
  const value = poster.linkValue?.trim();
  if (!value) return null;

  switch (poster.linkType) {
    case 'external_url':
      return /^https:\/\/\S+$/.test(value) ? { href: value, external: true } : null;
    case 'route': {
      const match = PRODUCT_PATH.exec(value);
      return match ? { href: `/product/${match[1]}`, external: false } : null;
    }
    case 'product':
      return { href: `/product/${encodeURIComponent(value)}`, external: false };
    case 'category':
      return { href: `/shop?category=${encodeURIComponent(value)}`, external: false };
    case 'campaign':
      return /^[a-z0-9][a-z0-9-]{1,39}$/.test(value)
        ? { href: `/campaign/${value}`, external: false }
        : null;
    default:
      return null;
  }
}

/**
 * Live posters for a spot, from the CDN-cached /api/posters/<spot> route
 * (rather than calling the Server Action from the browser, which would run a
 * function and a query per visitor). Never throws: no posters on failure.
 */
export async function fetchPosters(spot: WebPosterSpot): Promise<Poster[]> {
  try {
    const res = await fetch(`/api/posters/${spot}`);
    if (!res.ok) return [];
    return (await res.json()) as Poster[];
  } catch {
    return [];
  }
}

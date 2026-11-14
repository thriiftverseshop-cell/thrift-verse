import { getWatchReels } from '@/actions/reels';
import WatchScreen from '@/_components/watch/WatchScreen';
import { buildPageMetadata } from '@/lib/seo/metadata';
import type { Metadata } from 'next';

/**
 * Cached for five minutes: new videos should appear soon, but not at the cost
 * of a database round trip per visit. Keep this route free of `headers()`,
 * `cookies()` and `searchParams`; the `?q=` search is read in the browser.
 */
export const revalidate = 300;

export const metadata: Metadata = buildPageMetadata({
  title: 'Watch & shop: seller videos of preloved fashion',
  description:
    'Short videos from Nepal’s thrift sellers showing the real fit, fabric and flaws. Tap a tagged piece to buy it, with cash on delivery or eSewa.',
  path: '/watch',
});

export default async function WatchPage() {
  const initial = await getWatchReels();
  return <WatchScreen page={initial} />;
}

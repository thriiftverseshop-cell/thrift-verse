import { getAlsoFromStore, getWatchReel, getWatchReels } from '@/actions/reels';
import WatchScreen from '@/_components/watch/WatchScreen';
import { buildPageMetadata } from '@/lib/seo/metadata';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

interface WatchVideoPageProps {
  params: Promise<{ id: string }>;
}

// Cached like the Watch page; each video renders on its first visit.
export const revalidate = 300;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({
  params,
}: WatchVideoPageProps): Promise<Metadata> {
  const { id } = await params;
  const reel = await getWatchReel(id);
  if (!reel) return {};

  const title = `${reel.products[0].title}: video`;
  const base = buildPageMetadata({
    title,
    description:
      reel.caption.slice(0, 155) ||
      `Watch ${reel.products[0].title} on video and buy it on Thriftverse.`,
    path: `/watch/${id}`,
  });
  return {
    ...base,
    openGraph: { ...base.openGraph, images: [reel.thumbnail_url] },
  };
}

export default async function WatchVideoPage({ params }: WatchVideoPageProps) {
  const { id } = await params;
  const [reel, page] = await Promise.all([getWatchReel(id), getWatchReels()]);
  if (!reel) notFound();

  const alsoFromStore = await getAlsoFromStore(
    reel.author.id,
    reel.products.map((product) => product.id)
  );
  const inFeed = page.reels.some((other) => other.id === id);

  return (
    <WatchScreen
      key={id}
      reelId={id}
      alsoFromStore={alsoFromStore}
      // In its place in the feed, so scrolling up reaches the newer videos. One
      // too old for the first page goes on top.
      page={{
        reels: inFeed ? page.reels : [reel, ...page.reels],
        cursor: page.cursor,
      }}
    />
  );
}

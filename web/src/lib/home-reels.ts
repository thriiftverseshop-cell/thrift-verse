import type { HomeReel } from '@/actions/reels';

/**
 * Newest reels, from the CDN-cached /api/reels/home route. This replaces
 * calling the getHomeReels Server Action from the browser: an action is an
 * uncached POST that runs a function (and a database query) per visitor,
 * while this GET is answered from the CDN for five minutes at a time.
 */
export async function fetchHomeReels(): Promise<HomeReel[]> {
  const res = await fetch('/api/reels/home');
  if (!res.ok) throw new Error(`Reels request failed: ${res.status}`);
  return (await res.json()) as HomeReel[];
}

import { NextResponse } from 'next/server';
import { getPosters } from '@/actions/posters';
import { WEB_POSTER_SPOTS, type WebPosterSpot } from '@/lib/posters';

// Same for every visitor, so the CDN can share it. A poster the admin starts or
// pauses shows up within minutes, without a function running per visit.
export const revalidate = 300;
export const dynamicParams = false;

export function generateStaticParams() {
  return WEB_POSTER_SPOTS.map((spot) => ({ spot }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ spot: string }> }) {
  const { spot } = await params;
  if (!WEB_POSTER_SPOTS.includes(spot as WebPosterSpot)) {
    return NextResponse.json([], { status: 404 });
  }
  const posters = await getPosters(spot as WebPosterSpot);
  return NextResponse.json(posters, {
    headers: {
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600',
    },
  });
}

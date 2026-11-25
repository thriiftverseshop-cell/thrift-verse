import { NextResponse } from 'next/server';
import { getHomeReels } from '@/actions/reels';

// Same for every visitor (guest scope, service-role read), so it can be shared
// by the CDN. New reels show up within minutes without any function running
// per visit.
export const revalidate = 300;

export async function GET() {
  const reels = await getHomeReels();
  return NextResponse.json(reels, {
    headers: {
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600',
    },
  });
}

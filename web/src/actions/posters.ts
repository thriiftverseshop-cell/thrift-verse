'use server';

import { createServiceRoleClient } from '@/lib/supabase/server';
import type { Poster, WebPosterSpot } from '@/lib/posters';

// Posters for the website (app migration 070_posters.sql), read through the
// get_posters RPC, which already filters by status, dates and spot and puts
// live campaigns first.

interface PosterRow {
  id: string;
  source: 'campaign' | 'ad';
  title: string | null;
  image_url: string | null;
  link_type: string | null;
  link_value: string | null;
  coming_soon: boolean | null;
}

/** Live posters for one website spot. Never throws: [] on any failure. */
export async function getPosters(spot: WebPosterSpot): Promise<Poster[]> {
  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase.rpc('get_posters', { p_spot: spot });

    if (error) {
      // Not migrated yet (070): behave as "no posters".
      if (error.code !== 'PGRST202') console.error('getPosters failed:', error);
      return [];
    }

    return ((data ?? []) as PosterRow[])
      .filter((row) => !!row.image_url)
      .map((row) => ({
        id: row.id,
        source: row.source,
        title: row.title ?? '',
        imageUrl: row.image_url as string,
        linkType: row.link_type ?? 'none',
        linkValue: row.link_value,
        comingSoon: !!row.coming_soon,
      }));
  } catch (error) {
    console.error('getPosters unexpected error:', error);
    return [];
  }
}

'use server';

import { getSeoCatalogue } from '@/actions/catalogue';
import { selectWithBrandColumns, selectWithOfferColumns } from '@/lib/db/offer-columns';
import type { CatalogueProduct } from '@/lib/seo/catalogue-types';
import { isSellerVisible } from '@/lib/seller-visibility';
import { createServiceRoleClient } from '@/lib/supabase/server';

export interface HomeReelProduct {
  id: string;
  title: string;
  price: number;
  cover_image: string | null;
  // For the Thriftverse-offer sale price (lib/platform-offers). Filled by
  // getWatchReels (Watch pages, home and feed reel tiles); absent from
  // getProductReels and until app migrations 071/072 are applied.
  category_id?: string | null;
  subcategory_id?: string | null;
  price_changed_at?: string | null;
}

export interface HomeReel {
  id: string;
  video_url: string;
  thumbnail_url: string;
  width: number | null;
  height: number | null;
  duration_ms: number;
  caption: string;
  author: {
    name: string | null;
    username: string | null;
    avatar: string | null;
  };
  /** Tagged listings that can still be bought, in the seller's order. */
  products: HomeReelProduct[];
}

interface ReelJson {
  id: string;
  video_url: string;
  thumbnail_url: string;
  width: number | null;
  height: number | null;
  duration_ms: number;
  caption: string;
  author: { name: string | null; username: string | null; avatar: string | null };
  products: Array<HomeReelProduct & { availability: string }>;
}

function toHomeReel(reel: ReelJson): HomeReel {
  return {
    id: reel.id,
    video_url: reel.video_url,
    thumbnail_url: reel.thumbnail_url,
    width: reel.width,
    height: reel.height,
    duration_ms: reel.duration_ms,
    caption: reel.caption,
    author: {
      name: reel.author?.name ?? null,
      username: reel.author?.username ?? null,
      avatar: reel.author?.avatar ?? null,
    },
    products: (reel.products ?? [])
      .filter((product) => product.availability === 'available')
      .map(({ id, title, price, cover_image }) => ({
        id,
        title,
        price,
        cover_image,
      })),
  };
}

/**
 * Newest live reels for the marketplace feed. Each tile opens its Watch page,
 * so it comes from the same list and only shows a reel that page can show.
 * Loaded from the browser, not baked into the day-cached marketplace page.
 */
export async function getHomeReels(limit = 12): Promise<HomeReel[]> {
  const { reels } = await getWatchReels({ limit });
  return reels;
}

/**
 * Live reels that tag a product, newest first, for its "Watch video" button.
 * get_reel applies the same visibility rules as the feed and returns null for
 * anything a guest may not watch. Loaded from the browser: the product page is
 * cached for a week and a reel can be posted at any time.
 */
export async function getProductReels(productId: string): Promise<HomeReel[]> {
  try {
    const supabase = createServiceRoleClient();
    const { data: links, error } = await supabase
      .from('reel_products')
      .select('reel_id, created_at')
      .eq('product_id', productId)
      .order('created_at', { ascending: false })
      .limit(5);

    if (error || !links?.length) {
      if (error) console.error('Error fetching product reels:', error);
      return [];
    }

    const reels = await Promise.all(
      links.map(({ reel_id }) =>
        supabase.rpc('get_reel', { p_reel_id: reel_id })
      )
    );

    return reels
      .map(({ data }) => data as ReelJson | null)
      .filter((reel): reel is ReelJson => reel !== null)
      .map(toHomeReel);
  } catch (error) {
    console.error('Failed to fetch product reels:', error);
    return [];
  }
}

export interface WatchProduct extends HomeReelProduct {
  condition: string | null;
  category: string | null;
  availability_count: number;
  details: Record<string, string | number | null>;
  /** The picked brand's name (app migration 075); absent before it. */
  brand_name?: string | null;
  store_id: string;
  store_name: string;
  currency: string;
}

export interface WatchReel extends Omit<HomeReel, 'author' | 'products'> {
  created_at: string;
  author: HomeReel['author'] & {
    id: string;
    district: string | null;
    is_verified: boolean;
  };
  products: WatchProduct[];
}

export interface WatchCursor {
  created_at: string;
  id: string;
}

export interface WatchPage {
  reels: WatchReel[];
  /** Where the next page starts; null once there is nothing more. */
  cursor: WatchCursor | null;
}

interface WatchReelJson extends Omit<ReelJson, 'author' | 'products'> {
  created_at: string;
  author: ReelJson['author'] & {
    id: string;
    district: string | null;
    is_verified: boolean | null;
  };
  products: Array<
    ReelJson['products'][number] & {
      condition: string | null;
      category: string | null;
    }
  >;
}

interface WatchProductRow {
  id: string;
  store_id: string;
  availability_count: number;
  details: WatchProduct['details'] | null;
  category_id?: string | null;
  subcategory_id?: string | null;
  price_changed_at?: string | null;
  brand_name?: string | null;
  store: {
    name: string | null;
    currency: string | null;
    listing_visible: boolean | null;
  } | null;
}

/**
 * The feed's JSON has no stock, store or details for a tagged listing, and the
 * Watch pages sell from the video, so those are read from the listing itself.
 * Anything out of stock or from a hidden seller drops out, and so does a reel
 * left with nothing to buy.
 */
async function toWatchReels(raw: WatchReelJson[]): Promise<WatchReel[]> {
  const ids = raw.flatMap((reel) =>
    (reel.products ?? []).map((product) => product.id)
  );
  if (ids.length === 0) return [];

  const supabase = createServiceRoleClient();
  // Plus the Thriftverse-offer columns once migrations 071/072 add them, and
  // the brand columns once 075 does.
  const { data, error } = await selectWithOfferColumns(
    'id, store_id, availability_count, details',
    (withOffers) =>
      selectWithBrandColumns(withOffers, (columns) =>
        supabase
          .from('products')
          .select(`${columns}, store:profiles!store_id(name, currency, listing_visible)`)
          .in('id', ids)
      )
  );
  if (error) throw error;

  const rows = new Map(
    ((data ?? []) as unknown as WatchProductRow[]).map((row) => [row.id, row])
  );

  return raw
    .map((reel) => ({
      id: reel.id,
      video_url: reel.video_url,
      thumbnail_url: reel.thumbnail_url,
      width: reel.width,
      height: reel.height,
      duration_ms: reel.duration_ms,
      caption: reel.caption,
      created_at: reel.created_at,
      author: {
        id: reel.author?.id,
        name: reel.author?.name ?? null,
        username: reel.author?.username ?? null,
        avatar: reel.author?.avatar ?? null,
        district: reel.author?.district ?? null,
        is_verified: reel.author?.is_verified === true,
      },
      products: (reel.products ?? []).flatMap((product) => {
        const row = rows.get(product.id);
        if (
          !row ||
          product.availability !== 'available' ||
          row.availability_count <= 0 ||
          !isSellerVisible(row.store)
        ) {
          return [];
        }
        return [
          {
            id: product.id,
            title: product.title,
            price: product.price,
            cover_image: product.cover_image,
            condition: product.condition,
            category: product.category,
            availability_count: row.availability_count,
            details: row.details ?? {},
            brand_name: row.brand_name ?? null,
            category_id: row.category_id ?? null,
            subcategory_id: row.subcategory_id ?? null,
            price_changed_at: row.price_changed_at ?? null,
            store_id: row.store_id,
            store_name: row.store?.name ?? reel.author?.name ?? 'Thriftverse',
            currency: row.store?.currency ?? 'NPR',
          },
        ];
      }),
    }))
    .filter((reel) => reel.products.length > 0);
}

/** A page of the Watch feed, newest first, or of a search across videos. */
export async function getWatchReels({
  query = '',
  cursor = null,
  limit = 24,
}: {
  query?: string;
  cursor?: WatchCursor | null;
  limit?: number;
} = {}): Promise<WatchPage> {
  try {
    const supabase = createServiceRoleClient();
    const search = query.trim();
    const { data, error } = await supabase.rpc('get_reels', {
      p_scope: search ? 'search' : 'for_you',
      p_query: search || null,
      p_cursor_created_at: cursor?.created_at ?? null,
      p_cursor_id: cursor?.id ?? null,
      p_limit: limit,
    });
    if (error) throw error;

    const raw = (data as WatchReelJson[] | null) ?? [];
    const last = raw[raw.length - 1];
    return {
      reels: await toWatchReels(raw),
      cursor:
        raw.length === limit && last
          ? { created_at: last.created_at, id: last.id }
          : null,
    };
  } catch (error) {
    console.error('Failed to fetch the Watch feed:', error);
    return { reels: [], cursor: null };
  }
}

/** A few more listings from a video's store, beyond the ones it tags. */
export async function getAlsoFromStore(
  storeId: string,
  excludeIds: string[]
): Promise<CatalogueProduct[]> {
  const { products } = await getSeoCatalogue();
  return products
    .filter((p) => p.store_id === storeId && !excludeIds.includes(p.id))
    .slice(0, 3);
}

/** One video, or null when it is gone or has nothing left to buy. */
export async function getWatchReel(reelId: string): Promise<WatchReel | null> {
  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase.rpc('get_reel', {
      p_reel_id: reelId,
    });
    if (error) throw error;
    if (!data) return null;

    const [reel] = await toWatchReels([data as WatchReelJson]);
    return reel ?? null;
  } catch (error) {
    console.error('Failed to fetch a reel:', error);
    return null;
  }
}

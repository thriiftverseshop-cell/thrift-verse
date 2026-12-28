import 'server-only';

import { LIVE_STATUSES, stripContactDetails, type Urgency } from '@/lib/buyer-requests';
import { createServiceRoleClient } from '@/lib/supabase/server';
import { cache } from 'react';

/**
 * The public Requests board: what other shoppers are looking for.
 *
 * Reads with the service role (the table has no public policies) and returns
 * ONLY what is safe to show anyone: the item, the buyer's first name, budget,
 * urgency, city and age. Never a surname, number or email, and contact details
 * a buyer typed into the text are stripped. Only requests an admin approved for the board
 * and that are still live appear.
 */

export interface PublicBuyerRequest {
  id: string;
  /** First name only. */
  buyerName: string;
  title: string;
  description: string;
  category: string;
  imageUrl: string | null;
  /** Every photo the buyer attached; `imageUrl` is the first. */
  imageUrls: string[];
  /** Size, brand, colour and condition, when the buyer gave them. */
  attributes: { label: string; value: string }[];
  budgetMin: number | null;
  budgetMax: number | null;
  openToOffers: boolean;
  urgency: Urgency;
  city: string | null;
  /** Whole days left, at least 1 while it is live. */
  daysLeft: number;
  /** Whole days since it was posted; 0 is today. */
  postedDaysAgo: number;
  /**
   * How many offers sellers have made so far (withdrawn and rejected ones don't
   * count), so a seller can see whether the buyer already has choices. Just the
   * number: never who offered or what. null when it couldn't be read.
   */
  offersCount: number | null;
  createdAt: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** "Anita Sharma" -> "Anita". Contact details a name might carry are stripped first. */
function firstName(full: string): string {
  return stripContactDetails(full ?? '').split(/\s+/)[0]?.slice(0, 30) || 'A shopper';
}

const URGENCY_RANK: Record<string, number> = { asap: 0, week: 1, two_weeks: 2, month: 3, browsing: 4 };

const BOARD_COLUMNS =
  'id, buyer_name, title, description, category, attributes, image_urls, budget_min, budget_max, open_to_offers, urgency, city, expires_at, created_at';

const ATTRIBUTE_LABELS = [
  ['size', 'Size'],
  ['brand', 'Brand'],
  ['colour', 'Colour'],
  ['condition', 'Condition'],
] as const;

/** Only what is approved for the board and still live. */
function boardQuery(supabase: ReturnType<typeof createServiceRoleClient>) {
  return supabase
    .from('buyer_requests')
    .select(BOARD_COLUMNS)
    .not('board_approved_at', 'is', null)
    .in('status', LIVE_STATUSES.filter((s) => s !== 'matched'))
    .is('anonymised_at', null)
    .gt('expires_at', new Date().toISOString());
}

/** BOARD_COLUMNS as they come back. */
interface BoardRow {
  id: string;
  buyer_name: string;
  title: string;
  description: string;
  category: string;
  attributes: Record<string, unknown> | null;
  image_urls: string[] | null;
  budget_min: number | null;
  budget_max: number | null;
  open_to_offers: boolean;
  urgency: Urgency;
  city: string | null;
  expires_at: string;
  created_at: string;
}

/** Offer counts by request, in one query. null when they couldn't be read. */
async function countOffers(
  supabase: ReturnType<typeof createServiceRoleClient>,
  ids: string[]
): Promise<Map<string, number> | null> {
  const counts = new Map<string, number>();
  if (ids.length === 0) return counts;
  const { data, error } = await supabase
    .from('buyer_request_responses')
    .select('request_id')
    .in('request_id', ids)
    .not('status', 'in', '(withdrawn,rejected)');
  if (error) {
    console.error('Error counting offers for the board:', error);
    return null;
  }
  for (const offer of data ?? []) {
    const id = offer.request_id as string;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
}

/** A row as anyone may see it. */
function toPublic(row: BoardRow, offerCounts: Map<string, number> | null): PublicBuyerRequest {
  const now = Date.now();
  const imageUrls = (row.image_urls as string[] | null) ?? [];
  const attributes = (row.attributes ?? {}) as Record<string, unknown>;
  return {
    id: row.id as string,
    buyerName: firstName(row.buyer_name as string),
    title: stripContactDetails(row.title),
    description: stripContactDetails(row.description),
    category: row.category as string,
    imageUrl: imageUrls[0] ?? null,
    imageUrls,
    attributes: ATTRIBUTE_LABELS.flatMap(([key, label]) => {
      const value = attributes[key];
      const text = typeof value === 'string' ? stripContactDetails(value).trim() : '';
      return text ? [{ label, value: text }] : [];
    }),
    budgetMin: row.budget_min as number | null,
    budgetMax: row.budget_max as number | null,
    openToOffers: row.open_to_offers as boolean,
    urgency: row.urgency as Urgency,
    city: row.city as string | null,
    daysLeft: Math.max(1, Math.ceil((new Date(row.expires_at as string).getTime() - now) / DAY_MS)),
    postedDaysAgo: Math.max(0, Math.floor((now - new Date(row.created_at as string).getTime()) / DAY_MS)),
    offersCount: offerCounts ? (offerCounts.get(row.id as string) ?? 0) : null,
    createdAt: row.created_at as string,
  };
}

export async function getPublicBuyerRequests(limit = 60): Promise<PublicBuyerRequest[]> {
  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await boardQuery(supabase)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) {
      console.error('Error loading the buyer requests board:', error);
      return [];
    }

    const offerCounts = await countOffers(supabase, (data ?? []).map((row) => row.id as string));
    return (
      (data ?? [])
        .map((row) => toPublic(row, offerCounts))
        // Most urgent first, newest within each urgency.
        .sort(
          (a, b) =>
            (URGENCY_RANK[a.urgency] ?? 9) - (URGENCY_RANK[b.urgency] ?? 9) ||
            b.createdAt.localeCompare(a.createdAt)
        )
    );
  } catch (error) {
    console.error('Failed to load the buyer requests board:', error);
    return [];
  }
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * One request from the board, or null when it isn't on it. A failed read
 * throws instead, so an outage is never cached as "this request is gone".
 */
export const getPublicBuyerRequest = cache(async (id: string): Promise<PublicBuyerRequest | null> => {
  if (!UUID_PATTERN.test(id)) return null;
  const supabase = createServiceRoleClient();
  const { data, error } = await boardQuery(supabase).eq('id', id).maybeSingle();
  if (error) throw new Error(`Error loading buyer request ${id}: ${error.message}`);
  if (!data) return null;
  return toPublic(data, await countOffers(supabase, [id]));
});

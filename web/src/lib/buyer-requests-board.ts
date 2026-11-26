import 'server-only';

import { LIVE_STATUSES, stripContactDetails, type Urgency } from '@/lib/buyer-requests';
import { createServiceRoleClient } from '@/lib/supabase/server';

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

export async function getPublicBuyerRequests(limit = 60): Promise<PublicBuyerRequest[]> {
  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase
      .from('buyer_requests')
      .select(
        'id, buyer_name, title, description, category, image_urls, budget_min, budget_max, open_to_offers, urgency, city, expires_at, created_at'
      )
      .not('board_approved_at', 'is', null)
      .in('status', LIVE_STATUSES.filter((s) => s !== 'matched'))
      .is('anonymised_at', null)
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) {
      console.error('Error loading the buyer requests board:', error);
      return [];
    }

    // One query for every card's offer count.
    const offerCounts = new Map<string, number>();
    let offersKnown = false;
    const ids = (data ?? []).map((row) => row.id as string);
    if (ids.length > 0) {
      const { data: offers, error: offersError } = await supabase
        .from('buyer_request_responses')
        .select('request_id')
        .in('request_id', ids)
        .not('status', 'in', '(withdrawn,rejected)');
      if (offersError) {
        console.error('Error counting offers for the board:', offersError);
      } else {
        offersKnown = true;
        for (const offer of offers ?? []) {
          const id = offer.request_id as string;
          offerCounts.set(id, (offerCounts.get(id) ?? 0) + 1);
        }
      }
    }

    const now = Date.now();
    return (data ?? [])
      .map((row) => ({
        id: row.id as string,
        buyerName: firstName(row.buyer_name as string),
        title: stripContactDetails(row.title),
        description: stripContactDetails(row.description),
        category: row.category as string,
        imageUrl: (row.image_urls as string[] | null)?.[0] ?? null,
        budgetMin: row.budget_min as number | null,
        budgetMax: row.budget_max as number | null,
        openToOffers: row.open_to_offers as boolean,
        urgency: row.urgency as Urgency,
        city: row.city as string | null,
        daysLeft: Math.max(1, Math.ceil((new Date(row.expires_at as string).getTime() - now) / DAY_MS)),
        postedDaysAgo: Math.max(0, Math.floor((now - new Date(row.created_at as string).getTime()) / DAY_MS)),
        offersCount: offersKnown ? (offerCounts.get(row.id as string) ?? 0) : null,
        createdAt: row.created_at as string,
      }))
      // Most urgent first, newest within each urgency.
      .sort(
        (a, b) =>
          (URGENCY_RANK[a.urgency] ?? 9) - (URGENCY_RANK[b.urgency] ?? 9) ||
          b.createdAt.localeCompare(a.createdAt)
      );
  } catch (error) {
    console.error('Failed to load the buyer requests board:', error);
    return [];
  }
}

'use server';

import {
  EMAIL_PATTERN,
  expiryFor,
  LIVE_STATUSES,
  MAX_BUDGET,
  MAX_OPEN_REQUESTS_PER_PHONE,
  MAX_PHOTOS,
  MAX_RENEWALS,
  normalizeNepaliPhone,
  REQUEST_PHOTO_BUCKET,
  URGENCY_VALUES,
  type Urgency,
} from '@/lib/buyer-requests';
import { rateLimit } from '@/lib/rateLimit';
import { createClient, createServiceRoleClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';

// ─────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────

export interface SubmitBuyerRequestParams {
  title: string;
  description: string;
  category: string;
  budget_min?: number | null;
  budget_max?: number | null;
  open_to_offers?: boolean;
  urgency: Urgency;
  buyer_name: string;
  whatsapp_phone: string;
  email?: string;
  city?: string;
  consent: boolean;
  image_urls?: string[];
  /** What they typed into search before landing here. */
  search_query?: string;
  source?: string;
  /** Honeypot: any value means a field humans can't see got filled. */
  website?: string;
  /** Milliseconds between the form mounting and submit. Client-supplied. */
  elapsed_ms?: number;
}

export interface SubmitBuyerRequestResult {
  success: boolean;
  publicCode?: string;
  manageToken?: string;
  expiresAt?: string;
  /** True when the request is already visible on the Requests board. */
  onBoard?: boolean;
  error?: string;
}

/** What the buyer's own manage page may see. No other buyer's data, ever. */
export interface ManagedBuyerRequest {
  publicCode: string;
  title: string;
  category: string;
  status: string;
  urgency: Urgency;
  budgetMin: number | null;
  budgetMax: number | null;
  openToOffers: boolean;
  expiresAt: string;
  createdAt: string;
  canRenew: boolean;
  isLive: boolean;
}

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────

/** Nobody fills a request form in under four seconds. */
const MIN_FILL_MS = 4000;

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I
const MAX_CODE_ATTEMPTS = 5;

function randomFrom(alphabet: string, length: number): string {
  const limit = 256 - (256 % alphabet.length);
  let out = '';
  while (out.length < length) {
    for (const byte of crypto.getRandomValues(new Uint8Array(length * 2))) {
      if (byte >= limit) continue;
      out += alphabet[byte % alphabet.length];
      if (out.length === length) break;
    }
  }
  return out;
}

function generateToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return Buffer.from(bytes).toString('base64url');
}

const clean = (value: unknown, max: number): string =>
  typeof value === 'string'
    ? value.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
    : '';

const optional = (value: unknown, max: number): string | null => clean(value, max) || null;

function toWholeNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(n) : NaN;
}

async function callerKey(): Promise<string> {
  const h = await headers();
  const forwarded = h.get('x-forwarded-for');
  return forwarded?.split(',')[0].trim() || h.get('x-real-ip') || 'unknown';
}

/** Only photos in our own bucket are accepted - never an arbitrary URL. */
function ownPhotoUrls(urls: unknown): string[] {
  if (!Array.isArray(urls)) return [];
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base) return [];
  const prefix = `${base}/storage/v1/object/public/${REQUEST_PHOTO_BUCKET}/`;
  return urls
    .filter((u): u is string => typeof u === 'string' && u.startsWith(prefix) && u.length < 300)
    .slice(0, MAX_PHOTOS);
}

// ─────────────────────────────────────────────
// Submit
// ─────────────────────────────────────────────

/** Pushes a change to the public board; a failure just means it catches up on its TTL. */
function revalidateBoard() {
  try {
    revalidatePath('/requests');
    revalidatePath('/requests/[id]', 'page');
  } catch {
    /* the board catches up on its own */
  }
}

export async function submitBuyerRequest(
  params: SubmitBuyerRequestParams
): Promise<SubmitBuyerRequestResult> {
  // A burst from one address is a script, not a shopper.
  const limited = rateLimit(`buyer-request:${await callerKey()}`, {
    limit: 5,
    windowMs: 60 * 60 * 1000,
  });
  if (!limited.ok) {
    return { success: false, error: 'Too many requests from this connection. Please try again later.' };
  }

  // Soft abuse signals: recorded, never enforced (a password manager can fill a
  // honeypot for a real person, and a slow phone misreports elapsed time).
  const spamFlags: string[] = [];
  if (params.website && params.website.trim().length > 0) spamFlags.push('honeypot');
  if (typeof params.elapsed_ms === 'number' && params.elapsed_ms < MIN_FILL_MS) {
    spamFlags.push('too_fast');
  }

  // The client validates too, but a server action is a public endpoint.
  const title = clean(params.title, 120);
  if (title.length < 3) return { success: false, error: 'Tell us what you are looking for.' };

  const description = clean(params.description, 500);
  if (description.length < 10) {
    return { success: false, error: 'Add a little more detail (at least 10 characters).' };
  }

  const category = clean(params.category, 60);
  if (!category) return { success: false, error: 'Choose a category.' };

  if (!URGENCY_VALUES.includes(params.urgency)) {
    return { success: false, error: 'Tell us how soon you need it.' };
  }

  const openToOffers = params.open_to_offers === true;
  const budgetMin = toWholeNumber(params.budget_min);
  const budgetMax = toWholeNumber(params.budget_max);
  if (Number.isNaN(budgetMin) || Number.isNaN(budgetMax)) {
    return { success: false, error: 'Enter your budget as a number.' };
  }
  if (
    (budgetMin !== null && (budgetMin < 0 || budgetMin > MAX_BUDGET)) ||
    (budgetMax !== null && (budgetMax <= 0 || budgetMax > MAX_BUDGET))
  ) {
    return { success: false, error: 'That budget does not look right. Please check it.' };
  }
  if (budgetMin !== null && budgetMax !== null && budgetMax < budgetMin) {
    return { success: false, error: 'Your highest budget must be at least your lowest.' };
  }
  if (!openToOffers && budgetMax === null) {
    return { success: false, error: 'Tell us your budget, or tick "open to offers".' };
  }

  const buyerName = clean(params.buyer_name, 100);
  if (buyerName.length < 2) return { success: false, error: 'Enter your name.' };

  const whatsappPhone = normalizeNepaliPhone(params.whatsapp_phone ?? '');
  if (!whatsappPhone) {
    return { success: false, error: 'Enter a valid Nepali WhatsApp number (e.g. 98XXXXXXXX).' };
  }

  const email = optional(params.email, 254)?.toLowerCase() ?? null;
  if (email && !EMAIL_PATTERN.test(email)) {
    return { success: false, error: 'That email address does not look right.' };
  }

  if (params.consent !== true) {
    return { success: false, error: 'Please accept the terms and conditions to continue.' };
  }

  try {
    const supabase = createServiceRoleClient();

    // Cap live requests per number, and refuse the same ask twice.
    const { data: live, error: liveError } = await supabase
      .from('buyer_requests')
      .select('title')
      .eq('whatsapp_phone', whatsappPhone)
      .in('status', [...LIVE_STATUSES])
      .gt('expires_at', new Date().toISOString());

    if (liveError) {
      console.error('Error checking open buyer requests:', liveError);
      return { success: false, error: 'Something went wrong. Please try again.' };
    }
    if ((live?.length ?? 0) >= MAX_OPEN_REQUESTS_PER_PHONE) {
      return {
        success: false,
        error: `You already have ${MAX_OPEN_REQUESTS_PER_PHONE} open requests. We are on them - you can add another once one is found or closed.`,
      };
    }
    if (live?.some((r) => r.title.toLowerCase() === title.toLowerCase())) {
      return {
        success: false,
        error: 'You already have an open request for this. We are looking for it.',
      };
    }

    // Link to the account when they happen to be signed in. Best effort only.
    let userId: string | null = null;
    try {
      const auth = await createClient();
      const { data } = await auth.auth.getUser();
      userId = data.user?.id ?? null;
    } catch {
      userId = null;
    }

    const now = new Date();
    // New requests go straight onto the board, so a buyer sees theirs (and
    // everyone else's) at once. One that tripped the spam signals waits for an
    // admin instead. An admin can hide any request afterwards.
    const onBoard = spamFlags.length === 0;
    const boardFields = onBoard
      ? { board_approved_at: now.toISOString(), board_approved_by: 'auto' }
      : {};
    const base = {
      title,
      description,
      category,
      image_urls: ownPhotoUrls(params.image_urls),
      budget_min: budgetMin,
      budget_max: budgetMax,
      open_to_offers: openToOffers,
      urgency: params.urgency,
      expires_at: expiryFor(params.urgency, now).toISOString(),
      buyer_name: buyerName,
      whatsapp_phone: whatsappPhone,
      email,
      city: optional(params.city, 80),
      user_id: userId,
      consent_at: now.toISOString(),
      spam_flags: spamFlags,
      source: optional(params.source, 200),
      search_query: optional(params.search_query, 200),
    };

    for (let attempt = 1; attempt <= MAX_CODE_ATTEMPTS; attempt++) {
      const publicCode = `REQ-${randomFrom(CODE_ALPHABET, 6)}`;
      const manageToken = generateToken();

      let { error } = await supabase
        .from('buyer_requests')
        .insert({ ...base, ...boardFields, public_code: publicCode, manage_token: manageToken });

      // 42703 = undefined column: the board migration (068) isn't applied yet.
      // Save the request anyway rather than lose a shopper's submission.
      if (error?.code === '42703' && onBoard) {
        ({ error } = await supabase
          .from('buyer_requests')
          .insert({ ...base, public_code: publicCode, manage_token: manageToken }));
      }

      if (!error) {
        // Show the new request now rather than when the cache window lapses.
        revalidateBoard();
        return {
          success: true,
          publicCode,
          manageToken,
          expiresAt: base.expires_at,
          onBoard,
        };
      }

      const collision =
        error.code === '23505' &&
        (error.message.includes('buyer_requests_public_code_key') ||
          error.message.includes('buyer_requests_manage_token_key'));
      if (collision && attempt < MAX_CODE_ATTEMPTS) continue;

      console.error('Error creating buyer request:', {
        code: error.code,
        message: error.message,
        details: error.details,
        attempt,
      });
      return {
        success: false,
        error:
          error.code === '23514'
            ? 'Some of your details did not pass validation. Please review the form.'
            : 'Failed to save your request. Please try again.',
      };
    }

    return { success: false, error: 'Could not save your request. Please try again.' };
  } catch (error) {
    console.error('Failed to submit buyer request:', error);
    return { success: false, error: 'Something went wrong. Please try again.' };
  }
}

// ─────────────────────────────────────────────
// Buyer manage link (close / renew)
// ─────────────────────────────────────────────

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{20,64}$/;

/** The manage page's view of one request - looked up by its secret token only. */
export async function getBuyerRequestByToken(
  token: string
): Promise<ManagedBuyerRequest | null> {
  if (!TOKEN_PATTERN.test(token ?? '')) return null;
  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase
      .from('buyer_requests')
      .select(
        'public_code, title, category, status, urgency, budget_min, budget_max, open_to_offers, expires_at, created_at, renew_count'
      )
      .eq('manage_token', token)
      .maybeSingle();

    if (error || !data || data.status === 'removed') return null;

    const isLive =
      (LIVE_STATUSES as readonly string[]).includes(data.status) &&
      new Date(data.expires_at).getTime() > Date.now();

    return {
      publicCode: data.public_code,
      title: data.title,
      category: data.category,
      status: data.status,
      urgency: data.urgency,
      budgetMin: data.budget_min,
      budgetMax: data.budget_max,
      openToOffers: data.open_to_offers,
      expiresAt: data.expires_at,
      createdAt: data.created_at,
      canRenew: data.renew_count < MAX_RENEWALS && data.status !== 'fulfilled',
      isLive,
    };
  } catch (error) {
    console.error('Failed to load buyer request:', error);
    return null;
  }
}

export async function closeBuyerRequest(
  token: string,
  reason?: string
): Promise<{ success: boolean; error?: string }> {
  if (!TOKEN_PATTERN.test(token ?? '')) return { success: false, error: 'This link is not valid.' };
  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase
      .from('buyer_requests')
      .update({
        status: 'closed',
        closed_reason: optional(reason, 200) ?? 'Closed by buyer',
        closed_at: new Date().toISOString(),
      })
      .eq('manage_token', token)
      .in('status', [...LIVE_STATUSES, 'expired'])
      .select('id')
      .maybeSingle();

    if (error) {
      console.error('Error closing buyer request:', error);
      return { success: false, error: 'Could not close the request. Please try again.' };
    }
    if (!data) return { success: false, error: 'This request is already closed.' };
    revalidateBoard();
    return { success: true };
  } catch (error) {
    console.error('Failed to close buyer request:', error);
    return { success: false, error: 'Something went wrong. Please try again.' };
  }
}

/** Keeps a request live for another full window, at most MAX_RENEWALS times. */
export async function renewBuyerRequest(
  token: string
): Promise<{ success: boolean; expiresAt?: string; error?: string }> {
  if (!TOKEN_PATTERN.test(token ?? '')) return { success: false, error: 'This link is not valid.' };
  try {
    const supabase = createServiceRoleClient();
    const { data: row, error } = await supabase
      .from('buyer_requests')
      .select('id, urgency, status, renew_count, anonymised_at')
      .eq('manage_token', token)
      .maybeSingle();

    if (error || !row || row.anonymised_at) {
      return { success: false, error: 'We could not find that request.' };
    }
    if (row.status === 'fulfilled' || row.status === 'removed') {
      return { success: false, error: 'This request is finished.' };
    }
    if (row.renew_count >= MAX_RENEWALS) {
      return {
        success: false,
        error: 'This request has been extended as far as it can go. You can post a new one.',
      };
    }

    const expiresAt = expiryFor(row.urgency as Urgency).toISOString();
    // The renew_count guard makes two quick taps count once.
    const { data: updated, error: updateError } = await supabase
      .from('buyer_requests')
      .update({
        status: row.status === 'expired' || row.status === 'closed' ? 'open' : row.status,
        expires_at: expiresAt,
        renew_count: row.renew_count + 1,
        reminder_sent_at: null,
        closed_at: null,
        closed_reason: null,
      })
      .eq('id', row.id)
      .eq('renew_count', row.renew_count)
      .select('id')
      .maybeSingle();

    if (updateError || !updated) {
      return { success: false, error: 'Could not extend the request. Please try again.' };
    }
    revalidateBoard();
    return { success: true, expiresAt };
  } catch (error) {
    console.error('Failed to renew buyer request:', error);
    return { success: false, error: 'Something went wrong. Please try again.' };
  }
}

// ─────────────────────────────────────────────
// Make an offer from the web (paste a product link)
// ─────────────────────────────────────────────

export interface SubmitOfferResult {
  success: boolean;
  productTitle?: string;
  error?: string;
}

const UUID_PATTERN = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

/** Same daily cap the app enforces on a seller's responses. */
const OFFER_DAILY_CAP = 10;

/**
 * A seller answers a request by pasting a link to one of their listings. The
 * seller is whoever owns that listing, so no sign-in is needed on the web, and
 * every offer lands in the admin review queue before the buyer hears anything.
 * The listing must be live, in stock and visible to buyers, and a seller can
 * make one offer per request.
 */
export async function submitOfferByLink(params: {
  requestId: string;
  link: string;
  /** Honeypot. */
  website?: string;
}): Promise<SubmitOfferResult> {
  const limited = rateLimit(`buyer-request-offer:${await callerKey()}`, {
    limit: 8,
    windowMs: 60 * 60 * 1000,
  });
  if (!limited.ok) {
    return { success: false, error: 'Too many offers from this connection. Please try again later.' };
  }

  // A bot that fills the hidden field is told it worked and nothing is saved.
  if (params.website && params.website.trim().length > 0) return { success: true };

  const productId = (params.link ?? '').match(UUID_PATTERN)?.[0]?.toLowerCase();
  if (!productId) {
    return { success: false, error: "That doesn't look like a Thriftverse product link. Copy it from your listing." };
  }

  try {
    const supabase = createServiceRoleClient();

    const { data: request } = await supabase
      .from('buyer_requests')
      .select('id, user_id, status, expires_at, board_approved_at, anonymised_at')
      .eq('id', params.requestId)
      .maybeSingle();
    if (
      !request ||
      !request.board_approved_at ||
      request.anonymised_at ||
      !['open', 'contacted', 'sourcing'].includes(request.status) ||
      new Date(request.expires_at).getTime() <= Date.now()
    ) {
      return { success: false, error: 'This request has ended.' };
    }

    const { data: product } = await supabase
      .from('products')
      .select('id, title, store_id, status, availability_count, is_active, verification_status')
      .eq('id', productId)
      .maybeSingle();
    if (!product) return { success: false, error: "We couldn't find that product. Check the link." };

    const sellable =
      product.is_active &&
      product.status === 'available' &&
      product.availability_count > 0 &&
      product.verification_status !== 'pending' &&
      product.verification_status !== 'rejected';
    if (!sellable) {
      return {
        success: false,
        error: "That listing isn't available to buyers (sold out, or still being reviewed).",
      };
    }

    if (request.user_id && request.user_id === product.store_id) {
      return { success: false, error: "You can't make an offer on your own request." };
    }

    // Only sellers whose listings buyers can see.
    const { data: seller } = await supabase
      .from('profiles')
      .select('id, listing_visible')
      .eq('id', product.store_id)
      .maybeSingle();
    if (!seller || seller.listing_visible === false) {
      return { success: false, error: "That store isn't open to buyers yet." };
    }

    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { count } = await supabase
      .from('buyer_request_responses')
      .select('id', { count: 'exact', head: true })
      .eq('seller_id', product.store_id)
      .gte('created_at', since);
    if ((count ?? 0) >= OFFER_DAILY_CAP) {
      return { success: false, error: "This seller has reached today's limit of offers. Try again tomorrow." };
    }

    const { error } = await supabase.from('buyer_request_responses').insert({
      request_id: request.id,
      seller_id: product.store_id,
      product_ids: [product.id],
      source: 'web',
    });
    if (error) {
      if (error.code === '23505') {
        return { success: false, error: 'This seller has already made an offer on this request.' };
      }
      console.error('Error saving an offer by link:', error);
      return { success: false, error: 'Could not send your offer. Please try again.' };
    }

    return { success: true, productTitle: product.title };
  } catch (error) {
    console.error('Failed to submit an offer by link:', error);
    return { success: false, error: 'Something went wrong. Please try again.' };
  }
}

'use server';

import { createServiceRoleClient } from '@/lib/supabase/server';
import { resolveAppliedOfferForCheckout } from '@/actions/offer-codes';

// Platform-wide admin offer codes (see mobile migration 034). Seller-independent
// and funded by the platform. This mirrors resolveAppliedOfferForCheckout in
// offer-codes.ts, but for the admin_offer_codes system. It exists so the web
// checkout / eSewa paths can resolve an admin code the same way the mobile app
// does. The per-seller offer-codes action is left untouched.

const OFFER_CODE_REGEX = /^[A-Z0-9_-]{4,24}$/;

export interface AppliedAdminOfferSummary {
  adminOfferCodeId: string;
  code: string;
  discountType: 'percent' | 'fixed';
  discountPercent: number | null;
  itemsSubtotal: number;
  discountAmount: number;
  discountedItemsTotal: number;
  source: 'admin';
}

function roundCurrency(value: number) {
  return Math.round(value * 100) / 100;
}

function normalizeOfferCode(code: string) {
  return code.trim().toUpperCase();
}

export async function resolveAppliedAdminOfferForCheckout(params: {
  code: string;
  itemsSubtotal: number;
}): Promise<{
  success: boolean;
  offer?: AppliedAdminOfferSummary;
  error?: string;
}> {
  try {
    const normalizedCode = normalizeOfferCode(params.code);
    if (!OFFER_CODE_REGEX.test(normalizedCode)) {
      return { success: false, error: 'Enter a valid offer code.' };
    }
    if (!Number.isFinite(params.itemsSubtotal) || params.itemsSubtotal <= 0) {
      return {
        success: false,
        error: 'Offer code cannot be applied to an empty order.',
      };
    }

    const supabase = createServiceRoleClient();
    const { data, error } = await supabase.rpc(
      'validate_admin_offer_code_for_checkout',
      {
        p_code: normalizedCode,
        p_items_subtotal: roundCurrency(params.itemsSubtotal),
      }
    );

    if (error) {
      console.error('Admin offer code lookup failed:', error);
      return {
        success: false,
        error: 'Could not validate offer code right now.',
      };
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row) {
      return { success: false, error: 'Invalid or expired offer code.' };
    }

    return {
      success: true,
      offer: {
        adminOfferCodeId: row.admin_offer_code_id,
        code: row.code,
        discountType: row.discount_type,
        discountPercent:
          row.discount_percent != null ? Number(row.discount_percent) : null,
        itemsSubtotal: Number(row.items_subtotal),
        discountAmount: Number(row.discount_amount),
        discountedItemsTotal: Number(row.discounted_items_total),
        source: 'admin',
      },
    };
  } catch (error) {
    console.error('resolveAppliedAdminOfferForCheckout failed:', error);
    return {
      success: false,
      error: 'Could not validate offer code right now.',
    };
  }
}

/**
 * A single applied offer, normalized across the seller and admin systems, ready
 * to snapshot into payment_metadata. Exactly one of offerCodeId / adminOfferCodeId
 * is set. Used by the online-payment "book" step so both systems share one code
 * of resolution + one snapshot shape.
 */
export interface ResolvedCheckoutOffer {
  source: 'seller' | 'admin';
  offerCodeId: string | null;
  adminOfferCodeId: string | null;
  code: string;
  discountPercent: number | null;
  discountAmount: number;
  discountedItemsTotal: number;
}

/**
 * Resolve a checkout offer code for an online payment, seller-first then admin
 * (one code per order). Returns:
 *   - { success: true, offer: undefined } when no code was supplied,
 *   - { success: true, offer } when a seller OR admin code resolved,
 *   - { success: false, error } when a code was supplied but matched neither.
 */
export async function resolveCheckoutOfferForPayment(params: {
  sellerId: string;
  code: string;
  itemsSubtotal: number;
}): Promise<{
  success: boolean;
  offer?: ResolvedCheckoutOffer;
  error?: string;
}> {
  // Seller code first (unchanged behaviour / backward compatible).
  const seller = await resolveAppliedOfferForCheckout({
    sellerId: params.sellerId,
    code: params.code,
    itemsSubtotal: params.itemsSubtotal,
  });
  if (seller.success && seller.offer) {
    return {
      success: true,
      offer: {
        source: 'seller',
        offerCodeId: seller.offer.offerCodeId,
        adminOfferCodeId: null,
        code: seller.offer.code,
        discountPercent: seller.offer.discountPercent,
        discountAmount: seller.offer.discountAmount,
        discountedItemsTotal: seller.offer.discountedItemsTotal,
      },
    };
  }

  // Fall back to a platform-wide admin code.
  const admin = await resolveAppliedAdminOfferForCheckout({
    code: params.code,
    itemsSubtotal: params.itemsSubtotal,
  });
  if (admin.success && admin.offer) {
    return {
      success: true,
      offer: {
        source: 'admin',
        offerCodeId: null,
        adminOfferCodeId: admin.offer.adminOfferCodeId,
        code: admin.offer.code,
        discountPercent: admin.offer.discountPercent,
        discountAmount: admin.offer.discountAmount,
        discountedItemsTotal: admin.offer.discountedItemsTotal,
      },
    };
  }

  return { success: false, error: 'Invalid or expired offer code.' };
}

/**
 * Record an admin offer-code redemption at settle time. Idempotent per order
 * (safe across eSewa status polling / retries) and bumps the usage cap exactly
 * once per order via the SECURITY DEFINER RPC (migration 034).
 */
export async function recordAdminOfferCodeUsage(params: {
  adminOfferCodeId: string;
  orderId: string;
  clientEmail?: string | null;
  itemsSubtotal: number;
  discountAmount: number;
  discountedItemsTotal: number;
  finalAmount: number;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = createServiceRoleClient();
    const { error } = await supabase.rpc('record_admin_offer_code_usage', {
      p_admin_offer_code_id: params.adminOfferCodeId,
      p_order_id: params.orderId,
      p_client_user_id: null,
      p_client_email: params.clientEmail ?? null,
      p_items_subtotal: roundCurrency(params.itemsSubtotal),
      p_discount_amount: roundCurrency(params.discountAmount),
      p_discounted_items_total: roundCurrency(params.discountedItemsTotal),
      p_final_amount: roundCurrency(params.finalAmount),
    });
    if (error) {
      console.error('recordAdminOfferCodeUsage failed:', error);
      return { success: false, error: 'Failed to record admin offer usage.' };
    }
    return { success: true };
  } catch (error) {
    console.error('recordAdminOfferCodeUsage unexpected failure:', error);
    return { success: false, error: 'Failed to record admin offer usage.' };
  }
}

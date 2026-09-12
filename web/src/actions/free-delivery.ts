'use server';

import { createServiceRoleClient } from '@/lib/supabase/server';

// Platform-wide free-delivery campaigns (mobile migrations 040 / 041).
//
// A campaign waives the buyer's delivery fee with no code to type: if one is
// live and the order matches its filters, shipping is free and ThriftVerse pays
// the courier. It is independent of the offer-code systems — a code discounts
// the ITEM subtotal, a campaign discounts SHIPPING, and an order can carry both.
//
// Every read here goes through the SECURITY DEFINER RPCs rather than the tables,
// which carry no permissive RLS policies: campaigns are deliberately invisible
// to buyer-side queries so the rules can't be inspected or gamed from a client.

/** A live campaign, for the buyer-facing banner. */
export interface ActiveFreeDeliveryCampaign {
  campaignId: string;
  name: string;
  description: string | null;
  /** Item subtotal the order must reach to qualify (null = no minimum). */
  minOrderAmount: number | null;
  /** Delivery methods the waiver covers — a subset of ['home', 'branch']. */
  deliveryMethods: ('home' | 'branch')[];
  /** Date-window campaigns only; null for usage-cap campaigns. */
  endsAt: string | null;
}

/** The waiver resolved against one specific cart. */
export interface ResolvedFreeDelivery {
  campaignId: string;
  name: string;
  /** What the platform covers — i.e. the full list fee. */
  deliveryDiscountAmount: number;
  /** What the buyer actually pays for delivery. 0 under a campaign. */
  payableShippingFee: number;
}

function roundCurrency(value: number) {
  return Math.round(value * 100) / 100;
}

/**
 * The one campaign currently running, or null. Drives the banner, which is
 * shown before a cart exists — so it returns the campaign's own filters rather
 * than a resolved amount.
 */
export async function getActiveFreeDeliveryCampaign(): Promise<ActiveFreeDeliveryCampaign | null> {
  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase.rpc(
      'get_active_free_delivery_campaign'
    );

    if (error) {
      console.error('getActiveFreeDeliveryCampaign failed:', error);
      return null;
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row) return null;

    return {
      campaignId: row.campaign_id,
      name: row.name,
      description: row.description ?? null,
      minOrderAmount:
        row.min_order_amount != null ? Number(row.min_order_amount) : null,
      deliveryMethods: (row.delivery_methods ?? []) as ('home' | 'branch')[],
      endsAt: row.ends_at ?? null,
    };
  } catch (error) {
    console.error('getActiveFreeDeliveryCampaign unexpected failure:', error);
    return null;
  }
}

/**
 * What this cart pays for delivery. Returns null when no waiver applies, so
 * every caller can simply fall back to the full fee — a missing campaign, an
 * unmet minimum, an uncovered delivery method and an RPC failure all collapse
 * to the same null and the buyer sees the normal price.
 *
 * This is a PREVIEW: it takes no lock and does not consume a usage-cap slot.
 * The COD path in the app commits through create_buyer_cod_order, which
 * re-resolves under a row lock. The web's own order paths call this and then
 * recordFreeDeliveryUsage() below, which is where the cap is actually spent.
 */
export async function resolveFreeDeliveryForCheckout(params: {
  itemsSubtotal: number;
  shippingOption: 'home' | 'branch' | null;
  shippingFee: number;
}): Promise<ResolvedFreeDelivery | null> {
  try {
    if (!params.shippingOption) return null;
    if (!Number.isFinite(params.shippingFee) || params.shippingFee <= 0) {
      return null;
    }

    const supabase = createServiceRoleClient();
    const { data, error } = await supabase.rpc(
      'resolve_free_delivery_for_checkout',
      {
        p_items_subtotal: roundCurrency(params.itemsSubtotal),
        p_shipping_option: params.shippingOption,
        p_shipping_fee: roundCurrency(params.shippingFee),
      }
    );

    if (error) {
      console.error('resolveFreeDeliveryForCheckout failed:', error);
      return null;
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row) return null;

    return {
      campaignId: row.campaign_id,
      name: row.name,
      deliveryDiscountAmount: Number(row.delivery_discount_amount),
      payableShippingFee: Number(row.payable_shipping_fee),
    };
  } catch (error) {
    console.error('resolveFreeDeliveryForCheckout unexpected failure:', error);
    return null;
  }
}

/**
 * Record that an order used a campaign. Idempotent per order (safe across eSewa
 * status polling and retries) and bumps the usage cap exactly once, under a row
 * lock, inside record_free_delivery_campaign_usage (migration 040).
 *
 * Deliberately never fails an order: the buyer has already been quoted — and
 * for an online payment, already charged — the discounted total. Letting a
 * bookkeeping write take down a paid order would be the worse outcome, so a
 * failure here is logged for reconciliation and the order stands.
 */
export async function recordFreeDeliveryUsage(params: {
  campaignId: string;
  orderId: string;
  clientUserId?: string | null;
  clientEmail?: string | null;
  itemsSubtotal: number;
  shippingOption: 'home' | 'branch' | null;
  deliveryDiscountAmount: number;
  finalAmount: number;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = createServiceRoleClient();
    const { error } = await supabase.rpc('record_free_delivery_campaign_usage', {
      p_campaign_id: params.campaignId,
      p_order_id: params.orderId,
      p_client_user_id: params.clientUserId ?? null,
      p_client_email: params.clientEmail ?? null,
      p_items_subtotal: roundCurrency(params.itemsSubtotal),
      p_shipping_option: params.shippingOption,
      p_delivery_discount_amount: roundCurrency(params.deliveryDiscountAmount),
      p_final_amount: roundCurrency(params.finalAmount),
    });

    if (error) {
      console.error('recordFreeDeliveryUsage failed:', error);
      return { success: false, error: 'Failed to record free delivery usage.' };
    }
    return { success: true };
  } catch (error) {
    console.error('recordFreeDeliveryUsage unexpected failure:', error);
    return { success: false, error: 'Failed to record free delivery usage.' };
  }
}

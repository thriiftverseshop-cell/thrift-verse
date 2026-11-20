'use server';

import { createCodOrder, createMultiProductCodOrder } from '@/actions/payment';
import { orderAccessKey, samePhone } from '@/lib/order-access';
import { rateLimit } from '@/lib/rateLimit';
import { createServiceRoleClient } from '@/lib/supabase/server';
import { headers } from 'next/headers';

const PER_ORDER = { limit: 8, windowMs: 15 * 60_000 };
const PER_CLIENT = { limit: 20, windowMs: 15 * 60_000 };

async function clientIp() {
  const list = await headers();
  return list.get('x-forwarded-for')?.split(',')[0].trim() || list.get('x-real-ip') || 'unknown';
}

/**
 * Opens an order from a link without its key (an older email, a pasted id) when
 * the shopper gives the mobile number it was placed with. Limited per order and
 * per client, so the number can't be guessed by trying them all.
 */
export async function unlockOrder(
  orderId: string,
  mobile: string
): Promise<{ key?: string; error?: string }> {
  if (
    !rateLimit(`order-unlock:${orderId}`, PER_ORDER).ok ||
    !rateLimit(`order-unlock-ip:${await clientIp()}`, PER_CLIENT).ok
  ) {
    return { error: 'Too many tries. Please wait a few minutes and try again.' };
  }

  const supabase = createServiceRoleClient();
  const { data } = await supabase
    .from('orders')
    .select('id, shipping_address')
    .eq('id', orderId)
    .maybeSingle();

  if (!data || !samePhone(mobile, data.shipping_address?.phone)) {
    return { error: 'That number doesn’t match this order. Use the one you ordered with.' };
  }
  return { key: orderAccessKey(data.id) };
}

/**
 * The cash-on-delivery actions, plus the key to the order they create, so the
 * buyer lands on their confirmation instead of a request for their number.
 */
export async function placeCodOrder(input: Parameters<typeof createCodOrder>[0]) {
  const result = await createCodOrder(input);
  return result.success && result.orderId
    ? { ...result, accessKey: orderAccessKey(result.orderId) }
    : result;
}

export async function placeMultiProductCodOrder(
  input: Parameters<typeof createMultiProductCodOrder>[0]
) {
  const result = await createMultiProductCodOrder(input);
  return result.success && result.orderId
    ? { ...result, accessKey: orderAccessKey(result.orderId) }
    : result;
}

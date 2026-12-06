'use server';

import { quoteCheckoutLines } from '@/lib/checkout/server-pricing';

/**
 * Current unit prices for a checkout, so the page shows what the order will
 * actually be charged (a cart remembers the price from when the item was
 * added). The order actions re-price on their own; this is display only.
 */
export async function getCheckoutPrices(
  lines: { productId: string; quantity: number }[],
  sellerId?: string
): Promise<{ ok: true; prices: Record<string, number> } | { ok: false; error: string }> {
  const quote = await quoteCheckoutLines({ lines, sellerId });
  if (!quote.ok) return quote;
  return {
    ok: true,
    prices: Object.fromEntries(quote.lines.map((line) => [line.productId, line.price])),
  };
}

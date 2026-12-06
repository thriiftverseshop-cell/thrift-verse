import { createServiceRoleClient } from '@/lib/supabase/server';

// The checkout server actions are public endpoints: anyone can call them with
// any arguments. So nothing about money is taken from the browser. Prices and
// stock are read here from the database, and the delivery fee comes from the
// option the buyer picked. Same table as the app's eSewa book route.
export const SHIPPING_FEES = { home: 170, branch: 120 } as const;
export type ShippingOption = keyof typeof SHIPPING_FEES;

/** The list delivery fee for an option, or null when the option isn't one we offer. */
export function shippingFeeFor(option: string | null | undefined): number | null {
  return option === 'home' || option === 'branch' ? SHIPPING_FEES[option] : null;
}

export interface PricedLine {
  productId: string;
  productName: string;
  quantity: number;
  /** Unit price from the database. */
  price: number;
  coverImage: string | null;
}

export type CheckoutQuote =
  | { ok: true; sellerId: string; lines: PricedLine[]; itemsSubtotal: number }
  | { ok: false; error: string };

const MAX_LINES = 50;

/**
 * Prices a checkout from the database: every product must exist, be active,
 * belong to one seller (the given one, for a store cart) and have enough stock.
 */
export async function quoteCheckoutLines(params: {
  lines: ReadonlyArray<{ productId: string; quantity: number }>;
  sellerId?: string;
}): Promise<CheckoutQuote> {
  const { lines, sellerId } = params;
  if (lines.length === 0 || lines.length > MAX_LINES) {
    return { ok: false, error: 'Your cart is empty.' };
  }

  const ids = lines.map((line) => line.productId);
  if (new Set(ids).size !== ids.length) {
    return { ok: false, error: 'The same item is in your cart twice. Please refresh and try again.' };
  }
  if (lines.some((line) => !Number.isInteger(line.quantity) || line.quantity < 1)) {
    return { ok: false, error: 'Please choose a valid quantity.' };
  }

  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from('products')
    .select('id, title, price, store_id, cover_image, availability_count, is_active')
    .in('id', ids);

  if (error) {
    console.error('quoteCheckoutLines: product lookup failed', error);
    return { ok: false, error: 'We couldn’t check the price. Please try again.' };
  }

  const byId = new Map((data ?? []).map((row) => [row.id, row]));
  const priced: PricedLine[] = [];
  let owner: string | null = sellerId ?? null;

  for (const line of lines) {
    const row = byId.get(line.productId);
    if (!row || !row.is_active) {
      return { ok: false, error: 'Sorry, an item in your order is no longer available.' };
    }
    if (owner && row.store_id !== owner) {
      return { ok: false, error: 'Items from different sellers must be checked out separately.' };
    }
    owner = row.store_id;

    const price = Number(row.price);
    if (!Number.isFinite(price) || price <= 0) {
      return { ok: false, error: `“${row.title}” can’t be bought right now.` };
    }
    if ((row.availability_count ?? 0) < line.quantity) {
      return {
        ok: false,
        error:
          (row.availability_count ?? 0) > 0
            ? `Only ${row.availability_count} left of “${row.title}”.`
            : `Sorry, “${row.title}” has sold out.`,
      };
    }

    priced.push({
      productId: row.id,
      productName: row.title,
      quantity: line.quantity,
      price,
      coverImage: row.cover_image ?? null,
    });
  }

  const itemsSubtotal =
    Math.round(priced.reduce((sum, line) => sum + line.price * line.quantity, 0) * 100) / 100;

  return { ok: true, sellerId: owner!, lines: priced, itemsSubtotal };
}

import { createHmac, timingSafeEqual } from 'crypto';

/**
 * Order pages show a buyer's name, address and phone, so a link to one must
 * carry a key as well as the order id: the id alone is enough to read nothing.
 *
 * The key is an HMAC of the order id, so it needs no storage and cannot be
 * worked out without the server's secret. Server-only: never import this from
 * a client component.
 *
 * ORDER_LINK_SECRET should be set on its own in production. Until it is, the
 * service-role key serves as the secret; changing whichever is in use makes
 * every link already sent ask for the buyer's mobile number again.
 */
function secret() {
  const value = process.env.ORDER_LINK_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!value) throw new Error('ORDER_LINK_SECRET is not set');
  return value;
}

export function orderAccessKey(orderId: string): string {
  return createHmac('sha256', secret()).update(`order:${orderId}`).digest('base64url').slice(0, 32);
}

export function isOrderAccessKey(orderId: string, key: string | undefined): boolean {
  if (!key) return false;
  const expected = Buffer.from(orderAccessKey(orderId));
  const given = Buffer.from(key);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Phone numbers compared on their last ten digits, so +977 and spaces don't matter. */
export function samePhone(a: string | null | undefined, b: string | null | undefined) {
  const digits = (value: string | null | undefined) => (value ?? '').replace(/\D/g, '').slice(-10);
  const left = digits(a);
  return left.length >= 7 && left === digits(b);
}

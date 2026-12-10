import { offerErrorMessage } from "@/lib/price-offer-rules";
import { supabase } from "@/lib/supabase";
import { ShippingOption } from "@/lib/validations/checkout";
import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * Web base URL the app talks to. In dev this is the cloudflare tunnel
 * (EXPO_PUBLIC_WEB_URL) exposing the local Next.js app; falls back to prod.
 */
const WEB_URL = process.env.EXPO_PUBLIC_WEB_URL ?? "https://thriftverse.shop";

/**
 * Everything the web's /api/esewa/intent/book route needs. Collected natively
 * across checkout steps 1–3; the amount/shipping fee are recomputed server-side
 * from the product, so they are intentionally NOT sent here.
 */
export interface EsewaIntentBookParams {
  productId: string;
  quantity: number;
  shippingOption: ShippingOption;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  street: string;
  city: string;
  district: string;
  buyerNotes?: string;
  offerCode?: string | null;
  /**
   * A Thriftverse code offer (072) the buyer typed. Sent instead of
   * offerCode; the server compares it with the automatic offer and keeps
   * the bigger one.
   */
  platformOfferCode?: string | null;
  /**
   * Make an offer: pay the accepted offer's price. Sent with the buyer's
   * Supabase access token so the server can check the deal is theirs; the
   * server prices it and refuses (4xx) a deal that can't be used.
   */
  priceOfferId?: string | null;
  /**
   * The app's own deeplink (from Linking.createURL) eSewa redirects back to
   * after payment, so the user returns to Thriftverse instead of a web page.
   */
  redirectUrl?: string;
}

export interface EsewaIntentBooking {
  /** eSewa deeplink the app opens to launch the eSewa app. */
  deeplink: string;
  bookingId: string;
  correlationId: string;
  transactionUuid: string;
}

const enc = encodeURIComponent;

/**
 * A booking the server refused. `code` is the Make an offer token
 * (OFFER_EXPIRED, …) when there is one, so the screen can tell a deal that's gone.
 */
export class EsewaBookingError extends Error {
  code?: string;
  constructor(message: string, code?: string) {
    super(message);
    this.name = "EsewaBookingError";
    this.code = code;
  }
}

/** The route's `{ error, code? }`: a bare token becomes a friendly line. */
function bookingError(json: any, fallback: string): EsewaBookingError {
  const raw = typeof json?.error === "string" ? json.error.trim() : "";
  const token = typeof json?.code === "string" ? json.code : /^[A-Z_]+$/.test(raw) ? raw : undefined;
  if (token && (!raw || raw === token)) return new EsewaBookingError(offerErrorMessage(token), token);
  return new EsewaBookingError(raw || fallback, token);
}

/**
 * Ask our backend to sign + book an eSewa Intent payment. The Access Key stays
 * server-side; we get back the deeplink to hand off to the eSewa app.
 */
export async function bookEsewaIntent(
  p: EsewaIntentBookParams,
): Promise<EsewaIntentBooking> {
  const parts = [
    `productId=${enc(p.productId)}`,
    `quantity=${enc(String(p.quantity))}`,
    `shippingOption=${enc(p.shippingOption)}`,
    `buyerName=${enc(p.buyerName)}`,
    `buyerEmail=${enc(p.buyerEmail)}`,
    `phone=${enc(p.buyerPhone)}`,
    `street=${enc(p.street)}`,
    `city=${enc(p.city)}`,
    `district=${enc(p.district)}`,
  ];
  if (p.buyerNotes) parts.push(`buyerNotes=${enc(p.buyerNotes)}`);
  if (p.offerCode) parts.push(`offerCode=${enc(p.offerCode)}`);
  if (p.platformOfferCode) parts.push(`platformOfferCode=${enc(p.platformOfferCode)}`);
  if (p.priceOfferId) parts.push(`priceOfferId=${enc(p.priceOfferId)}`);
  if (p.redirectUrl) parts.push(`redirectUrl=${enc(p.redirectUrl)}`);

  const url = `${WEB_URL}/api/esewa/intent/book?${parts.join("&")}`;
  let res: Response;
  if (p.priceOfferId) {
    // The offer price is only for its buyer: prove who's paying.
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) throw new EsewaBookingError("Please sign in to buy at your offer price.", "NOT_AUTHENTICATED");
    res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  } else {
    res = await fetch(url);
  }
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.deeplink) {
    if (!p.priceOfferId) throw new Error(json?.error ?? "Failed to start eSewa payment");
    throw bookingError(json, "Failed to start eSewa payment");
  }
  return json as EsewaIntentBooking;
}

/** Result of booking a ThriftCoin top-up (buy coins with eSewa). */
export interface EsewaCoinTopupBooking {
  deeplink: string;
  bookingId: string;
  correlationId: string;
  transactionUuid: string;
  /** Coins that will be credited once the payment succeeds. */
  coins: number;
  /** Coin value in NPR (what the buyer is buying). */
  baseNpr: number;
  /** eSewa gateway fee added on top. */
  gatewayFeeNpr: number;
  /** Total NPR charged via eSewa (base + fee). */
  totalNpr: number;
}

/**
 * Ask our backend to sign + book a ThriftCoin top-up. The credit is bound to the
 * authenticated user, so we send the Supabase access token; the coins/fee/amount
 * are computed server-side. Returns the deeplink to hand off to the eSewa app.
 */
export async function bookEsewaCoinTopup(p: {
  baseNpr: number;
  accessToken: string;
  redirectUrl?: string;
}): Promise<EsewaCoinTopupBooking> {
  const res = await fetch(`${WEB_URL}/api/esewa/intent/coin/book`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${p.accessToken}`,
    },
    body: JSON.stringify({ baseNpr: p.baseNpr, redirectUrl: p.redirectUrl }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.deeplink) {
    throw new Error(json?.error ?? "Failed to start ThriftCoin top-up");
  }
  return json as EsewaCoinTopupBooking;
}

/**
 * eSewa Intent booking status (per developer.esewa.com.np/pages/Intent).
 * BOOKED/PENDING = still in progress; SUCCESS = paid; FAILED/CANCELED/REVERTED = ended.
 */
export type EsewaIntentStatusValue =
  | "BOOKED"
  | "PENDING"
  | "SUCCESS"
  | "FAILED"
  | "CANCELED"
  | "REVERTED"
  | "UNKNOWN"
  | (string & {});

export interface EsewaIntentStatus {
  status: EsewaIntentStatusValue;
  /** What this payment settled into. */
  kind?: "order" | "coin";
  /** Present once an order payment is SUCCESS and the order was created. */
  orderId?: string;
  /** Coins credited (coin top-up), for the success message. */
  coins?: number;
  /** The buyer's new ThriftCoin balance after a coin top-up. */
  newBalance?: number;
}

/**
 * The single in-flight booking, shared between the launcher modal and the
 * `payment/callback` screen that eSewa's deeplink lands on. Kept in module scope
 * (not route params) because eSewa's redirect can't carry our booking ids, and
 * the JS runtime stays alive while the user is in the eSewa app.
 */
interface PendingEsewaIntent {
  /** Whether this payment is a product order or a ThriftCoin top-up. */
  kind: "order" | "coin";
  bookingId: string;
  correlationId: string;
  /** Product being bought (order kind) — so the receipt nav can mirror the COD
   * flow (dismissTo /product/:id → push /purchase/:orderId). */
  productId?: string;
  /** What the buyer pays and how many pieces (order kind) — for purchase analytics. */
  amount?: number;
  quantity?: number;
  /** Coins being bought (coin kind) — for the success toast. */
  coins?: number;
  /** Where a successful top-up returns to (coin kind). Defaults to Earnings;
   * a campaign passes its own screen so the entrant lands back on the form
   * with the top-up ticked. Only campaign paths are accepted. */
  returnTo?: string;
}
let pendingIntent: PendingEsewaIntent | null = null;

/**
 * Coin top-ups are also saved to storage: Android often closes the app while
 * the buyer is in eSewa, and the in-memory booking dies with it. Without it
 * the restart can't confirm the payment and lands on Home.
 * restorePendingEsewaIntent reads it back on start-up.
 */
const PENDING_KEY = "@thriftverse:esewa_pending_topup";
// eSewa bookings don't outlive this; older ones aren't worth confirming.
const PENDING_TTL_MS = 2 * 60 * 60 * 1000;

export function setPendingEsewaIntent(b: PendingEsewaIntent): void {
  pendingIntent = b;
  confirmActive = false;
  coinTopupUnpaid = false;
  if (b.kind === "coin") {
    AsyncStorage.setItem(PENDING_KEY, JSON.stringify({ intent: b, ts: Date.now() })).catch(() => {});
  }
}
export function getPendingEsewaIntent() {
  return pendingIntent;
}
export function clearPendingEsewaIntent(): void {
  pendingIntent = null;
  AsyncStorage.removeItem(PENDING_KEY).catch(() => {});
}

/** The in-flight booking, falling back to a coin top-up saved before a restart. */
export async function restorePendingEsewaIntent(): Promise<PendingEsewaIntent | null> {
  if (pendingIntent) return pendingIntent;
  try {
    const raw = await AsyncStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    // One resume per saved booking, so an unpaid one doesn't pull every
    // later launch back to the confirm screen. Memory keeps it for this run.
    await AsyncStorage.removeItem(PENDING_KEY);
    const { intent, ts } = JSON.parse(raw) as { intent?: PendingEsewaIntent; ts?: number };
    if (!intent?.bookingId || !intent.correlationId || !ts || Date.now() - ts > PENDING_TTL_MS) {
      return null;
    }
    pendingIntent = intent;
    return intent;
  } catch {
    return null;
  }
}

/**
 * The last coin top-up came back unpaid (cancelled, failed, or still not
 * confirmed). The campaign card reads it to say "Payment not complete" rather
 * than offering a plain Load button. Reset by the next top-up or a success.
 */
let coinTopupUnpaid = false;
export function setCoinTopupUnpaid(v: boolean): void {
  coinTopupUnpaid = v;
}
export function isCoinTopupUnpaid(): boolean {
  return coinTopupUnpaid;
}

/** A `returnTo` route param, kept only when it is a campaign screen. */
export function safeCoinReturnTo(value: unknown): string | undefined {
  return typeof value === "string" && /^\/campaign\/[a-z0-9][a-z0-9-]{1,39}$/.test(value)
    ? value
    : undefined;
}

/**
 * Whether the `payment/callback` confirm screen is currently mounted. Used so
 * the launcher modal's "returned to foreground" handler doesn't push a SECOND
 * callback when eSewa's deeplink already navigated there.
 */
let confirmActive = false;
export function setEsewaConfirmActive(v: boolean): void {
  confirmActive = v;
}
export function isEsewaConfirmActive(): boolean {
  return confirmActive;
}

/** Poll the booking status via our backend (which calls eSewa + creates order). */
export async function checkEsewaIntentStatus(b: {
  bookingId: string;
  correlationId: string;
}): Promise<EsewaIntentStatus> {
  const res = await fetch(
    `${WEB_URL}/api/esewa/intent/status?bookingId=${enc(b.bookingId)}&correlationId=${enc(b.correlationId)}`,
  );
  const json = await res.json().catch(() => null);
  if (!res.ok || !json) {
    throw new Error(json?.error ?? "Status check failed");
  }
  return json as EsewaIntentStatus;
}

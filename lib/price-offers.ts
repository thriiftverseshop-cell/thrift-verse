import { supabase } from "@/lib/supabase";
import type {
  PriceOfferClosedReason,
  PriceOfferRole,
  PriceOfferState,
  PriceOfferStatus,
} from "@/lib/price-offer-rules";

/**
 * Make an offer — Supabase calls (migrations 067 + 068). No React here.
 *
 * Every write goes through a SECURITY DEFINER RPC; the tables are read-only to
 * the app. Writes return the updated row. If the other side's deadline had
 * already passed, the server records the expiry and returns the row with
 * status "expired" instead of acting — callers check `result.status`.
 * Anything else that is wrong throws an Error whose message is a stable token
 * (see offerErrorMessage in price-offer-rules.ts).
 */

const NOT_DEPLOYED = new Set(["PGRST205", "PGRST202", "42883"]);

function fail(action: string, error: { code?: string; message?: string }): never {
  if (error.code && NOT_DEPLOYED.has(error.code)) {
    console.warn("Make an offer needs supabase/migrations/067 + 068 applied.");
  } else if (!/^[A-Z_]+$/.test(error.message ?? "")) {
    // Tokens are expected business errors; only log the unexpected ones.
    console.error(`Price offer ${action} failed:`, error);
  }
  throw new Error(error.message ?? "UNKNOWN");
}

// ── Shapes ────────────────────────────────────────────────────────────────

export interface PriceOfferPerson {
  id: string;
  name: string | null;
  avatar: string | null;
}

/** A row in the inbox (Received / Sent). */
export interface PriceOfferSummary extends PriceOfferState {
  id: string;
  productId: string;
  buyerId: string;
  sellerId: string;
  closedReason: PriceOfferClosedReason | null;
  listPrice: number;
  currentAmount: number;
  acceptedAmount: number | null;
  turnExpiresAt: string | null;
  acceptExpiresAt: string | null;
  usedOrderId: string | null;
  createdAt: string;
  updatedAt: string;
  product: { title: string; image: string | null; price: number };
  /** The other person: the buyer when I'm the seller, and the other way round. */
  counterpart: PriceOfferPerson;
}

export type PriceOfferEventKind =
  | "offer"
  | "counter"
  | "accept"
  | "reject"
  | "withdraw"
  | "expire"
  | "close"
  | "purchase";

export interface PriceOfferEvent {
  id: string;
  actor: "buyer" | "seller" | "system";
  kind: PriceOfferEventKind;
  amount: number | null;
  note: string | null;
  createdAt: string;
}

/** The whole thread: offer, product, both people, the timeline. */
export interface PriceOfferThread extends PriceOfferState {
  id: string;
  productId: string;
  buyerId: string;
  sellerId: string;
  closedReason: PriceOfferClosedReason | null;
  listPrice: number;
  currentAmount: number;
  acceptedAmount: number | null;
  turnExpiresAt: string | null;
  acceptExpiresAt: string | null;
  usedOrderId: string | null;
  createdAt: string;
  updatedAt: string;
  product: {
    id: string;
    title: string;
    image: string | null;
    price: number;
    availabilityCount: number;
    status: string;
    acceptsOffers: boolean;
  };
  buyer: PriceOfferPerson;
  seller: PriceOfferPerson & { sellerType: "store" | "closet" };
  events: PriceOfferEvent[];
}

/** The caller's live negotiation on one product (product page dock). */
export interface MyProductOffer extends PriceOfferState {
  id: string;
  currentAmount: number;
  acceptedAmount: number | null;
  turnExpiresAt: string | null;
  acceptExpiresAt: string | null;
}

/** What checkout charges for an accepted offer. */
export interface PriceOfferCheckout {
  offerId: string;
  unitPrice: number;
  listPrice: number;
  sellerId: string;
  acceptExpiresAt: string;
}

const num = (v: unknown): number => Number(v ?? 0);
const numOrNull = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));

function toSummary(row: any): PriceOfferSummary {
  return {
    id: row.id,
    productId: row.product_id,
    buyerId: row.buyer_id,
    sellerId: row.seller_id,
    status: row.status as PriceOfferStatus,
    closedReason: row.closed_reason ?? null,
    listPrice: num(row.list_price),
    currentAmount: num(row.current_amount),
    acceptedAmount: numOrNull(row.accepted_amount),
    buyerCountered: Boolean(row.buyer_countered),
    sellerCountered: Boolean(row.seller_countered),
    turnExpiresAt: row.turn_expires_at ?? null,
    acceptExpiresAt: row.accept_expires_at ?? null,
    usedOrderId: row.used_order_id ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    product: {
      title: row.product_title ?? "",
      image: row.product_image ?? null,
      price: num(row.product_price),
    },
    counterpart: {
      id: row.counterpart_id,
      name: row.counterpart_name ?? null,
      avatar: row.counterpart_image ?? null,
    },
  };
}

function toPerson(raw: any): PriceOfferPerson {
  return { id: raw?.id ?? "", name: raw?.name ?? null, avatar: raw?.profile_image ?? null };
}

function toThread(raw: any): PriceOfferThread {
  return {
    id: raw.id,
    productId: raw.product_id,
    buyerId: raw.buyer_id,
    sellerId: raw.seller_id,
    status: raw.status as PriceOfferStatus,
    closedReason: raw.closed_reason ?? null,
    listPrice: num(raw.list_price),
    currentAmount: num(raw.current_amount),
    acceptedAmount: numOrNull(raw.accepted_amount),
    buyerCountered: Boolean(raw.buyer_countered),
    sellerCountered: Boolean(raw.seller_countered),
    turnExpiresAt: raw.turn_expires_at ?? null,
    acceptExpiresAt: raw.accept_expires_at ?? null,
    usedOrderId: raw.used_order_id ?? null,
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
    product: {
      id: raw.product?.id ?? raw.product_id,
      title: raw.product?.title ?? "",
      image: raw.product?.cover_image ?? null,
      price: num(raw.product?.price),
      availabilityCount: num(raw.product?.availability_count),
      status: raw.product?.status ?? "available",
      acceptsOffers: Boolean(raw.product?.accepts_offers),
    },
    buyer: toPerson(raw.buyer),
    seller: {
      ...toPerson(raw.seller),
      sellerType: raw.seller?.seller_type === "store" ? "store" : "closet",
    },
    events: (raw.events ?? []).map((e: any) => ({
      id: e.id,
      actor: e.actor,
      kind: e.kind,
      amount: numOrNull(e.amount),
      note: e.note ?? null,
      createdAt: e.created_at,
    })),
  };
}

// ── Reads ─────────────────────────────────────────────────────────────────

/** Offers I sent (role "buyer") or received (role "seller"), newest activity first. */
export async function fetchMyPriceOffers(role: PriceOfferRole): Promise<PriceOfferSummary[]> {
  const { data, error } = await supabase.rpc("get_my_price_offers", { p_role: role, p_limit: 200 });
  if (error) fail("list", error);
  return (data ?? []).map(toSummary);
}

/** One thread, or null when it doesn't exist or isn't mine. */
export async function fetchPriceOffer(offerId: string): Promise<PriceOfferThread | null> {
  const { data, error } = await supabase.rpc("get_price_offer", { p_offer_id: offerId });
  if (error) fail("load", error);
  return data ? toThread(data) : null;
}

/** My live negotiation on this product, or null. */
export async function fetchMyOfferForProduct(productId: string): Promise<MyProductOffer | null> {
  const { data, error } = await supabase.rpc("get_my_price_offer_for_product", {
    p_product_id: productId,
  });
  if (error) fail("product lookup", error);
  if (!data) return null;
  const raw = data as any;
  return {
    id: raw.id,
    status: raw.status as PriceOfferStatus,
    currentAmount: num(raw.current_amount),
    acceptedAmount: numOrNull(raw.accepted_amount),
    buyerCountered: Boolean(raw.buyer_countered),
    sellerCountered: Boolean(raw.seller_countered),
    turnExpiresAt: raw.turn_expires_at ?? null,
    acceptExpiresAt: raw.accept_expires_at ?? null,
  };
}

/** How many negotiations wait on me — for badges. */
export async function fetchOffersAwaitingMe(): Promise<{ asSeller: number; asBuyer: number }> {
  const { data, error } = await supabase.rpc("count_price_offers_awaiting_me");
  if (error) fail("count", error);
  const row = Array.isArray(data) ? data[0] : data;
  return { asSeller: num(row?.as_seller), asBuyer: num(row?.as_buyer) };
}

/** Checkout: may I buy with this offer, and at what price? Throws a token if not. */
export async function fetchOfferCheckout(
  offerId: string,
  productId: string,
): Promise<PriceOfferCheckout> {
  const { data, error } = await supabase.rpc("get_price_offer_for_checkout", {
    p_offer_id: offerId,
    p_product_id: productId,
    p_quantity: 1,
  });
  if (error) fail("checkout check", error);
  const raw = data as any;
  return {
    offerId: raw.offer_id,
    unitPrice: num(raw.unit_price),
    listPrice: num(raw.list_price),
    sellerId: raw.seller_id,
    acceptExpiresAt: raw.accept_expires_at,
  };
}

// ── Writes ────────────────────────────────────────────────────────────────

export interface PriceOfferWriteResult {
  id: string;
  status: PriceOfferStatus;
}

function toWrite(data: any): PriceOfferWriteResult {
  const row = Array.isArray(data) ? data[0] : data;
  return { id: row?.id, status: row?.status as PriceOfferStatus };
}

export async function makePriceOffer(productId: string, amount: number): Promise<PriceOfferWriteResult> {
  const { data, error } = await supabase.rpc("make_price_offer", {
    p_product_id: productId,
    p_amount: amount,
  });
  if (error) fail("make", error);
  return toWrite(data);
}

export async function respondAsSeller(
  offerId: string,
  action: "accept" | "reject" | "counter",
  amount?: number,
): Promise<PriceOfferWriteResult> {
  const { data, error } = await supabase.rpc("respond_price_offer_seller", {
    p_offer_id: offerId,
    p_action: action,
    p_amount: amount ?? null,
  });
  if (error) fail(`seller ${action}`, error);
  return toWrite(data);
}

export async function respondAsBuyer(
  offerId: string,
  action: "accept" | "reject" | "counter",
  amount?: number,
): Promise<PriceOfferWriteResult> {
  const { data, error } = await supabase.rpc("respond_price_offer_buyer", {
    p_offer_id: offerId,
    p_action: action,
    p_amount: amount ?? null,
  });
  if (error) fail(`buyer ${action}`, error);
  return toWrite(data);
}

export async function withdrawPriceOffer(offerId: string): Promise<PriceOfferWriteResult> {
  const { data, error } = await supabase.rpc("withdraw_price_offer", { p_offer_id: offerId });
  if (error) fail("withdraw", error);
  return toWrite(data);
}

/**
 * Live updates for one negotiation: calls `onChange` whenever its row changes
 * (the other side acted, the sweep expired it, the item sold). Returns an
 * unsubscribe function.
 */
export function subscribeToPriceOffer(offerId: string, onChange: () => void): () => void {
  const channel = supabase
    .channel(`price_offer_${offerId}`)
    .on(
      "postgres_changes",
      { event: "UPDATE", schema: "public", table: "price_offers", filter: `id=eq.${offerId}` },
      () => onChange(),
    )
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}

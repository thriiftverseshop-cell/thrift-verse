import type { StatusTone } from "@/components/_atomic/atoms";
import type { Page } from "@/lib/explore-search";
import { getProductImageUrl } from "@/lib/storage-helpers";
import { supabase } from "@/lib/supabase";

/**
 * Buyer requests, seller side (migration 068): shoppers who couldn't find an
 * item leave a request, and sellers answer with their own listings. Every
 * response is checked by an admin before the buyer hears anything, and sellers
 * never see a buyer's name, number or email — the database functions below
 * return public columns only. No React here.
 */

export type BuyerRequestUrgency = "asap" | "week" | "two_weeks" | "month" | "browsing";

export type ResponseStatus =
  | "pending"
  | "approved"
  | "sent_to_buyer"
  | "buyer_clicked"
  | "buyer_declined"
  | "rejected"
  | "withdrawn"
  | "fulfilled";

export interface BuyerRequest {
  id: string;
  public_code: string;
  title: string;
  description: string;
  category: string;
  attributes: { size?: string; brand?: string; colour?: string; condition?: string } | null;
  image_urls: string[];
  budget_min: number | null;
  budget_max: number | null;
  open_to_offers: boolean;
  urgency: BuyerRequestUrgency;
  expires_at: string;
  created_at: string;
  city: string | null;
  my_response_id: string | null;
  my_response_status: ResponseStatus | null;
}

export interface BuyerRequestDetail extends BuyerRequest {
  /** False once the request has ended — a seller who already answered can still open it. */
  is_live: boolean;
}

export interface ResponseProduct {
  id: string;
  title: string;
  cover_image: string | null;
  price: number;
}

export interface MyResponse {
  id: string;
  request_id: string;
  request_title: string;
  request_category: string;
  request_is_live: boolean;
  status: ResponseStatus;
  rejected_reason: string | null;
  message: string | null;
  offered_price: number | null;
  products: ResponseProduct[];
  created_at: string;
}

export const URGENCY_LABEL: Record<BuyerRequestUrgency, string> = {
  asap: "Needed ASAP",
  week: "Within a week",
  two_weeks: "Within 2 weeks",
  month: "Within a month",
  browsing: "No rush",
};

/** How a response reads to the seller — and the badge colour that goes with it. */
export const RESPONSE_STATUS: Record<ResponseStatus, { label: string; tone: StatusTone; note: string }> = {
  pending: { label: "In review", tone: "warning", note: "We're checking it before it goes to the buyer." },
  approved: { label: "Approved", tone: "info", note: "Approved. We'll pass it to the buyer next." },
  sent_to_buyer: { label: "Sent to buyer", tone: "info", note: "The buyer has your listing." },
  buyer_clicked: { label: "Buyer looked", tone: "success", note: "The buyer opened your listing." },
  buyer_declined: { label: "Not this one", tone: "neutral", note: "The buyer passed on this one." },
  rejected: { label: "Not a fit", tone: "error", note: "This one wasn't sent to the buyer." },
  withdrawn: { label: "Withdrawn", tone: "neutral", note: "You took this response back." },
  fulfilled: { label: "Sold", tone: "success", note: "The buyer ordered it." },
};

/** A response the seller can still take back — before the buyer has been told. */
export function canWithdraw(status: ResponseStatus): boolean {
  return status === "pending" || status === "approved";
}

const npr = (amount: number) => `Rs ${amount.toLocaleString("en-IN")}`;

export function budgetLabel(request: Pick<BuyerRequest, "budget_min" | "budget_max" | "open_to_offers">): string {
  const { budget_min: min, budget_max: max, open_to_offers: open } = request;
  if (!max) return open ? "Open to offers" : "Budget not set";
  const range = min ? `${npr(min)} – ${npr(max)}` : `Up to ${npr(max)}`;
  return open ? `${range} · open to offers` : range;
}

const DAY = 24 * 60 * 60 * 1000;

/** "Ends today", "1 day left", "5 days left" — or null once it has ended. */
export function timeLeftLabel(expiresAt: string, now: number = Date.now()): string | null {
  const ms = new Date(expiresAt).getTime() - now;
  if (Number.isNaN(ms) || ms <= 0) return null;
  const days = Math.ceil(ms / DAY);
  if (days <= 1) return "Ends today";
  return `${days} days left`;
}

/** Size, brand, colour and condition the buyer gave, as short chips. */
export function attributeChips(attributes: BuyerRequest["attributes"]): string[] {
  if (!attributes) return [];
  const chips: string[] = [];
  if (attributes.size) chips.push(`Size ${attributes.size}`);
  if (attributes.brand) chips.push(attributes.brand);
  if (attributes.colour) chips.push(attributes.colour);
  if (attributes.condition) chips.push(attributes.condition);
  return chips;
}

type BoardRow = BuyerRequest & { total_count: number };

/** One page of live requests an admin has approved for the board, most urgent first. null on failure. */
export async function fetchBoard(
  category: string | null,
  offset: number,
  limit: number,
): Promise<Page<BuyerRequest> | null> {
  const { data, error } = await supabase.rpc("list_buyer_requests_for_sellers", {
    p_category: category,
    p_limit: limit,
    p_offset: offset,
  });
  if (error) {
    console.error("Buyer requests load failed:", error);
    return null;
  }
  const rows = (data ?? []) as BoardRow[];
  return { data: rows.map(({ total_count: _count, ...request }) => request), count: rows[0]?.total_count ?? 0 };
}

/** One request, or null when it's gone or the caller can't see it. */
export async function fetchRequest(id: string): Promise<BuyerRequestDetail | null> {
  const { data, error } = await supabase.rpc("get_buyer_request_for_seller", { p_id: id });
  if (error) {
    console.error("Buyer request load failed:", error);
    return null;
  }
  return ((data ?? [])[0] as BuyerRequestDetail | undefined) ?? null;
}

/** The seller's own responses, newest first. null on failure. */
export async function fetchMyResponses(): Promise<MyResponse[] | null> {
  const { data, error } = await supabase.rpc("list_my_buyer_request_responses");
  if (error) {
    console.error("My responses load failed:", error);
    return null;
  }
  return ((data ?? []) as MyResponse[]).map((response) => ({
    ...response,
    products: (response.products ?? []).map((product) => ({
      ...product,
      cover_image: product.cover_image ? getProductImageUrl(product.cover_image) : null,
    })),
  }));
}

/** Friendly copy for the fixed error messages respond_to_buyer_request raises. */
const RESPOND_ERRORS: Record<string, string> = {
  not_a_seller: "Your store needs to be visible to buyers before you can respond.",
  request_closed: "This request has ended.",
  own_request: "You can't respond to your own request.",
  pick_one_to_three: "Pick one to three of your listings.",
  products_unavailable: "One of those listings isn't available any more. Pick again.",
  daily_limit: "You've reached today's limit of responses. Try again tomorrow.",
  already_responded: "You've already responded to this request.",
};

export interface RespondInput {
  requestId: string;
  productIds: string[];
  message: string;
  /** Whole rupees, or null to offer at the listing price. */
  offeredPrice: number | null;
}

export async function respondToRequest(input: RespondInput): Promise<{ ok: true } | { ok: false; error: string }> {
  const { error } = await supabase.rpc("respond_to_buyer_request", {
    p_request_id: input.requestId,
    p_product_ids: input.productIds,
    p_message: input.message.trim() || null,
    p_offered_price: input.offeredPrice,
  });
  if (!error) return { ok: true };
  console.error("Respond to buyer request failed:", error);
  const known = Object.keys(RESPOND_ERRORS).find((key) => error.message.includes(key));
  return { ok: false, error: known ? RESPOND_ERRORS[known] : "Couldn't send your response. Please try again." };
}

/** Takes a response back before the buyer has been told. */
export async function withdrawResponse(id: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("withdraw_buyer_request_response", { p_id: id });
  if (error) {
    console.error("Withdraw response failed:", error);
    return false;
  }
  return data === true;
}

/** Parses the price field: digits only, whole rupees, empty means "listing price". */
export function parseOfferedPrice(text: string): number | null | "invalid" {
  const digits = text.replace(/\D/g, "");
  if (!digits) return null;
  const value = Number(digits);
  return value > 0 && value <= 10_000_000 ? value : "invalid";
}

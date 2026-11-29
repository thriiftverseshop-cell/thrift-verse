/**
 * Make an offer — the rules, as pure functions (no React, no Supabase).
 *
 * The server (migrations 067/068) is the authority and re-checks every one of
 * these; they live here too so the app can show the right buttons, limits and
 * messages before a round trip. Keep the two in step.
 *
 * Flow: buyer offers → seller accept / reject / counter → buyer accept /
 * reject / counter → seller accept / reject. Each side counters once. An
 * accepted price is the buyer's alone, for 48 hours, quantity 1.
 */

export type PriceOfferStatus =
  | "pending_seller"
  | "pending_buyer"
  | "accepted"
  | "rejected"
  | "expired"
  | "withdrawn"
  | "closed"
  | "used";

export type PriceOfferClosedReason =
  | "sold_out"
  | "accepted_other_buyer"
  | "offers_turned_off"
  | "price_dropped"
  | "product_removed"
  | "bought_full_price";

export type PriceOfferRole = "buyer" | "seller";

export type PriceOfferAction =
  | "accept"
  | "reject"
  | "counter"
  | "withdraw"
  | "buy";

/** The fields the rules need; both the list row and the thread satisfy it. */
export interface PriceOfferState {
  status: PriceOfferStatus;
  buyerCountered: boolean;
  sellerCountered: boolean;
}

/** Statuses where the negotiation is still going (or a deal is waiting). */
export const ACTIVE_STATUSES: readonly PriceOfferStatus[] = [
  "pending_seller",
  "pending_buyer",
  "accepted",
];

export function isActive(status: PriceOfferStatus): boolean {
  return ACTIVE_STATUSES.includes(status);
}

/** Reply window for every turn, and how long an accepted price lasts. */
export const TURN_HOURS = 24;
export const ACCEPT_HOURS = 48;

/** Lowest allowed offer: 50% of the list price, rounded up to whole rupees. */
export function minOfferAmount(listPrice: number): number {
  return Math.ceil((Number(listPrice) || 0) * 0.5);
}

/** Highest allowed offer: anything below the list price, in whole rupees. */
export function maxOfferAmount(listPrice: number): number {
  const price = Number(listPrice) || 0;
  return Number.isInteger(price) ? price - 1 : Math.floor(price);
}

export type AmountProblem = "empty" | "not_whole" | "too_low" | "too_high";

/** Why an amount can't be sent, or null when it can. */
export function amountProblem(raw: string | number, listPrice: number): AmountProblem | null {
  const text = String(raw ?? "").trim().replace(/,/g, "");
  if (!text) return "empty";
  if (!/^\d+$/.test(text)) return "not_whole";
  const amount = Number(text);
  if (amount < minOfferAmount(listPrice)) return "too_low";
  if (amount > maxOfferAmount(listPrice)) return "too_high";
  return null;
}

/** Digits only, no leading zeros — what the amount field keeps as you type. */
export function cleanAmountInput(raw: string): string {
  return raw.replace(/[^\d]/g, "").replace(/^0+(?=\d)/, "").slice(0, 9);
}

/** Quick-pick chips: list price minus 10 / 20 / 30%, kept inside the limits. */
export function quickPickAmounts(listPrice: number): number[] {
  const min = minOfferAmount(listPrice);
  const max = maxOfferAmount(listPrice);
  const picks = [0.9, 0.8, 0.7]
    .map((factor) => Math.round(listPrice * factor))
    .filter((amount) => amount >= min && amount <= max);
  return Array.from(new Set(picks));
}

/**
 * The buttons for this person right now, in display order (left → right,
 * the main action last). Empty when there is nothing they can do.
 */
export function allowedActions(offer: PriceOfferState, role: PriceOfferRole): PriceOfferAction[] {
  if (role === "seller") {
    if (offer.status !== "pending_seller") return [];
    // The seller's one counter is their first reply; after a buyer counter it's take it or leave it.
    const canCounter = !offer.sellerCountered && !offer.buyerCountered;
    return canCounter ? ["reject", "counter", "accept"] : ["reject", "accept"];
  }
  if (offer.status === "pending_seller") return ["withdraw"];
  if (offer.status === "pending_buyer") {
    return offer.buyerCountered ? ["reject", "accept"] : ["reject", "counter", "accept"];
  }
  if (offer.status === "accepted") return ["buy"];
  return [];
}

/** Whose move it is, for list rows and the thread header. */
export function turnLabel(offer: PriceOfferState, role: PriceOfferRole): string {
  switch (offer.status) {
    case "pending_seller":
      return role === "seller" ? "Your turn" : "Waiting for seller";
    case "pending_buyer":
      return role === "buyer" ? "Your turn" : "Waiting for buyer";
    case "accepted":
      return role === "buyer" ? "Accepted — buy now" : "Accepted — waiting for payment";
    case "used":
      return "Sold at offer price";
    case "rejected":
      return "Declined";
    case "expired":
      return "Expired";
    case "withdrawn":
      return "Withdrawn";
    case "closed":
      return "Closed";
  }
}

export type StatusTone = "info" | "success" | "warning" | "error" | "neutral" | "deal";

export function statusTone(status: PriceOfferStatus): StatusTone {
  switch (status) {
    case "pending_seller":
    case "pending_buyer":
      return "warning";
    case "accepted":
      return "deal";
    case "used":
      return "success";
    case "rejected":
      return "error";
    default:
      return "neutral";
  }
}

/** One line explaining why a closed negotiation ended. */
export function closedReasonText(reason: PriceOfferClosedReason | null | undefined): string {
  switch (reason) {
    case "sold_out":
      return "The item sold out.";
    case "accepted_other_buyer":
      return "The seller accepted another offer.";
    case "offers_turned_off":
      return "The seller stopped taking offers.";
    case "price_dropped":
      return "The price dropped below this offer.";
    case "product_removed":
      return "The item was removed.";
    case "bought_full_price":
      return "Bought at the full price.";
    default:
      return "This offer is closed.";
  }
}

/**
 * Time left until `iso`, short: "23h 5m", "47h", "12m", "under 1m".
 * null when the time has passed or is missing.
 */
export function timeLeftLabel(iso: string | null | undefined, now: number = Date.now()): string | null {
  if (!iso) return null;
  const end = new Date(iso).getTime();
  if (Number.isNaN(end)) return null;
  const ms = end - now;
  if (ms <= 0) return null;
  const totalMinutes = Math.floor(ms / 60_000);
  if (totalMinutes < 1) return "under 1m";
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes}m`;
  if (minutes === 0 || hours >= 10) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}

const ERROR_TEXT: Record<string, string> = {
  NOT_AUTHENTICATED: "Please sign in to make an offer.",
  PRODUCT_NOT_FOUND: "This item is no longer available.",
  OFFER_NOT_FOUND: "This offer no longer exists.",
  OWN_PRODUCT: "You can't make an offer on your own item.",
  OFFERS_NOT_ALLOWED: "The seller isn't taking offers on this item.",
  PRODUCT_UNAVAILABLE: "This item is sold out or no longer available.",
  OFFER_INVALID_AMOUNT: "Enter a whole amount in rupees.",
  OFFER_TOO_LOW: "That's below the lowest offer allowed (50% of the price).",
  OFFER_TOO_HIGH: "An offer has to be below the listed price.",
  OFFER_ALREADY_ACTIVE: "You already have an open offer on this item.",
  NOT_YOUR_OFFER: "This offer belongs to someone else.",
  NOT_YOUR_TURN: "This offer has changed. Pull down to refresh.",
  COUNTER_USED: "You've already used your counter offer.",
  INVALID_ACTION: "Something went wrong. Please try again.",
  OFFER_WRONG_PRODUCT: "This offer is for a different item.",
  OFFER_NOT_ACCEPTED: "This offer hasn't been accepted.",
  OFFER_EXPIRED: "Your offer price has ended. You can still buy at the full price.",
  OFFER_QUANTITY: "An offer price is for one piece only.",
  OFFER_CODE_NOT_ALLOWED: "Discount codes can't be used with an offer price.",
  SELLER_MISMATCH: "This offer doesn't match the item. Please try again.",
};

function errorToken(error: unknown): string {
  if (typeof error === "string") return error.trim();
  return ((error as { message?: string } | null)?.message ?? "").trim();
}

/**
 * Friendly text for a server error token (067/068). Unknown errors get a
 * generic line; never show a raw database message.
 */
export function offerErrorMessage(error: unknown): string {
  return ERROR_TEXT[errorToken(error)] ?? "Something went wrong. Please try again.";
}

/** True when the server said the deal can no longer be bought at the offer price. */
export function isOfferGoneError(error: unknown): boolean {
  return ["OFFER_EXPIRED", "OFFER_NOT_ACCEPTED", "OFFER_NOT_FOUND", "PRODUCT_UNAVAILABLE"].includes(
    errorToken(error),
  );
}

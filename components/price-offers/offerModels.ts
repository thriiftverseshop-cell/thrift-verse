import type { StatusTone } from "@/components/_atomic/atoms";
import { formatRupees } from "@/lib/format-currency";
import {
  closedReasonText,
  statusTone,
  timeLeftLabel,
  type PriceOfferClosedReason,
  type PriceOfferRole,
  type PriceOfferStatus,
} from "@/lib/price-offer-rules";
import type { PriceOfferEvent } from "@/lib/price-offers";

/**
 * Make an offer — the wording the screens show. The rules themselves (who may
 * do what, limits, whose turn) live in lib/price-offer-rules.ts.
 */

type Badge = { label: string; tone: StatusTone };

/** Where an accepted offer is bought: one piece, at the offer price. */
export function offerCheckoutHref(productId: string, offerId: string): string {
  return `/checkout?productId=${productId}&quantity=1&priceOfferId=${offerId}`;
}

export const OFFER_AUTH_PROMPT = {
  title: "Sign in to make an offer",
  description: "Offers, counters and your agreed prices are kept on your account.",
};

export const OFFER_NOTE = "Seller has 24 hours to reply. If they accept, you have 48 hours to buy.";

/** Short pill for inbox rows: the state, not the whole sentence. */
export function offerBadge(status: PriceOfferStatus, role: PriceOfferRole): Badge {
  const mine = (status === "pending_seller" && role === "seller") || (status === "pending_buyer" && role === "buyer");
  const labels: Record<PriceOfferStatus, string> = {
    pending_seller: mine ? "Your turn" : "Waiting",
    pending_buyer: mine ? "Your turn" : "Waiting",
    accepted: "Accepted",
    used: "Sold",
    rejected: "Declined",
    expired: "Expired",
    withdrawn: "Withdrawn",
    closed: "Closed",
  };
  return { label: labels[status], tone: statusTone(status) };
}

/** The live deadline: the reply window while pending, the buy window once accepted. */
export function offerDeadline(offer: {
  status: PriceOfferStatus;
  turnExpiresAt: string | null;
  acceptExpiresAt: string | null;
}): string | null {
  if (offer.status === "accepted") return timeLeftLabel(offer.acceptExpiresAt);
  if (offer.status === "pending_seller" || offer.status === "pending_buyer") return timeLeftLabel(offer.turnExpiresAt);
  return null;
}

/** The amount a row or card leads with: the deal once accepted, else what's on the table. */
export function offerAmount(offer: { acceptedAmount: number | null; currentAmount: number }): number {
  return offer.acceptedAmount ?? offer.currentAmount;
}

/** A bubble's text, or null for a system line. */
export function eventBubbleText(event: PriceOfferEvent): string | null {
  const amount = event.amount != null ? formatRupees(event.amount) : "";
  switch (event.kind) {
    case "offer":
      return `Offered ${amount}`.trim();
    case "counter":
      return `Countered ${amount}`.trim();
    case "accept":
      return `Accepted ${amount}`.trim();
    case "reject":
      return "Declined";
    case "withdraw":
      return "Withdrew the offer";
    default:
      return null;
  }
}

/** A centred system line: expiry, closing, the purchase. */
export function eventSystemText(event: PriceOfferEvent): string {
  switch (event.kind) {
    case "expire":
      return "Offer expired";
    case "close":
      return closedReasonText(event.note as PriceOfferClosedReason | null);
    case "purchase":
      return event.amount != null ? `Bought at ${formatRupees(event.amount)}` : "Bought";
    default:
      return eventBubbleText(event) ?? "";
  }
}

/** System events, and anything the app doesn't know, sit in the middle. */
export function isSystemEvent(event: PriceOfferEvent): boolean {
  return event.actor === "system" || eventBubbleText(event) === null;
}

/** "2:15 PM" today, "Nov 23, 2:15 PM" before. */
export function eventTime(iso: string, now: number = Date.now()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const time = date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  if (date.toDateString() === new Date(now).toDateString()) return time;
  return `${date.toLocaleDateString("en-US", { month: "short", day: "numeric" })}, ${time}`;
}

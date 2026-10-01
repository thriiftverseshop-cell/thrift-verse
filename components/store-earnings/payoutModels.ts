import type { StatusTone } from "@/components/_atomic/atoms";
import { formatRupees } from "@/lib/format-currency";
import { shortDate } from "@/lib/my-orders";
import { MIN_WITHDRAWAL, PAYOUT_BADGE, type Payout } from "@/lib/seller-earnings";
import type { PaymentRequestStatus } from "@/lib/types/database";

/**
 * What a store's withdrawal requests say on Earnings and All transactions:
 * the row wording, the filters and totals, and when Withdraw is available.
 * No React here.
 */

type Badge = { label: string; tone: StatusTone };

/** The most a single request can ask for — mirrors lib/validations/withdraw.ts and request_withdrawal. */
export const MAX_WITHDRAWAL = 50000;

/** Where a request stands, in the seller's words. */
export const PAYOUT_STATUS_LINE: Record<PaymentRequestStatus, string> = {
  pending: "Under review",
  approved: "Payment coming soon",
  released: "Sent to your eSewa",
  rejected: "Request rejected",
};

/** "@rima" — the eSewa ID as the store screens show it. */
export function payoutHandle(username: string): string {
  return username.startsWith("@") ? username : `@${username}`;
}

/** The request as a PayoutRow: its status, when it was made (plus the reason or TXN), the amount and a badge. */
export function payoutRow(payout: Payout): { title: string; meta: string; amount: string; badge: Badge } {
  const status = PAYOUT_STATUS_LINE[payout.status] ? payout.status : "pending";
  const date = shortDate(payout.created_at);
  const extra =
    status === "rejected" && payout.admin_notes
      ? `Reason: ${payout.admin_notes}`
      : status === "released" && payout.transaction_id
        ? `TXN: ${payout.transaction_id}`
        : null;
  return {
    title: PAYOUT_STATUS_LINE[status],
    meta: extra ? `${date} · ${extra}` : `Requested ${date}`,
    amount: formatRupees(payout.amount),
    badge: PAYOUT_BADGE[status],
  };
}

export type PayoutFilter = "all" | PaymentRequestStatus;

export const PAYOUT_FILTERS: { value: PayoutFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "released", label: "Released" },
  { value: "rejected", label: "Rejected" },
];

export function matchesPayoutFilter(payout: Payout, filter: PayoutFilter): boolean {
  return filter === "all" || payout.status === filter;
}

/** Rupees still under review, sent, and turned down. */
export function payoutTotals(payouts: Payout[]): { pending: number; released: number; rejected: number } {
  const sum = (status: PaymentRequestStatus) =>
    payouts.filter((payout) => payout.status === status).reduce((total, payout) => total + Number(payout.amount || 0), 0);
  return { pending: sum("pending"), released: sum("released"), rejected: sum("rejected") };
}

/** What an empty list says, for the filter it's showing. */
export function payoutsEmpty(filter: PayoutFilter): { title: string; description: string } {
  if (filter === "all") return { title: "No withdrawal requests yet", description: "Your requests will appear here." };
  return { title: `No ${filter} transactions found`, description: "Try another filter." };
}

/** Whether Withdraw can be pressed, and the line under it saying why not — or the rules when it can. */
export function withdrawGate(confirmed: number, hasPayoutAccount: boolean): { disabled: boolean; caption: string } {
  if (!hasPayoutAccount) return { disabled: true, caption: "Add your eSewa details to withdraw" };
  if (confirmed <= 0) return { disabled: true, caption: "No confirmed balance available for withdrawal" };
  if (confirmed < MIN_WITHDRAWAL) {
    return { disabled: true, caption: `You can withdraw once you have ${formatRupees(MIN_WITHDRAWAL)}` };
  }
  return {
    disabled: false,
    caption: `Min ${formatRupees(MIN_WITHDRAWAL)} · max ${formatRupees(MAX_WITHDRAWAL)} per request · reviewed in 1–2 business days`,
  };
}

/** The line under the balance: money still on its way, or where it will come from. */
export function pendingNote(pending: number): string {
  return pending > 0 ? `${formatRupees(pending)} on its way — confirmed on delivery` : "Sales move here once they're delivered";
}

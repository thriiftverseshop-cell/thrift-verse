import type { OrderHeadline } from "@/lib/order-detail-view";

export interface OrderStatusHeroProps {
  headline: OrderHeadline;
  /** "#TV1024". */
  code: string;
  /** "Sep 12". */
  placedOn: string;
  /** Strip labels for this viewer (buyer or seller steps). */
  steps: string[];
}

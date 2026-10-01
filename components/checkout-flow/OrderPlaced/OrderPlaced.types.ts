import type { OrderDetail } from "@/lib/types/order";

export interface OrderPlacedProps {
  order: OrderDetail;
  /** "#TV1024 · paid Rs 2,870 with eSewa · expected by Sat, Aug 30". */
  subtitle: string;
  /** Coins the buyer will get on delivery; 0 hides the pill. */
  coinsOnDelivery: number;
  /** Which receipt action is running. */
  busy: "download" | "share" | null;
  onDownload: () => void;
  onShare: () => void;
  onHome: () => void;
  /** Opens My Orders; leave out for guests. */
  onTrack?: () => void;
}

export interface OrderDetailItem {
  id: string;
  title: string;
  image: string | null;
  price: number;
  quantity: number;
}

export interface OrderDetail {
  id: string;
  type: "order" | "product";
  orderCode: string;
  status: string;

  product: {
    id: string;
    title: string;
    image: string | null;
    price: number;
    category: string;
  };
  quantity: number;
  items: OrderDetailItem[];

  buyer: {
    name: string;
    email: string;
    phone: string;
  };

  shipping: {
    method: string;
    /** What the buyer paid for delivery — 0 when a campaign covered it. */
    fee: number;
    /**
     * Delivery the platform covered under a free-delivery campaign (migration
     * 040), 0 when none applied. `fee` alone can't tell "branch pickup is
     * cheap" apart from "ThriftVerse paid the courier".
     */
    deliveryDiscount: number;
    address: {
      street: string;
      city: string;
      district: string;
      country: string;
    } | null;
  };

  payment: {
    method: string;
    transactionCode: string | null;
    subtotal: number;
    discountedSubtotal: number;
    offerCode: string | null;
    offerDiscountPercent: number | null;
    offerDiscountAmount: number;
    /** Which code system the discount came from (034); "admin" = paid by Thriftverse. */
    offerSource?: "seller" | "admin" | null;
    /** Thriftverse offer discount (072) — paid by Thriftverse; 0 when none. */
    platformOfferDiscount?: number;
    total: number;
    sellersEarning: number;
    /** The Thriftverse fee rate this order was charged (085); null = placed before 085, at 5%. */
    platformFeePercent?: number | null;
  };

  ncm: {
    orderId: number | null;
    status: string | null;
    deliveryStatus: string | null;
    paymentStatus: string | null;
    deliveryCharge: number | null;
    lastSyncedAt: string | null;
  } | null;

  /** Set once the order is cancelled (migration 031); null otherwise. */
  cancellation: {
    cancelledAt: string;
    cancelledBy: string;
    reason: string | null;
    /** Prepaid order — money refund is processed manually by admin. */
    refundDue: boolean;
  } | null;

  /** When was the order delivered/completed (migration 032; 24h refund window). */
  completedAt: string | null;

  /**
   * The buyer's post-delivery refund request, if any (migration 032). Populated
   * from `refund_requests` and shown on both order-detail screens.
   */
  refund: {
    id: string;
    status: "pending" | "approved" | "rejected";
    reason: string | null;
    photos: string[];
    adminNote: string | null;
    createdAt: string;
    resolvedAt: string | null;
  } | null;

  sellerId: string;
  /** Store/seller the order was bought from. Present on buyer-side reads. */
  seller: {
    id: string;
    name: string | null;
    storeUsername: string | null;
  } | null;
  /**
   * Internal: order was paid with ThriftCoin (prepaid). Not surfaced to the
   * seller in the UI — used only to force a prepaid (0 COD) NCM shipment and to
   * show the buyer their coin spend on the purchase screen.
   */
  paidWithThriftcoin: boolean;
  /** Coins the buyer spent on this order (0 for money orders). */
  thriftcoinSpent: number;
  createdAt: string;
  updatedAt: string;
}

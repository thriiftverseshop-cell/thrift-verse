import { useToast } from "@/contexts/ToastContext";
import { Events, track } from "@/lib/analytics/events";
import { paymentMethodLabel } from "@/lib/payment-method";
import { downloadReceipt, type ReceiptData, shareReceipt } from "@/lib/receipt";
import type { OrderDetail } from "@/lib/types/order";
import { useState } from "react";

function toReceiptData(order: OrderDetail): ReceiptData {
  const quantity = order.quantity || 1;
  const subtotal = order.payment.subtotal;
  // One discount per order: a code's, or a Thriftverse offer's (072).
  const thriftverseOffer = order.payment.offerDiscountAmount > 0 ? 0 : (order.payment.platformOfferDiscount ?? 0);
  return {
    orderCode: order.orderCode,
    date: new Date(order.createdAt),
    paymentMethod: paymentMethodLabel(order.payment.method),
    buyerName: order.buyer.name,
    productName: order.product.title,
    quantity,
    unitPrice: order.product.price || subtotal / Math.max(quantity, 1),
    subtotal,
    offerCode: thriftverseOffer > 0 ? "Thriftverse offer" : order.payment.offerCode,
    discountAmount: thriftverseOffer > 0 ? thriftverseOffer : order.payment.offerDiscountAmount,
    shippingFee: order.shipping.fee,
    deliveryDiscount: order.shipping.deliveryDiscount,
    total: order.payment.total,
  };
}

/** Download / Share the PDF receipt, one at a time, with toasts for the outcome. */
export function useReceiptActions(order: OrderDetail) {
  const toast = useToast();
  const [busy, setBusy] = useState<"download" | "share" | null>(null);

  const download = async () => {
    if (busy) return;
    setBusy("download");
    try {
      const result = await downloadReceipt(toReceiptData(order));
      if (result.status === "saved") {
        track(Events.RECEIPT_DOWNLOADED);
        toast.success(`Receipt saved to ${result.location}`);
      }
      else if (result.status === "denied") toast.error("Pick a folder to save the receipt");
      else toast.error("Saving isn't available on this device");
    } catch (e) {
      console.error("Receipt download failed:", e);
      toast.error("Couldn't generate the receipt");
    } finally {
      setBusy(null);
    }
  };

  const share = async () => {
    if (busy) return;
    setBusy("share");
    try {
      if (await shareReceipt(toReceiptData(order))) track(Events.RECEIPT_SHARED);
      else toast.error("Sharing isn't available on this device");
    } catch (e) {
      console.error("Receipt share failed:", e);
      toast.error("Couldn't generate the receipt");
    } finally {
      setBusy(null);
    }
  };

  return { busy, download, share };
}

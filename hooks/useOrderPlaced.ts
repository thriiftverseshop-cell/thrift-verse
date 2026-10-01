import { useAuth } from "@/contexts/AuthContext";
import { useReceiptActions } from "@/hooks/useReceiptActions";
import { useThriftcoinSettings } from "@/hooks/useThriftcoinSettings";
import { formatRupees } from "@/lib/format-currency";
import { displayOrderCode } from "@/lib/order-detail-view";
import { expectedDeliveryDate } from "@/lib/order-progress";
import { normalizePaymentMethod, PAYMENT_METHOD, paymentMethodLabel } from "@/lib/payment-method";
import type { OrderDetail } from "@/lib/types/order";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { useEffect } from "react";

/**
 * The celebration receipt's words and actions: the order line with how it was
 * paid and an arrival estimate, coins coming on delivery (signed-in money
 * orders only — award_thriftcoin_for_order, migration 018), and the buttons.
 */
export function useOrderPlaced(order: OrderDetail) {
  const router = useRouter();
  const { isGuest } = useAuth();
  const settings = useThriftcoinSettings();
  const receipt = useReceiptActions(order);

  // The purchase just landed — one success tap, with the tick.
  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }, []);

  const method = normalizePaymentMethod(order.payment.method);
  const total = formatRupees(order.payment.total);
  const paid = order.paidWithThriftcoin
    ? `paid with ${order.thriftcoinSpent.toLocaleString()} Thrift Coins`
    : method === PAYMENT_METHOD.COD
      ? `pay ${total} on delivery`
      : `paid ${total} with ${paymentMethodLabel(order.payment.method)}`;
  const expected = expectedDeliveryDate(order.createdAt).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const code = order.orderCode ? displayOrderCode(order.orderCode) : null;

  const percent = method === PAYMENT_METHOD.ESEWA ? settings.esewaRewardPercent : settings.codRewardPercent;
  const coinsOnDelivery = isGuest || order.paidWithThriftcoin ? 0 : Math.floor((order.payment.total * percent) / 100);

  return {
    subtitle: [code, paid, `expected by ${expected}`].filter(Boolean).join(" · "),
    coinsOnDelivery,
    busy: receipt.busy,
    onDownload: receipt.download,
    onShare: receipt.share,
    onHome: () => router.replace("/(tabs)/home" as never),
    onTrack: isGuest ? undefined : () => router.push("/my-orders" as never),
  };
}

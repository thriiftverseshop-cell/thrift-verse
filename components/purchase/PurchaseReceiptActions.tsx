import { HomeIcon, ReceiptIcon, ShareIcon } from "@/components/icons";
import { Typography } from "@/components/ui/Typography";
import { useToast } from "@/contexts/ToastContext";
import { downloadReceipt, shareReceipt, type ReceiptData } from "@/lib/receipt";
import { paymentMethodLabel } from "@/lib/payment-method";
import { OrderDetail } from "@/lib/types/order";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { ActivityIndicator, TouchableOpacity, View } from "react-native";
import { alpha, colors } from "@/constants/tokens";

function toReceiptData(order: OrderDetail): ReceiptData {
  const quantity = order.quantity || 1;
  const subtotal = order.payment.subtotal;
  return {
    orderCode: order.orderCode,
    date: new Date(order.createdAt),
    paymentMethod: paymentMethodLabel(order.payment.method),
    buyerName: order.buyer.name,
    productName: order.product.title,
    quantity,
    unitPrice: order.product.price || subtotal / Math.max(quantity, 1),
    subtotal,
    offerCode: order.payment.offerCode,
    discountAmount: order.payment.offerDiscountAmount,
    shippingFee: order.shipping.fee,
    deliveryDiscount: order.shipping.deliveryDiscount,
    total: order.payment.total,
  };
}

interface PurchaseReceiptActionsProps {
  order: OrderDetail;
  /**
   * Show the Back to Home button — only for the checkout-completion
   * (celebration) context. From the purchases list the normal back
   * navigation applies, so the button is hidden.
   */
  showBackToHome?: boolean;
  /** Show the Cancel Order button (pending order, not yet sent to NCM, owned by the logged-in buyer). */
  canCancel?: boolean;
  onCancelOrder?: () => void;
}

export function PurchaseReceiptActions({
  order,
  showBackToHome = false,
  canCancel,
  onCancelOrder,
}: PurchaseReceiptActionsProps) {
  const toast = useToast();
  const router = useRouter();
  const [busy, setBusy] = useState<"download" | "share" | null>(null);

  const handleGoHome = () => {
    router.replace("/(tabs)/home");
  };

  const handleDownload = async () => {
    if (busy) return;
    setBusy("download");
    try {
      const result = await downloadReceipt(toReceiptData(order));
      if (result.status === "saved")
        toast.success(`Receipt saved to ${result.location}`);
      else if (result.status === "denied")
        toast.error("Pick a folder to save the receipt");
      else toast.error("Saving isn't available on this device");
    } catch (e) {
      console.error("Receipt download failed:", e);
      toast.error("Couldn't generate the receipt");
    } finally {
      setBusy(null);
    }
  };

  const handleShare = async () => {
    if (busy) return;
    setBusy("share");
    try {
      const ok = await shareReceipt(toReceiptData(order));
      if (!ok) toast.error("Sharing isn't available on this device");
    } catch (e) {
      console.error("Receipt share failed:", e);
      toast.error("Couldn't generate the receipt");
    } finally {
      setBusy(null);
    }
  };

  return (
    <View
      style={{
        gap: 12,
        paddingHorizontal: 16,
        paddingTop: 12,
        paddingBottom: 28,
        backgroundColor: colors.white,
        borderTopWidth: 1,
        borderTopColor: alpha(colors.ink, 0.08),
      }}
    >
      <View style={{ flexDirection: "row", gap: 12 }}>
      <TouchableOpacity
        onPress={handleDownload}
        activeOpacity={0.8}
        disabled={!!busy}
        style={{
          flex: 1,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          paddingVertical: 14,
          borderRadius: 14,
          backgroundColor: colors.ink,
          opacity: busy && busy !== "download" ? 0.5 : 1,
        }}
      >
        {busy === "download" ? (
          <ActivityIndicator size="small" color={colors.white} />
        ) : (
          <ReceiptIcon width={18} height={18} color={colors.white} />
        )}
        <Typography
          variation="label"
          style={{ fontSize: 14, color: colors.white }}
        >
          Download Receipt
        </Typography>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={handleShare}
        activeOpacity={0.8}
        disabled={!!busy}
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          paddingVertical: 14,
          paddingHorizontal: 20,
          borderRadius: 14,
          backgroundColor: alpha(colors.ink, 0.08),
          opacity: busy && busy !== "share" ? 0.5 : 1,
        }}
      >
        {busy === "share" ? (
          <ActivityIndicator size="small" color={colors.ink} />
        ) : (
          <ShareIcon width={18} height={18} color={colors.ink} />
        )}
        <Typography
          variation="label"
          style={{ fontSize: 14, color: colors.ink }}
        >
          Share
        </Typography>
      </TouchableOpacity>
      </View>

      {showBackToHome ? (
        <TouchableOpacity
          onPress={handleGoHome}
          activeOpacity={0.8}
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            paddingVertical: 14,
            borderRadius: 14,
            borderWidth: 1.5,
            borderColor: alpha(colors.ink, 0.18),
            backgroundColor: colors.white,
          }}
        >
          <HomeIcon width={18} height={18} color={colors.ink} />
          <Typography
            variation="label"
            style={{ fontSize: 14, color: colors.ink }}
          >
            Back to Home
          </Typography>
        </TouchableOpacity>
      ) : null}

      {canCancel && onCancelOrder ? (
        <TouchableOpacity
          onPress={onCancelOrder}
          activeOpacity={0.8}
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            paddingVertical: 14,
            borderRadius: 14,
            borderWidth: 1.5,
            borderColor: alpha(colors.error, 0.35),
            backgroundColor: colors.white,
          }}
        >
          <Typography
            variation="label"
            style={{ fontSize: 14, color: colors.error }}
          >
            Cancel Order
          </Typography>
        </TouchableOpacity>
      ) : null}

      <TouchableOpacity
        onPress={() => router.push("/policies/refund" as never)}
        activeOpacity={0.7}
        style={{ alignSelf: "center", paddingVertical: 8 }}
      >
        <Typography
          variation="body-sm"
          style={{
            color: colors.inkSoft,
            textDecorationLine: "underline",
          }}
        >
          Return &amp; Refund Policy
        </Typography>
      </TouchableOpacity>
    </View>
  );
}

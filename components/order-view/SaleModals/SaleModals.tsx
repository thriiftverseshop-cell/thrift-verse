import { EditOrderModal } from "@/components/modals/EditOrderModal";
import { NCMOrderModal } from "@/components/modals/NCMOrderModal";
import { SellerGuideModal } from "@/components/modals/SellerGuideModal";
import { NCMSuccessModal } from "@/components/ui/NCMSuccessModal";
import React from "react";
import type { SaleModalsProps } from "./SaleModals.types";

/** The seller's order sheets: how selling works, Send to NCM, edit buyer details, and NCM success. */
export function SaleModals({ order, actions, onEdited, onShipped }: SaleModalsProps) {
  const address = {
    street: order.shipping.address?.street || "",
    city: order.shipping.address?.city || "",
    district: order.shipping.address?.district || "",
    country: order.shipping.address?.country || "Nepal",
  };

  return (
    <>
      <SellerGuideModal visible={actions.showGuideModal} onClose={() => actions.setShowGuideModal(false)} />

      {order.type === "order" ? (
        <>
          <NCMOrderModal
            visible={actions.showNCMModal}
            onClose={() => actions.setShowNCMModal(false)}
            onSuccess={actions.handleNCMOrderSuccess}
            orderData={{
              orderId: order.id,
              orderCode: order.orderCode,
              buyerName: order.buyer.name,
              buyerPhone: order.buyer.phone,
              shippingAddress: { ...address, phone: order.buyer.phone },
              productTitle: order.product.title,
              totalAmount: order.payment.total,
              shippingFee: order.shipping.fee,
              paidWithThriftcoin: order.paidWithThriftcoin,
            }}
          />
          <EditOrderModal
            visible={actions.showEditModal}
            onClose={() => actions.setShowEditModal(false)}
            onSuccess={() => {
              actions.setShowEditModal(false);
              onEdited();
            }}
            orderId={order.id}
            initialData={{ buyerName: order.buyer.name, buyerEmail: order.buyer.email, buyerPhone: order.buyer.phone, shippingAddress: address }}
          />
        </>
      ) : null}

      <NCMSuccessModal
        visible={actions.showSuccessModal}
        ncmOrderId={actions.ncmOrderId}
        onDone={() => {
          actions.setShowSuccessModal(false);
          onShipped();
        }}
        onClose={() => {
          actions.setShowSuccessModal(false);
          onEdited();
        }}
      />
    </>
  );
}

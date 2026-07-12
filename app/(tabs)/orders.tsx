import { FullScreenLoader } from "@/components/atoms/FullScreenLoader";
import { GuestGate } from "@/components/guest/GuestGate";
import { BagIcon, PlusIcon } from "@/components/icons";
import { TabScreenLayout } from "@/components/layouts/TabScreenLayout";
import type { OrderItem } from "@/components/orders";
import {
  OrderCard,
  OrderEmptyState,
  OrderFilterBar,
  StatusFilter,
} from "@/components/orders";
import { Typography } from "@/components/ui/Typography";
import { useAuth } from "@/contexts/AuthContext";
import { useTour } from "@/contexts/TourContext";
import { getOrdersByBuyer, getOrdersBySeller } from "@/lib/database-helpers";
import { useAppSelector } from "@/store/hooks";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";

type OrderMode = "selling" | "buying";

// ─────────────── Order / Purchase toggle ───────────────
// "selling" = orders the user received as a seller → labelled "Order"
// "buying"  = orders the user placed as a buyer    → labelled "Purchase"
const MODE_LABEL: Record<OrderMode, string> = {
  selling: "Order",
  buying: "Purchase",
};

function OrderModeToggle({
  mode,
  onChange,
}: {
  mode: OrderMode;
  onChange: (m: OrderMode) => void;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        backgroundColor: "rgba(59,47,47,0.06)",
        borderRadius: 999,
        padding: 4,
        marginHorizontal: 16,
        marginTop: 10,
        marginBottom: 4,
      }}
    >
      {(["selling", "buying"] as OrderMode[]).map((m) => {
        const active = mode === m;
        return (
          <Pressable
            key={m}
            onPress={() => onChange(m)}
            style={{
              flex: 1,
              alignItems: "center",
              justifyContent: "center",
              paddingVertical: 9,
              borderRadius: 999,
              backgroundColor: active ? "#3B2F2F" : "transparent",
            }}
          >
            <Typography
              variation="label"
              style={{
                fontSize: 13,
                color: active ? "#FFFFFF" : "rgba(59,47,47,0.7)",
              }}
            >
              {MODE_LABEL[m]}
            </Typography>
          </Pressable>
        );
      })}
    </View>
  );
}

// // ─────────────── Guide banner ───────────────
// function GuideBanner({ onDismiss }: { onDismiss: () => void }) {
//   return (
//     <View
//       style={{
//         flexDirection: "row",
//         alignItems: "center",
//         backgroundColor: "#FFFBEB",
//         borderRadius: 14,
//         padding: 14,
//         borderWidth: 1,
//         borderColor: "#FDE68A",
//       }}
//     >
//       <TouchableOpacity
//         style={{ flexDirection: "row", alignItems: "center", flex: 1 }}
//         activeOpacity={0.7}
//         onPress={() =>
//           Linking.openURL(
//             "https://www.thriftverse.shop/blogs/how-to-handle-orders",
//           )
//         }
//       >
//         <View
//           style={{
//             width: 40,
//             height: 40,
//             borderRadius: 12,
//             backgroundColor: "#FEF3C7",
//             alignItems: "center",
//             justifyContent: "center",
//             marginRight: 12,
//           }}
//         >
//           <ReceiptIcon width={20} height={20} color="#D97706" />
//         </View>
//         <View style={{ flex: 1 }}>
//           <Typography variation="label" style={{ fontSize: 14, color: "#92400E" }}>
//             New to selling?
//           </Typography>
//           <Typography variation="body-sm" style={{ fontSize: 12, color: "#A16207", marginTop: 2 }}>
//             Learn how to handle orders step by step
//           </Typography>
//         </View>
//         <ArrowUpRightIcon width={14} height={14} color="#D97706" style={{ marginRight: 8 }} />
//       </TouchableOpacity>
//       <TouchableOpacity
//         onPress={onDismiss}
//         hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
//         activeOpacity={0.6}
//       >
//         <XIcon width={14} height={14} color="#D97706" />
//       </TouchableOpacity>
//     </View>
//   );
// }

// ─────────────── Screen ───────────────
export default function OrdersScreen() {
  const { user, isGuest } = useAuth();
  const router = useRouter();
  const { filter: filterParam } = useLocalSearchParams<{ filter?: string }>();
  const {
    isActive,
    isTransitioning,
    currentStep,
    registerTarget,
    measureAndSetSpotlight,
  } = useTour();
  const ordersListRef = useRef<View>(null);

  // Default the initial Orders tab view to match the dashboard mode so a
  // buyer-view user lands on "Purchase" and a seller-view user lands on "Order".
  const homeMode = useAppSelector((state) => state.ui.homeMode);
  const [items, setItems] = useState<OrderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<OrderMode>(
    homeMode === "buyer" ? "buying" : "selling",
  );
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("pending");
  // const [showGuideBanner, setShowGuideBanner] = useState(false);

  // useEffect(() => {
  //   AsyncStorage.getItem("@thriftverse_seen_order_guide").then((val) => {
  //     if (val !== "true") setShowGuideBanner(true);
  //   });
  // }, []);

  // const dismissGuideBanner = () => {
  //   setShowGuideBanner(false);
  //   AsyncStorage.setItem("@thriftverse_seen_order_guide", "true");
  // };

  useEffect(() => {
    const valid: StatusFilter[] = [
      "all",
      "pending",
      "processing",
      "completed",
      "refund_requested",
      "cancelled",
      "refunded",
    ];
    if (valid.includes(filterParam as StatusFilter)) {
      setStatusFilter(filterParam as StatusFilter);
    }
  }, [filterParam]);

  // ── Data fetching ──
  const loadData = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    try {
      // ── Buying view: orders where the current user is the buyer ──
      if (mode === "buying") {
        const buyRes = await getOrdersByBuyer(user.email ?? "");
        if (!buyRes.success) {
          setItems([]);
          return;
        }
        const mappedBuys: OrderItem[] = buyRes.data.map((order: any) => {
          const shippingFee = order.shipping_fee || 0;
          const productPrice = (order.amount || 0) - shippingFee;
          const itemsSubtotal = order.items_subtotal ?? productPrice;
          const discountedItemsTotal =
            order.discounted_items_total ?? itemsSubtotal;
          const offerDiscountAmount =
            order.offer_discount_amount ??
            Math.max(
              0,
              Math.round((itemsSubtotal - discountedItemsTotal) * 100) / 100,
            );
          const storeName =
            order.seller?.store_username ||
            order.seller?.name ||
            "Store";

          return {
            id: order.id,
            type: "order" as const,
            order_code: order.order_code || order.transaction_code || null,
            product_title: order.product?.title || "Order Item",
            product_image: order.product?.cover_image || null,
            // Shown via counterpartyLabel="Seller" on the card.
            buyer_name: storeName,
            amount: productPrice,
            shipping_fee: shippingFee,
            payment_method: order.payment_method || "COD",
            status: order.status || "pending",
            created_at: order.created_at || new Date().toISOString(),
            quantity: order.quantity || 1,
            items_count: 1,
            items_subtotal: itemsSubtotal,
            discounted_items_total: discountedItemsTotal,
            offer_code_text: order.offer_code_text || null,
            offer_discount_percent: order.offer_discount_percent || null,
            offer_discount_amount: offerDiscountAmount,
            originalId: order.id,
          };
        });
        setItems(mappedBuys);
        return;
      }

      const result = await getOrdersBySeller(user.id);
      if (!result.success) {
        setItems([]);
        return;
      }

      const mapped: OrderItem[] = result.data.map((order: any) => {
        const shippingFee = order.shipping_fee || 0;
        const productPrice = (order.amount || 0) - shippingFee;
        const isMultiProduct = !order.product_id;
        const isCustomOrder = !!order.shipping_address?.is_custom_order;
        const hasOrderItems = order.order_items?.length > 0;

        let productTitle = order.product?.title || "Order Item";
        let productImage = order.product?.cover_image || null;
        let itemsCount = 1;

        if ((isMultiProduct || isCustomOrder) && hasOrderItems) {
          const first = order.order_items[0];
          productTitle =
            order.order_items.length > 1
              ? `${first.product_name} + ${order.order_items.length - 1} more`
              : first.product_name;
          productImage = first.cover_image;
          itemsCount = order.order_items.length;
        } else if (isMultiProduct && !hasOrderItems) {
          productTitle = `${order.quantity} items`;
          itemsCount = order.quantity || 1;
        }

        const itemsSubtotal = order.items_subtotal ?? productPrice;
        const discountedItemsTotal =
          order.discounted_items_total ?? itemsSubtotal;
        const offerDiscountAmount =
          order.offer_discount_amount ??
          Math.max(
            0,
            Math.round((itemsSubtotal - discountedItemsTotal) * 100) / 100,
          );

        return {
          id: order.id,
          type: "order" as const,
          order_code: order.order_code || order.transaction_code || null,
          product_title: productTitle,
          product_image: productImage,
          buyer_name: order.buyer_name || "Customer",
          amount: productPrice,
          shipping_fee: shippingFee,
          payment_method: order.payment_method || "eSewa",
          status: order.status || "pending",
          created_at: order.created_at || new Date().toISOString(),
          quantity: order.quantity || 1,
          items_count: itemsCount,
          items_subtotal: itemsSubtotal,
          discounted_items_total: discountedItemsTotal,
          offer_code_text: order.offer_code_text || null,
          offer_discount_percent: order.offer_discount_percent || null,
          offer_discount_amount: offerDiscountAmount,
          originalId: order.id,
        };
      });

      setItems(mapped);
    } catch (err) {
      console.error("Error loading orders:", err);
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [user, mode]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      loadData();
    }, [loadData]),
  );

  // Switching Selling/Buying refetches immediately (not just on focus).
  useEffect(() => {
    setLoading(true);
    setStatusFilter("pending");
    loadData();
  }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    registerTarget("orders_list", ordersListRef);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useFocusEffect(
    useCallback(() => {
      if (isActive && currentStep?.key === "orders_list") {
        measureAndSetSpotlight("orders_list");
      }
    }, [isActive, currentStep, measureAndSetSpotlight]),
  );

  // Re-attempt after data loads — ordersListRef View only renders once loading=false.
  useEffect(() => {
    if (loading || !isActive || isTransitioning) return;
    if (currentStep?.key === "orders_list") {
      measureAndSetSpotlight("orders_list");
    }
  }, [
    loading,
    isActive,
    isTransitioning,
    currentStep?.key,
    measureAndSetSpotlight,
  ]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Derived state ──
  const counts: Record<StatusFilter, number> = {
    all: items.length,
    pending: items.filter((i) => i.status === "pending").length,
    processing: items.filter((i) => i.status === "processing").length,
    completed: items.filter((i) => i.status === "completed").length,
    refund_requested: items.filter((i) => i.status === "refund_requested")
      .length,
    cancelled: items.filter((i) => i.status === "cancelled").length,
    refunded: items.filter((i) => i.status === "refunded").length,
  };

  const filteredItems =
    statusFilter === "all"
      ? items
      : items.filter((i) => i.status === statusFilter);

  const activeFilterLabel =
    statusFilter === "all"
      ? "All"
      : statusFilter.charAt(0).toUpperCase() + statusFilter.slice(1);

  const stickyHeader = (
    <View>
      <OrderModeToggle mode={mode} onChange={setMode} />
      <OrderFilterBar
        active={statusFilter}
        counts={counts}
        onChange={setStatusFilter}
      />
    </View>
  );

  const createOrderButton = __DEV__ && mode === "selling" ? (
    <Pressable
      onPress={() => router.push("/order/custom-order")}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      className="p-1"
    >
      <PlusIcon width={22} height={22} color="#3B2F2F" />
    </Pressable>
  ) : null;

  if (isGuest) {
    return (
      <GuestGate
        title="Sign in to see your orders"
        description="Track your purchases and sales once you create an account or sign in."
        icon={<BagIcon width={28} height={28} color="#3B2F2F" />}
      />
    );
  }

  // ── Loading ──
  if (loading) {
    return (
      <TabScreenLayout
        title="Orders"
        headerVariant="light"
        stickyComponent={stickyHeader}
        scrollable={false}
        rightComponent={createOrderButton}
      >
        <FullScreenLoader message="Loading orders..." />
      </TabScreenLayout>
    );
  }

  return (
    <TabScreenLayout
      title="Orders"
      headerVariant="light"
      stickyComponent={stickyHeader}
      onRefresh={loadData}
      rightComponent={createOrderButton}
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, gap: 12 }}
    >
      {/* {showGuideBanner && <GuideBanner onDismiss={dismissGuideBanner} />} */}

      <View ref={ordersListRef} collapsable={false} style={{ gap: 12 }}>
        {filteredItems.length === 0 ? (
          <OrderEmptyState filterLabel={activeFilterLabel} />
        ) : (
          filteredItems.map((item) => (
            <OrderCard
              key={item.id}
              item={item}
              counterpartyLabel={mode === "buying" ? "Seller" : "Buyer"}
              onPress={() =>
                router.push(
                  mode === "buying"
                    ? `/purchase/${item.originalId}`
                    : `/order/${item.originalId}`,
                )
              }
            />
          ))
        )}
      </View>
    </TabScreenLayout>
  );
}

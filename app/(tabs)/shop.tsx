import { StoreShopScreen } from "@/components/store-shop";
import React from "react";

/**
 * My Shop — registered only in Seller view (lib/tab-routes → STORE_ONLY_ROUTES),
 * so a closet account never reaches it.
 */
export default function ShopScreen() {
  return <StoreShopScreen />;
}

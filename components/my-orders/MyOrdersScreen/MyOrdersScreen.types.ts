/** "offers" only shows while Make an offer is switched on. */
export type MyOrdersTab = "buying" | "selling" | "offers";

export interface MyOrdersScreenProps {
  initialTab: MyOrdersTab;
}

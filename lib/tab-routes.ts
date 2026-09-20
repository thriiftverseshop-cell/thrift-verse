/**
 * Which bottom tabs each layout shows, in what order, and which tab routes
 * open full-screen instead. One place, so the tab bars, the route file and the
 * tests agree. Pure — no React.
 *
 *   Closet layout  Home · Explore · Reels · Profile
 *                  (List an item and Earnings open full-screen)
 *   Store, Seller  Home · Shop · + · Orders · Profile   (Flow 02 v4)
 *                  "+" opens the Create sheet rather than a tab; Shop holds
 *                  the store's own products and reels; Earnings opens
 *                  full-screen, reached from Home, Profile and Settings.
 *
 * Seller view has no Reels *feed* tab: a store watches reels in Buyer view.
 * The route stays registered, so a link to it still resolves.
 */

export type TabRoute = "home" | "explore" | "reels" | "profile" | "orders" | "product" | "earnings" | "shop";

export const CLOSET_TAB_ORDER: readonly TabRoute[] = ["home", "explore", "reels", "profile"];
export const STORE_TAB_ORDER: readonly TabRoute[] = ["home", "shop", "product", "orders", "profile"];

/**
 * Registered in both layouts — Home first, so it stays the initial route.
 * Screens open some of these as full-screen routes even when the bar hides them.
 */
export const SHARED_ROUTES: readonly TabRoute[] = ["home", "orders", "product", "reels", "profile", "earnings"];
/** Only the closet layout registers these; Seller view reaches Explore at /browse. */
export const CLOSET_ONLY_ROUTES: readonly TabRoute[] = ["explore"];
/** Only Seller view registers these. */
export const STORE_ONLY_ROUTES: readonly TabRoute[] = ["shop"];

/** Left-to-right bar order for a layout. */
export function tabOrder(isClosetLayout: boolean): readonly TabRoute[] {
  return isClosetLayout ? CLOSET_TAB_ORDER : STORE_TAB_ORDER;
}

/** Tab routes that open full-screen, with the bar hidden and a back button. */
export function barlessRoutes(isClosetLayout: boolean): readonly TabRoute[] {
  return isClosetLayout ? ["product", "earnings"] : ["earnings"];
}

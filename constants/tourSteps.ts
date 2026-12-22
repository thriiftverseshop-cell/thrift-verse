/**
 * The Home guide: a few spotlights shown once, the first time a signed-in
 * account lands on Home after onboarding. Only the features people miss —
 * where to search, where to sell, and that every seller gets their own
 * website at {username}.thriftverse.shop.
 *
 * A step with a `screen` opens that tab first (contexts/TourContext), so the
 * closet guide walks Home → Explore → Reels → Profile and shows each page for
 * real. A step with a `sheet` also shows that sheet (the profile's Create
 * sheet, drawn by TourOverlay) and is spotlit inside it. A step without a screen stays on whatever
 * tab is showing (tab-bar buttons are on every tab).
 *
 * Anchors: home_search / home_storefront / home_setup live in the Home
 * screens (hooks/useHomeTour); explore_browse in Explore's DiscoveryView;
 * reels_feed is the Reels feed; profile_create / profile_link in the closet
 * ProfileHeader; create_options in the CreateSheet; tab_* are the tab-bar
 * buttons, keyed by route.
 */

import { STORE_DOMAIN } from "@/lib/open-store";

export type TourStepKey =
  | "home_search"
  | "home_storefront"
  | "home_setup"
  | "explore_browse"
  | "reels_feed"
  | "profile_create"
  | "create_options"
  | "profile_link"
  | "tab_explore"
  | "tab_reels"
  | "tab_profile"
  | "tab_product"
  | "tab_shop"
  | "tab_orders";

/** The tab a step is shown on. */
export type TourScreen = "home" | "explore" | "reels" | "profile";

/** A sheet a step opens over its screen. */
export type TourSheet = "create";

export interface TourStep {
  key: TourStepKey;
  /** Opened before the spotlight; absent = stay on the current tab. */
  screen?: TourScreen;
  /** Opened over the screen; the spotlight is drawn inside it. */
  sheet?: TourSheet;
  title: string;
  description: string;
  tooltipPlacement: "below" | "above";
  /** Round tab buttons get a round ring; sections get the card radius. */
  shape: "circle" | "card";
}

export interface TourStepOptions {
  /** The account's own link if seller setup is done, else null. */
  shopHost: string | null;
  /** Reels on: the tab exists and "+" offers a reel. */
  reelsEnabled: boolean;
}

/** `name.thriftverse.shop`, or a placeholder until seller setup picks the name. */
function linkText(shopHost: string | null): string {
  return shopHost ?? `yourname.${STORE_DOMAIN}`;
}

/** Closet layout: Home · Explore · Reels · Profile — the guide opens each. */
export function closetTourSteps({ shopHost, reelsEnabled }: TourStepOptions): TourStep[] {
  const steps: TourStep[] = [
    {
      key: "home_search",
      screen: "home",
      title: "Find anything",
      description: "Search clothes, shoes, brands and stores from sellers across Nepal.",
      tooltipPlacement: "below",
      shape: "card",
    },
    {
      key: "explore_browse",
      screen: "explore",
      title: "Explore",
      description: "Browse every listing here. Pick Women, Men or Kids, a category, then a type or brand.",
      tooltipPlacement: "below",
      shape: "card",
    },
  ];
  if (reelsEnabled) {
    steps.push({
      key: "reels_feed",
      screen: "reels",
      title: "Watch & shop",
      description: "Short videos from closets and stores. Swipe up for the next one, and tap a tagged item to buy it.",
      // The whole feed is lit, so the card sits at the bottom over it.
      tooltipPlacement: "below",
      shape: "card",
    });
  }
  steps.push({
    key: "profile_create",
    screen: "profile",
    title: "Sell your clothes",
    description: shopHost
      ? "This is your profile. Tap List item whenever you want to sell."
      : `This is your profile. Tap List item whenever you want to sell — once you're set up, your closet gets its own website: ${linkText(null)}`,
    tooltipPlacement: "below",
    shape: "card",
  });
  // With reels off, "List item" goes straight to the listing form: there's no sheet to show.
  if (reelsEnabled) {
    steps.push({
      key: "create_options",
      screen: "profile",
      sheet: "create",
      title: "List an item or post a reel",
      description: "Pick one: list an item with photos and a price, or post a reel that tags one so buyers can shop it.",
      tooltipPlacement: "above",
      shape: "card",
    });
  }
  if (shopHost) {
    steps.push({
      key: "profile_link",
      screen: "profile",
      title: "Your closet's website",
      description: `${shopHost} — tap it to copy, then paste it in your Instagram or TikTok bio, or send it to buyers. The share button sends it too.`,
      tooltipPlacement: "below",
      shape: "card",
    });
  }
  return steps;
}

/** Seller view: Home · Shop · + · Orders · Profile. */
export function storeTourSteps({ shopHost, reelsEnabled }: TourStepOptions): TourStep[] {
  return [
    {
      key: "tab_product",
      title: "Add a product",
      description: reelsEnabled
        ? "Tap + to list a product with photos and a price, or post a reel."
        : "Tap + to list a product with photos and a price.",
      tooltipPlacement: "above",
      shape: "circle",
    },
    shopHost
      ? {
          key: "home_storefront",
          screen: "home",
          title: "Your store website",
          description: `${shopHost} is your own store page. Put it in your Instagram and TikTok bio — buyers order straight from it.`,
          tooltipPlacement: "below",
          shape: "card",
        }
      : {
          key: "home_setup",
          screen: "home",
          title: "Get your store website",
          description: `Finish setup to start selling and get your own link: ${linkText(null)}`,
          tooltipPlacement: "below",
          shape: "card",
        },
    {
      key: "tab_shop",
      title: "My Shop",
      description: reelsEnabled
        ? "Everything you've listed, products and reels, in one place to manage."
        : "Everything you've listed, in one place to manage.",
      tooltipPlacement: "above",
      shape: "circle",
    },
    {
      key: "tab_orders",
      title: "Orders",
      description: "New orders land here. Accept, pack and ship them from one list.",
      tooltipPlacement: "above",
      shape: "circle",
    },
  ];
}

const TAB_KEYS: Partial<Record<string, TourStepKey>> = {
  explore: "tab_explore",
  reels: "tab_reels",
  profile: "tab_profile",
  product: "tab_product",
  shop: "tab_shop",
  orders: "tab_orders",
};

/** The guide anchor for a tab-bar button, by route name; null if no step points at it. */
export function tabTourKey(routeName: string): TourStepKey | null {
  return TAB_KEYS[routeName] ?? null;
}

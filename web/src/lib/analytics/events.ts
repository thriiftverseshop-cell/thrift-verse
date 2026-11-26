import { sendGAEvent } from "@next/third-parties/google";

// ──────────────────────────────────────────────
// Event definitions
// Add or remove events here as tracking needs change.
//
// The ecommerce events use GA4's reserved names and parameter shapes
// deliberately: only those exact names populate GA4's built-in ecommerce
// reports, where a custom name produces an event you must build every report
// for by hand. Add a name here only alongside the code that fires it.
//
// Still missing: `purchase`. It needs to fire on the confirmed-payment path,
// not the place-order click, so a cancelled eSewa redirect is not counted as
// revenue - without it GA4's monetisation reports stay empty and organic
// conversion cannot be measured.
// ──────────────────────────────────────────────

export const AnalyticsEvents = {
  // Checkout funnel (custom)
  CHECKOUT_START: "checkout_start",
  PAYMENT_METHOD_SELECT: "payment_method_select",
  PLACE_ORDER: "place_order",

  // Buyer requests (custom): the "can't find it" funnel
  REQUEST_STARTED: "request_started",
  REQUEST_SUBMITTED: "request_submitted",

  // GA4 recommended ecommerce events - reserved names, do not rename
  VIEW_ITEM: "view_item",
  ADD_TO_CART: "add_to_cart",
  BEGIN_CHECKOUT: "begin_checkout",
  SEARCH: "search",
} as const;

type EventName = (typeof AnalyticsEvents)[keyof typeof AnalyticsEvents];

// ──────────────────────────────────────────────
// Event parameter types
// ──────────────────────────────────────────────

/** GA4 ecommerce item shape. Field names are GA4's, not ours. */
export interface AnalyticsItem {
  item_id: string;
  item_name: string;
  item_category?: string;
  item_brand?: string;
  price?: number;
  quantity?: number;
}

type EventParams = {
  [AnalyticsEvents.CHECKOUT_START]: {
    store_id: string;
    item_count?: number;
  };
  [AnalyticsEvents.PAYMENT_METHOD_SELECT]: {
    method: "esewa" | "cod" | "fonepay";
  };
  [AnalyticsEvents.PLACE_ORDER]: {
    payment_method: "esewa" | "cod" | "fonepay";
    total_amount?: number;
    currency?: string;
  };
  [AnalyticsEvents.VIEW_ITEM]: {
    currency: string;
    value: number;
    items: AnalyticsItem[];
  };
  [AnalyticsEvents.ADD_TO_CART]: {
    currency: string;
    value: number;
    items: AnalyticsItem[];
  };
  [AnalyticsEvents.BEGIN_CHECKOUT]: {
    currency: string;
    value: number;
    items: AnalyticsItem[];
  };
  [AnalyticsEvents.SEARCH]: {
    search_term: string;
  };
  [AnalyticsEvents.REQUEST_STARTED]: {
    search_term: string;
  };
  [AnalyticsEvents.REQUEST_SUBMITTED]: {
    category: string;
  };
};

// ──────────────────────────────────────────────
// Track function - type-safe wrapper around sendGAEvent
// ──────────────────────────────────────────────

export function trackEvent<T extends EventName>(
  event: T,
  params: T extends keyof EventParams ? EventParams[T] : never
) {
  try {
    sendGAEvent("event", event, params);
  } catch {
    // Analytics should never block user functionality
  }
}

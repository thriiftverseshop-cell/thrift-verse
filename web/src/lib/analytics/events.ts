import { sendGAEvent } from "@next/third-parties/google";
import {
  ClarityEvents,
  trackClarity,
  type ClarityEvent,
  type ClarityTags,
} from "./clarity";
import { trackMeta, type MetaStandardEvent } from "./meta-events";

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
  const metaEvent = GA_TO_META[event];
  if (metaEvent) trackMeta(metaEvent, metaParamsFor(params));
  // Clarity takes the name only: it marks the moment in the recording so
  // sessions can be filtered by it. The details stay in GA4.
  const clarityEvent = GA_TO_CLARITY[event];
  if (clarityEvent) trackClarity(clarityEvent, clarityTagsFor(params));
}

// The payment method is the one GA4 detail worth a Clarity label: it filters
// recordings to "sessions that chose eSewa".
function clarityTagsFor(params: object): ClarityTags | undefined {
  const p = params as { method?: unknown; payment_method?: unknown };
  const method = p.method ?? p.payment_method;
  return method === "esewa" || method === "fonepay" || method === "cod"
    ? { payment_method: method }
    : undefined;
}

// GA4 names are fixed by Google's reports; Clarity uses the names the app
// shares. null = GA4-only, already covered by another Clarity event.
const GA_TO_CLARITY: Record<EventName, ClarityEvent | null> = {
  [AnalyticsEvents.CHECKOUT_START]: ClarityEvents.CHECKOUT_STARTED,
  [AnalyticsEvents.PAYMENT_METHOD_SELECT]: ClarityEvents.PAYMENT_METHOD_SELECTED,
  [AnalyticsEvents.PLACE_ORDER]: ClarityEvents.PLACE_ORDER_CLICKED,
  [AnalyticsEvents.REQUEST_STARTED]: ClarityEvents.REQUEST_ITEM_STARTED,
  [AnalyticsEvents.REQUEST_SUBMITTED]: ClarityEvents.REQUEST_ITEM_SUBMITTED,
  [AnalyticsEvents.VIEW_ITEM]: ClarityEvents.PRODUCT_VIEWED,
  [AnalyticsEvents.ADD_TO_CART]: ClarityEvents.ADD_TO_CART,
  [AnalyticsEvents.BEGIN_CHECKOUT]: null,
  [AnalyticsEvents.SEARCH]: ClarityEvents.SEARCH,
};

// Meta's standard events for the same moments. Purchase is not here: it is
// reported from the order page (TrackMetaPurchase), once the order exists.
const GA_TO_META: Partial<Record<EventName, MetaStandardEvent>> = {
  [AnalyticsEvents.VIEW_ITEM]: "ViewContent",
  [AnalyticsEvents.ADD_TO_CART]: "AddToCart",
  [AnalyticsEvents.BEGIN_CHECKOUT]: "InitiateCheckout",
  [AnalyticsEvents.SEARCH]: "Search",
};

function metaParamsFor(params: object) {
  const p = params as {
    currency?: string;
    value?: number;
    items?: AnalyticsItem[];
    search_term?: string;
  };
  if (p.search_term !== undefined) return { search_string: p.search_term };
  return {
    content_ids: p.items?.map((item) => item.item_id),
    content_type: "product" as const,
    value: p.value,
    currency: p.currency,
    num_items: p.items?.reduce((sum, item) => sum + (item.quantity ?? 1), 0),
  };
}

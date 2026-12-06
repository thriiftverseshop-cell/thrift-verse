// Microsoft Clarity's browser API. The script itself is loaded by
// _components/analytics/Clarity.tsx; until it has loaded (or outside
// production) window.clarity is missing and these calls do nothing.

declare global {
  interface Window {
    clarity?: ((...args: unknown[]) => void) & { q?: unknown[] }
  }
}

/**
 * Every Clarity event the website sends. Names match the app's
 * (lib/analytics/events.ts) wherever the same thing happens on both, so one
 * Clarity filter works for both projects.
 *
 * Rules for adding to it:
 * - snake_case, past tense for something that happened ("order_placed").
 * - Fire on success, not on the click: `order_placed` once the order exists.
 * - Never put an email, phone, address, amount or anything the user typed into
 *   a name or a tag. Tags take a fixed set of values (see ClarityTags).
 *
 * Events that GA4 also needs go through trackEvent() in ./events, which
 * forwards them here under these names (see GA_TO_CLARITY there).
 */
export const ClarityEvents = {
  // Browsing and search
  SEARCH: "search",
  SEARCH_NO_RESULTS: "search_no_results",
  FILTER_APPLIED: "filter_applied",
  CATEGORY_SELECTED: "category_selected",
  DISTRICT_SELECTED: "district_selected",
  SMART_SEARCH_USED: "smart_search_used",
  THRIFT_BUDDY_USED: "thrift_buddy_used",

  // Products and stores
  PRODUCT_VIEWED: "product_viewed",
  PRODUCT_IMAGE_SWIPED: "product_image_swiped",
  PRODUCT_SHARED: "product_shared",
  STORE_VIEWED: "store_viewed",
  STORE_SHARED: "store_shared",

  // Watch (reels)
  REEL_VIEWED: "reel_viewed",
  REEL_WATCHED_FULL: "reel_watched_full",
  REEL_PRODUCT_TAPPED: "reel_product_tapped",
  REEL_SHARED: "reel_shared",
  // The desktop "Shop this reel" sheet opened.
  REEL_SHOP_OPENED: "reel_shop_opened",

  // Cart, checkout and payment
  ADD_TO_CART: "add_to_cart",
  REMOVE_FROM_CART: "remove_from_cart",
  CHECKOUT_STARTED: "checkout_started",
  OFFER_CODE_APPLIED: "offer_code_applied",
  OFFER_CODE_FAILED: "offer_code_failed",
  PAYMENT_METHOD_SELECTED: "payment_method_selected",
  PLACE_ORDER_CLICKED: "place_order_clicked",
  PAYMENT_STARTED: "payment_started",
  PAYMENT_SUCCESS: "payment_success",
  PAYMENT_FAILED: "payment_failed",
  PAYMENT_CANCELLED: "payment_cancelled",
  ORDER_PLACED: "order_placed",

  // After the order
  ORDER_VIEWED: "order_viewed",
  ORDER_TRACKED: "order_tracked",
  // The order page's mobile-number gate opened.
  ORDER_UNLOCKED: "order_unlocked",
  // "I haven't received it" sent from the order page.
  REPORT_ISSUE_SUBMITTED: "report_issue_submitted",
  REQUEST_ITEM_STARTED: "request_item_started",
  REQUEST_ITEM_SUBMITTED: "request_item_submitted",

  // Selling
  START_SELLING_CLICKED: "start_selling_clicked",
  FOUNDER_CIRCLE_APPLIED: "founder_circle_applied",

  // Campaigns
  CAMPAIGN_VIEWED: "campaign_viewed",
  CAMPAIGN_ENTRY_STARTED: "campaign_entry_started",
  CAMPAIGN_ENTRY_SUBMITTED: "campaign_entry_submitted",
  VOTE_CAST: "vote_cast",

  // Account and support
  HELP_OPENED: "help_opened",
  CONTACT_FORM_SENT: "contact_form_sent",
  ACCOUNT_DELETE_REQUESTED: "account_delete_requested",
  APP_DOWNLOAD_CLICKED: "app_download_clicked",

  // Things going wrong
  ERROR_SHOWN: "error_shown",
  EMPTY_STATE_SEEN: "empty_state_seen",
} as const

export type ClarityEvent = (typeof ClarityEvents)[keyof typeof ClarityEvents]

/**
 * Session labels an event may set, each with its allowed values. They filter
 * recordings ("sessions that paid with eSewa"), so they hold only fixed
 * choices, never free text.
 */
export type ClarityTags = {
  payment_method?: 'esewa' | 'fonepay' | 'cod'
  ad_placement?: string // a placement key such as "home_hero"
  share_target?: 'product' | 'store' | 'reel'
  entry_point?: string // a fixed code-side name like "header", never user text
}

/** Marks a moment in the Clarity recording. Never throws. */
export function trackClarity(event: ClarityEvent, tags?: ClarityTags) {
  try {
    if (tags) {
      for (const [key, value] of Object.entries(tags)) {
        if (value) window.clarity?.('set', key, value)
      }
    }
    window.clarity?.('event', event)
  } catch {
    // Analytics should never block user functionality
  }
}

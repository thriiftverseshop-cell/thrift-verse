import { setClaritySessionTag, trackClarityEvent } from "./clarity";

/**
 * Every event the app tracks, in one place. Screens call `track()` with one of
 * these names, never a string of their own, so a typo fails the type check
 * and the website (web/src/lib/analytics/clarity.ts) can share the same names.
 *
 * Rules for adding to it:
 * - snake_case, past tense for something that happened ("listing_published").
 * - Fire on success, not on the tap: `order_placed` after the order exists.
 * - Never put an email, phone, address, amount or anything the user typed into
 *   a name or a tag. Tags take a fixed set of values (see EventTags).
 */
export const Events = {
  // Sign up and log in
  SIGNUP_STARTED: "signup_started",
  SIGNUP_COMPLETED: "signup_completed",
  LOGIN_SUCCESS: "login_success",
  LOGIN_FAILED: "login_failed",
  GOOGLE_LOGIN: "google_login",
  FORGOT_PASSWORD_STARTED: "forgot_password_started",
  PASSWORD_RESET_DONE: "password_reset_done",
  LOGOUT: "logout",

  // Browsing and search
  SEARCH: "search",
  SEARCH_NO_RESULTS: "search_no_results",
  FILTER_APPLIED: "filter_applied",
  CATEGORY_SELECTED: "category_selected",
  DISTRICT_SELECTED: "district_selected",
  AD_CLICKED: "ad_clicked",
  CAMPAIGN_POPUP_SHOWN: "campaign_popup_shown",
  CAMPAIGN_POPUP_CLICKED: "campaign_popup_clicked",
  PICKED_FOR_YOU_SET: "picked_for_you_set",

  // Products and stores
  PRODUCT_VIEWED: "product_viewed",
  PRODUCT_IMAGE_SWIPED: "product_image_swiped",
  PRODUCT_SHARED: "product_shared",
  STORE_VIEWED: "store_viewed",
  STORE_SHARED: "store_shared",
  STORE_LINK_COPIED: "store_link_copied",
  PRODUCT_SAVED: "product_saved",
  PRODUCT_UNSAVED: "product_unsaved",
  FOLLOW: "follow",
  UNFOLLOW: "unfollow",

  // Reels
  REEL_VIEWED: "reel_viewed",
  REEL_WATCHED_FULL: "reel_watched_full",
  REEL_PRODUCT_TAPPED: "reel_product_tapped",
  REEL_SHARED: "reel_shared",
  REEL_UPLOAD_STARTED: "reel_upload_started",
  REEL_PUBLISHED: "reel_published",
  REEL_EDITED: "reel_edited",
  REEL_DELETED: "reel_deleted",

  // Make an offer
  OFFER_SENT: "offer_sent",
  OFFER_COUNTERED: "offer_countered",
  OFFER_ACCEPTED: "offer_accepted",
  OFFER_DECLINED: "offer_declined",
  OFFER_WITHDRAWN: "offer_withdrawn",
  OFFER_CHECKOUT: "offer_checkout",

  // Checkout and payment (the app has no cart: Buy now goes straight to checkout)
  BUY_NOW: "buy_now",
  CHECKOUT_STARTED: "checkout_started",
  CHECKOUT_STEP_1: "checkout_step_1",
  CHECKOUT_STEP_2: "checkout_step_2",
  CHECKOUT_STEP_3: "checkout_step_3",
  OFFER_CODE_APPLIED: "offer_code_applied",
  OFFER_CODE_FAILED: "offer_code_failed",
  PAYMENT_METHOD_SELECTED: "payment_method_selected",
  PAYMENT_STARTED: "payment_started",
  PAYMENT_SUCCESS: "payment_success",
  PAYMENT_FAILED: "payment_failed",
  PAYMENT_CANCELLED: "payment_cancelled",
  // eSewa still not settled after the status retries: often abandoned, but it
  // can settle later, so it is neither failed nor cancelled.
  PAYMENT_UNCONFIRMED: "payment_unconfirmed",
  ORDER_PLACED: "order_placed",
  // The seller creates a custom order for a buyer.
  CUSTOM_ORDER_CREATED: "custom_order_created",
  THRIFTCOIN_PURCHASED: "thriftcoin_purchased",

  // After the order (buyer)
  ORDER_VIEWED: "order_viewed",
  ORDER_CANCELLED: "order_cancelled",
  REFUND_REQUESTED: "refund_requested",
  SELLER_REVIEW_SUBMITTED: "seller_review_submitted",
  RECEIPT_DOWNLOADED: "receipt_downloaded",
  RECEIPT_SHARED: "receipt_shared",

  // Selling (closets and stores)
  LISTING_STARTED: "listing_started",
  LISTING_PHOTO_ADDED: "listing_photo_added",
  LISTING_PUBLISHED: "listing_published",
  LISTING_EDITED: "listing_edited",
  LISTING_DELETED: "listing_deleted",
  SELLER_ORDER_OPENED: "seller_order_opened",
  SELLER_ORDER_SHIPPED: "seller_order_shipped",
  PAYOUT_REQUESTED: "payout_requested",
  // A closet finishing the deferred seller setup (payment details) to list.
  SELLER_SETUP_COMPLETED: "seller_setup_completed",
  STORE_OPEN_STARTED: "store_open_started",
  STORE_OPEN_COMPLETED: "store_open_completed",
  VERIFY_STORE_SUBMITTED: "verify_store_submitted",

  // Campaigns (Lucky Lakh)
  CAMPAIGN_VIEWED: "campaign_viewed",
  CAMPAIGN_ENTRY_STARTED: "campaign_entry_started",
  CAMPAIGN_ENTRY_SUBMITTED: "campaign_entry_submitted",
  CAMPAIGN_TOPUP_PAID: "campaign_topup_paid",
  CAMPAIGN_WHATSAPP_JOINED: "campaign_whatsapp_joined",

  // Account and support
  NOTIFICATION_OPENED: "notification_opened",
  PROFILE_EDITED: "profile_edited",
  PAYMENT_METHOD_SAVED: "payment_method_saved",
  REPORT_ISSUE_SUBMITTED: "report_issue_submitted",
  HELP_OPENED: "help_opened",
  ACCOUNT_DELETE_REQUESTED: "account_delete_requested",

  // Things going wrong
  ERROR_SHOWN: "error_shown",
  UPLOAD_FAILED: "upload_failed",
  EMPTY_STATE_SEEN: "empty_state_seen",
} as const;

/** Numbered steps of a multi-screen flow, e.g. signup_step_3. */
type StepEvent = `signup_step_${1 | 2 | 3 | 4 | 5 | 6}` | `store_open_step_${string}`;

export type AppEvent = (typeof Events)[keyof typeof Events] | StepEvent;

/**
 * Session labels an event may set, each with its allowed values. They help
 * filter recordings ("sessions that paid with eSewa"), so they hold only
 * fixed choices, never free text.
 */
export type EventTags = {
  payment_method?: "esewa" | "fonepay" | "cod" | "thriftcoin";
  ad_placement?: string; // a placement key such as "home_hero"
  share_target?: "product" | "store" | "reel";
  entry_point?: string; // a fixed code-side name like "home_banner", never user text
};

/** Marks a moment in the Clarity recording. Never throws. */
export function track(event: AppEvent, tags?: EventTags) {
  if (tags) {
    for (const [key, value] of Object.entries(tags)) {
      if (value) setClaritySessionTag(key, value);
    }
  }
  trackClarityEvent(event);
}

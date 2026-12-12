import { Platform } from "react-native";
import { setClaritySessionTag, trackClarityEvent } from "./clarity";
import { CLARITY_TAG_KEYS, cleanParams, type ActiveRole, type EventParams } from "./params";
import { currentSessionId, enqueueEvent } from "./sink";

export type { ActiveRole, EventParams } from "./params";

/**
 * Every event the app tracks, in one place. Screens call `track()` with one of
 * these names, never a string of their own, so a typo fails the type check
 * and the website (web/src/lib/analytics/clarity.ts) can share the same names.
 *
 * Each event goes to two places:
 * - Microsoft Clarity: the name only (plus the few session labels in
 *   CLARITY_TAG_KEYS), to mark the moment in a session recording.
 * - Supabase, table analytics_events (migration 083): the name with its
 *   details (EventParams), for the weekly report in "Thriftverse — Mobile App
 *   Analytics Tracking" (queries: supabase/analytics-weekly-report.sql).
 *   Where the doc names the same moment differently, the table gets the
 *   doc's name (REPORT_NAMES); Clarity keeps the name it shares with the
 *   website.
 *
 * Rules for adding to it:
 * - snake_case, past tense for something that happened ("listing_published").
 * - Fire on success, not on the tap: `order_placed` after the order exists.
 * - Details go in EventParams. Never an email, phone, address, password,
 *   message text or other private content; search terms are normalized and
 *   redacted by normalizeSearchTerm.
 */
export const Events = {
  // App usage. app_open fires on launch and on every return from the
  // background; screen views go through trackScreen().
  APP_OPEN: "app_open",
  // Buyer / seller / influencer: chosen at the end of signup, changed by the
  // influencer Buyer/Seller view switch or by a closet opening a store.
  USER_ROLE_SELECTED: "user_role_selected",
  USER_ROLE_CHANGED: "user_role_changed",

  // Welcome screen: which button a signed-out visitor chose
  WELCOME_START_THRIFTING: "welcome_start_thrifting",
  WELCOME_SIGN_IN: "welcome_sign_in",
  WELCOME_OPEN_STORE: "welcome_open_store",
  // The sheet "Start thrifting" opens
  WELCOME_EMAIL: "welcome_email",
  WELCOME_GOOGLE: "welcome_google",
  WELCOME_APPLE: "welcome_apple",
  WELCOME_GUEST: "welcome_guest",

  // Sign up. Steps are named for what they are, not numbered: the email and
  // Google/Apple paths go through different screens, so numbers would not line
  // up across them. Email path: started → details_done → email_verified →
  // completed. Google/Apple path: started → oauth_profile_done →
  // account_type_chosen → completed.
  SIGNUP_STARTED: "signup_started",
  SIGNUP_DETAILS_DONE: "signup_details_done",
  SIGNUP_EMAIL_TAKEN: "signup_email_taken",
  SIGNUP_USERNAME_TAKEN: "signup_username_taken",
  SIGNUP_CODE_SEND_FAILED: "signup_code_send_failed",
  SIGNUP_CODE_FAILED: "signup_code_failed", // wrong or expired email code
  SIGNUP_CODE_RESENT: "signup_code_resent",
  SIGNUP_EMAIL_CHANGED: "signup_email_changed", // "Change email" on the code screen
  SIGNUP_EMAIL_VERIFIED: "signup_email_verified",
  SIGNUP_OAUTH_PROFILE_DONE: "signup_oauth_profile_done",
  SIGNUP_ACCOUNT_TYPE_CHOSEN: "signup_account_type_chosen",
  // The older store wizard, reached only by Google/Apple stores and resumed
  // half-finished accounts.
  SIGNUP_STORE_DETAILS_DONE: "signup_store_details_done",
  SIGNUP_PAYMENT_DONE: "signup_payment_done",
  SIGNUP_PAYMENT_SKIPPED: "signup_payment_skipped",
  SIGNUP_REFERRAL_DONE: "signup_referral_done",
  SIGNUP_REFERRAL_SKIPPED: "signup_referral_skipped",
  SIGNUP_COMPLETED: "signup_completed",
  // Fired with signup_completed, carrying the method (email / google / apple).
  SIGN_UP: "sign_up",

  // Log in. login_success counts returning accounts only: a first Google or
  // Apple sign-in is a signup and fires signup_started instead.
  LOGIN_SUCCESS: "login_success",
  LOGIN_FAILED: "login_failed",
  // Which door, fired for new and returning accounts alike.
  GOOGLE_LOGIN: "google_login",
  APPLE_LOGIN: "apple_login",
  FORGOT_PASSWORD_STARTED: "forgot_password_started",
  PASSWORD_RESET_DONE: "password_reset_done",
  LOGOUT: "logout",

  // Browsing and search. Search events go through lib/analytics/search.ts,
  // which adds the normalized term and result counts.
  SEARCH: "search",
  SEARCH_NO_RESULTS: "search_no_results",
  SEARCH_RESULT_SELECTED: "search_result_selected",
  SEARCH_REFINED: "search_refined",
  FILTER_OPENED: "filter_opened",
  FILTER_APPLIED: "filter_applied",
  FILTER_CLEARED: "filter_cleared",
  SORT_SELECTED: "sort_selected",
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
  // The order could not be created (COD / coins) — the server said no or the
  // request failed. eSewa problems are payment_failed.
  CHECKOUT_FAILED: "checkout_failed",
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
  LISTING_EDIT_STARTED: "listing_edit_started",
  LISTING_EDITED: "listing_edited",
  // An edit changed how many pieces are in stock.
  INVENTORY_UPDATED: "inventory_updated",
  LISTING_DELETED: "listing_deleted",
  // Fired on the buyer's phone the moment an order exists, once per order:
  // the seller may not open the app for hours. seller_id says whose it is.
  SELLER_ORDER_RECEIVED: "seller_order_received",
  SELLER_ORDER_OPENED: "seller_order_opened",
  SELLER_ORDER_SHIPPED: "seller_order_shipped",
  PAYOUT_REQUESTED: "payout_requested",
  // A closet starting / finishing the deferred seller setup (payment details) to list.
  SELLER_SETUP_STARTED: "seller_setup_started",
  SELLER_SETUP_COMPLETED: "seller_setup_completed",
  STORE_OPEN_STARTED: "store_open_started",
  STORE_OPEN_COMPLETED: "store_open_completed",
  VERIFY_STORE_SUBMITTED: "verify_store_submitted",

  // Influencers. Referral links carry ?ref=<creator id>; see lib/analytics/referral.ts.
  CREATOR_PROFILE_COMPLETED: "creator_profile_completed",
  REFERRAL_LINK_CLICKED: "referral_link_clicked",
  REFERRAL_PURCHASE: "referral_purchase",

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
  // A Supabase request that failed (network or HTTP 5xx/4xx), by endpoint group.
  API_FAILED: "api_failed",
  UPLOAD_FAILED: "upload_failed",
  EMPTY_STATE_SEEN: "empty_state_seen",
} as const;

/** Steps of the open-a-store flow, e.g. store_open_step_payout. */
type StepEvent = `store_open_step_${string}`;

export type AppEvent = (typeof Events)[keyof typeof Events] | StepEvent;

/**
 * The stored name for events the tracking doc calls something else. Several
 * app events can be one doc event (a closet's seller setup and a new store
 * both finish seller onboarding); seller_type tells them apart.
 */
export const REPORT_NAMES: Partial<Record<AppEvent, string>> = {
  [Events.SEARCH]: "search_performed",
  [Events.PRODUCT_SAVED]: "wishlist_added",
  [Events.PRODUCT_UNSAVED]: "wishlist_removed",
  [Events.ORDER_PLACED]: "purchase_completed",
  [Events.LOGIN_SUCCESS]: "login",
  [Events.SIGNUP_STARTED]: "onboarding_started",
  [Events.SIGNUP_COMPLETED]: "onboarding_completed",
  [Events.SELLER_SETUP_STARTED]: "seller_onboarding_started",
  [Events.STORE_OPEN_STARTED]: "seller_onboarding_started",
  [Events.SELLER_SETUP_COMPLETED]: "seller_onboarding_completed",
  [Events.STORE_OPEN_COMPLETED]: "seller_onboarding_completed",
  [Events.LISTING_EDITED]: "listing_edit_completed",
  [Events.SELLER_ORDER_SHIPPED]: "seller_order_fulfilled",
};

export function reportEventName(event: AppEvent): string {
  return REPORT_NAMES[event] ?? event;
}

/**
 * Who and where, stored with every event: the doc asks for platform,
 * app_version and active_role on each one, and for users with several roles.
 * Kept up to date by AnalyticsSync. (user_id is stamped by the database.)
 */
type AnalyticsContext = {
  platform: string;
  appVersion: string | null;
  activeRole: ActiveRole;
  accountType: string | null;
  roles: string | null;
  screen: string | null;
  userId: string | null;
  isInfluencer: boolean;
};

const context: AnalyticsContext = {
  platform: Platform.OS,
  appVersion: null,
  activeRole: "guest",
  accountType: null,
  roles: null,
  screen: null,
  userId: null,
  isInfluencer: false,
};

export function setAnalyticsContext(next: Partial<AnalyticsContext>) {
  Object.assign(context, next);
}

export function getAnalyticsContext(): Readonly<AnalyticsContext> {
  return context;
}

/** creator_id for something an approved influencer shares; nothing for anyone else. */
export function creatorParams(): EventParams {
  return context.isInfluencer && context.userId ? { creator_id: context.userId } : {};
}

/**
 * Records one event. Never throws: analytics must not break a screen.
 * `params` are the event's details; the few that are Clarity session labels
 * (payment_method, ad_placement, share_target, entry_point) also go there.
 */
export function track(event: AppEvent, params?: EventParams) {
  try {
    if (params) {
      for (const key of CLARITY_TAG_KEYS) {
        const value = params[key];
        if (value) setClaritySessionTag(key, value);
      }
    }
    trackClarityEvent(event);
    storeEvent(reportEventName(event), params);
  } catch {
    // Analytics only.
  }
}

/**
 * Stores an event in Supabase only (no Clarity), with the who-and-where
 * columns. trackScreen uses it for screen_view; everything else goes
 * through track().
 */
export function storeEvent(name: string, params?: EventParams) {
  try {
    enqueueEvent({
      event_name: name,
      params: cleanParams(params),
      session_id: currentSessionId(),
      platform: context.platform,
      app_version: context.appVersion,
      active_role: context.activeRole,
      account_type: context.accountType,
      roles: context.roles,
      screen: params?.screen ?? context.screen,
      client_ts: new Date().toISOString(),
    });
  } catch {
    // Analytics only.
  }
}

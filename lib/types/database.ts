// Database types for Supabase tables
// Aligned with web app types

export type UserRole = "ADMIN" | "USER";
export type SubscriptionPlan = "BASIC" | "SILVER" | "GOLD";
export type OrderStatus =
  | "pending"
  | "processing"
  | "completed"
  | "refund_requested"
  | "cancelled"
  | "refunded";
export type ProductStatus = "available" | "out_of_stock";
export type ProfileStatus = "active" | "suspended" | "deleted";
export type DeletionRequestStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "completed";
export type NotificationType =
  | "new_order"
  | "order_cancelled"
  | "order_refunded"
  | "refund_requested"
  | "product_rejected"
  | "product_approved"
  | "product_comment_added"
  | "reel_comment_added"
  | "reel_live"
  | "reel_removed"
  | "new_follower"
  | "payment_approved"
  | "payment_rejected"
  | "payment_released"
  | "store_verification_approved"
  | "store_verification_rejected"
  // Influencer review (migration 080). data.href = /settings/influencer.
  | "influencer_approved"
  | "influencer_rejected"
  | "influencer_revoked"
  // Custom message sent from the admin panel's Notifications page. Carries
  // data.broadcast_id (and data.href when the admin picked a screen to open).
  | "admin_announcement"
  // Make an offer (migration 067/068). data.href = /offers/<id>.
  | "price_offer_received"
  | "price_offer_countered"
  | "price_offer_accepted"
  | "price_offer_rejected"
  | "price_offer_expired"
  | "price_offer_closed"
  | "price_offer_purchased"
  // A buyer request reached the seller board in a category you sell in. Carries
  // data.request_id and data.href (/buyer-requests/<id>).
  | "buyer_request";

// Store verification request state. `unverified` = never submitted,
// `pending` = awaiting admin review, `approved`/`rejected` = admin decision.
// On approval, `is_verified` is also set true so the store shows on explore.
export type VerificationStatus =
  | "unverified"
  | "pending"
  | "approved"
  | "rejected";

export type OwnerIdType = "citizenship" | "passport" | "national_id";

export interface AppNotification {
  id: string;
  user_id: string;
  title: string;
  body: string;
  type: NotificationType;
  data: Record<string, string>;
  is_read: boolean;
  created_at: string;
  product_id?: string;
  comment_preview?: string;
}

export interface ProfileConfig {
  status: ProfileStatus;
  requestedForDeletion: boolean;
  notifications_muted?: boolean;
}

export interface WithdrawalRecord {
  amount: number;
  settledBy: string;
  transactionId: string;
  settlementDate: string;
}

export interface ProfileRevenue {
  pendingAmount: number;
  confirmedAmount: number;
  withdrawnAmount: number;
  withdrawalHistory: WithdrawalRecord[];
}

export type PaymentRequestStatus = "pending" | "approved" | "rejected" | "released";

/** A seller's withdrawal request (payment_requests, migration 046). The admin app approves, rejects or releases it. */
export interface PaymentRequest {
  id: string;
  user_id: string;
  amount: number;
  status: PaymentRequestStatus;
  payment_method: string | null;
  account_details: Record<string, string | null> | null;
  notes: string | null;
  admin_notes: string | null;
  attachments: string[];
  transaction_id: string | null;
  processed_by: string | null;
  processed_at: string | null;
  released_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProfileOfferCodeObject {
  code: string;
  discountPercent: number;
  expiresAt: string;
  updatedAt: string;
}

export interface Profile {
  id: string;
  name: string;
  bio: string | null;
  address: string | null;
  profile_image: string | null;
  currency: string;
  store_username: string;
  role: UserRole;
  plan: SubscriptionPlan;
  config: ProfileConfig;
  seller_type: "store" | "closet" | null;
  seller_data: {
    district?: string;
    store_name?: string;
    instagram_handle?: string;
    store_image?: string | null;
    [key: string]: any;
  } | null;
  payment_username: string | null;
  payment_qr_image: string | null;
  phone_number: string | null;
  revenue: ProfileRevenue | null;
  // ThriftCoin reward balance. Owner-only in the UI (shown on the private
  // Profile tab, never on the public store view). See migration 017.
  thriftcoin: number;
  expo_push_tokens: string[];
  offer_code_object: ProfileOfferCodeObject | null;
  // Signup progress — persisted in DB so progress survives reinstalls / device switches.
  // auth_completed = account onboarding done (may enter app). Set early for "closet"
  // users at role selection; at end-of-flow for "store" users.
  auth_completed: boolean;
  // Resume cursor ONLY — never read as a completion gate (see lib/onboarding.ts).
  // Used to decide which seller-wizard screen to resume for store users mid-flow.
  signup_step: number;
  // seller_onboarding_completed = seller details done → may LIST products + get a
  // public store URL. False for closet users until they finish deferred seller setup.
  seller_onboarding_completed: boolean;
  // Verification — `is_verified` (set on admin approval) is the gate for the
  // public explore page. The fields below back the submission/review flow.
  is_verified: boolean;
  verified_at: string | null;
  verified_by: string | null;
  verification_status: VerificationStatus;
  pan_number: string | null;
  owner_id_type: OwnerIdType | null;
  owner_id_image: string | null;
  pan_doc_image: string | null;
  // Public social media profile link submitted with verification (both cases).
  social_media_link: string | null;
  verification_submitted_at: string | null;
  verification_rejection_reason: string | null;
  // When the owner answered "Do you run a store?" (migration 050). NULL on a
  // store account = ask on next launch; see lib/open-store.ts.
  store_confirmed_at: string | null;
  // Buyer picks for "Picked for you" (migration 051) — see lib/shopping-preferences.ts.
  // NULL = never asked. Absent from the row until 051 is applied.
  shopping_preferences?: Record<string, unknown> | null;
  // Generated (050): buyers may see this seller's listings — closets always,
  // stores only once is_verified. Read-only; never write it.
  listing_visible: boolean;
  // Generated (087): the saved phone isn't a Nepali mobile (96/97/98 + 8
  // digits); the app asks for a new one. Read-only; absent until 087 is applied.
  phone_needs_update?: boolean;
  // Founder Circle
  is_founder: boolean;
  is_founder_creator: boolean;
  is_founder_seller: boolean;
  founder_verified_at: string | null;
  // Influencer (migration 080) — set only by the admin's review RPCs; a guard
  // trigger puts back any change the app sends. Absent until 080 is applied.
  is_influencer?: boolean;
  influencer_approved_at?: string | null;
  created_at: string;
  updated_at: string;
}

// ── Influencer types (migration 080) ────────────────────────────────────────

/** pending → approved | rejected; an approved influencer can be revoked. */
export type InfluencerStatus = "pending" | "approved" | "rejected" | "revoked";

/** The signed-in user's own application — one row per user, re-used on resubmit. */
export interface InfluencerApplication {
  id: string;
  user_id: string;
  instagram_url: string | null;
  tiktok_url: string | null;
  other_url: string | null;
  follower_count: number;
  niche: string;
  about: string | null;
  status: InfluencerStatus;
  /** Shown to the user when the admin rejects or revokes. */
  rejection_reason: string | null;
  submitted_at: string;
  reviewed_at: string | null;
}

// ── Referral types ──────────────────────────────────────────────────────────

export interface Referral {
  id: string;
  referrer_id: string;
  referrer_email: string;
  code: string;
  created_at: string;
}

export interface ReferralUser {
  id: string;
  referral_id: string;
  referred_user_id: string;
  referred_email: string;
  commission_expires_at: string;
  created_at: string;
}

export interface OfferCode {
  id: string;
  owner_user_id: string;
  code: string;
  code_normalized: string;
  discount_percent: number;
  expires_at: string;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export type AdminOfferDiscountType = 'percent' | 'fixed';
export type AdminOfferConditionType = 'usage_cap' | 'date_window';

export interface AdminOfferCode {
  id: string;
  code: string;
  code_normalized: string;
  discount_type: AdminOfferDiscountType;
  discount_percent: number | null;
  discount_amount: number | null;
  condition_type: AdminOfferConditionType;
  max_uses: number | null;
  use_count: number;
  starts_at: string | null;
  ends_at: string | null;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface AdminOfferCodeUsage {
  id: string;
  admin_offer_code_id: string;
  order_id: string | null;
  client_user_id: string | null;
  client_email: string | null;
  items_subtotal: number;
  discount_amount: number;
  discounted_items_total: number;
  final_amount: number;
  used_at: string;
  metadata: Record<string, unknown> | null;
}

export interface OfferCodeUsage {
  id: string;
  offer_code_id: string;
  owner_user_id: string;
  client_user_id: string | null;
  client_email: string | null;
  order_id: string | null;
  items_subtotal: number;
  discount_percent: number;
  discount_amount: number;
  discounted_items_total: number;
  final_amount: number;
  used_at: string;
  metadata: Record<string, unknown> | null;
}

export type ProductVerificationStatus = 'pending' | 'verified' | 'rejected';

export type ProductCondition =
  | 'brand_new'
  | 'like_new'
  | 'gently_used'
  | 'thrifted_chic';

// A single quality statement an admin defines on a category.
export interface CategoryChecklistItem {
  id: string;
  label: string;
}

// Snapshot of one checklist item the seller saw at listing time + whether
// they confirmed it. Stored on the product, never re-derived from the
// category, so later edits to a category don't rewrite past listings.
export interface ChecklistConfirmation {
  label: string;
  checked: boolean;
}

export type CategoryFieldType = 'text' | 'number' | 'textarea';

// A structured input the seller must fill when listing in this category.
export interface CategoryField {
  id: string;
  key: string;
  label: string;
  type: CategoryFieldType;
  required: boolean;
}

export interface Category {
  id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  // Legacy generic confirm-checklist (kept for backward compatibility).
  checklist: CategoryChecklistItem[];
  // Structured listing requirements (per standards doc).
  fields: CategoryField[];
  min_photos: number;
  photo_guidance: string | null;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
  // Its sub-categories (071), every one including hidden ones, in admin order.
  // Empty until 071 is applied.
  subcategories?: Subcategory[];
  // A new listing must name its brand, or say it's unbranded (075). Missing
  // until 075 is applied — its presence is how the forms know brands exist.
  brand_required?: boolean;
  // Listings here say who they're for — Men / Women / Kids / Unisex (081).
  // Missing until 081 is applied, so the forms and Explore leave it out.
  has_department?: boolean;
}

// A sub-category under a category (Clothing → Jackets & Coats). Migration 071.
export interface Subcategory {
  id: string;
  category_id: string;
  name: string;
  slug: string;
  icon: string | null;
  sort_order: number;
  is_active: boolean;
  // 'pending' = a seller's own suggestion waiting for an admin (075). Only its
  // suggester can read it. Missing before 075.
  status?: SuggestionStatus;
}

export type SuggestionStatus = 'approved' | 'pending' | 'rejected';

// A brand from the admin's list (075). Pending ones are a seller's suggestions.
export interface Brand {
  id: string;
  name: string;
  slug: string;
}

// What the seller says about a listing's brand (075). Copies aren't allowed,
// so there is no "copy" value — 'unbranded' means no brand at all.
export type Authenticity = 'original' | 'unbranded' | 'not_sure';

// Who a listing is for (081).
export type Department = 'men' | 'women' | 'kids' | 'unisex';

export interface Product {
  id: string;
  store_id: string;
  title: string;
  description: string | null;
  category: string;
  // Category-defined condition (snapshot of the chosen tier's label).
  condition: string | null;
  price: number;
  cover_image: string;
  other_images: string[];
  availability_count: number;
  status: ProductStatus;
  verification_status: ProductVerificationStatus;
  rejected_reason: string | null;
  checklist_confirmations: ChecklistConfirmation[];
  // Snapshot of the category's structured-field values, keyed by field key.
  details: Record<string, string | number | null>;
  // Seller lets buyers make price offers (migration 067). false = fixed price.
  // Optional: rows read before 067 is applied don't have it.
  accepts_offers?: boolean;
  // The category row and optional sub-category (071). Optional: rows read
  // before 071 is applied don't have them.
  category_id?: string | null;
  subcategory_id?: string | null;
  // Brand (075). brand_name and subcategory_name are display copies kept by
  // triggers — clients never write them — so a pending suggestion still shows
  // its name to every buyer. Optional: rows read before 075 don't have them.
  brand_id?: string | null;
  brand_name?: string | null;
  authenticity?: Authenticity | null;
  subcategory_name?: string | null;
  // Who it's for (081). Optional: rows read before 081 is applied don't have it.
  department?: Department | null;
  // When the price was last set (072, kept by a trigger) — Thriftverse offers
  // skip items repriced after the offer started. Optional: rows read before
  // 072 is applied don't have it.
  price_changed_at?: string | null;
  created_at: string;
  updated_at: string;
  // AI semantic search fields
  embedding?: number[] | null;
  embedding_model?: string | null;
  embedding_generated_at?: string | null;
}

export interface ProductWithStore extends Product {
  store: Pick<Profile, "id" | "name" | "store_username" | "currency" | "profile_image"> | null;
}

export interface PaginatedResponse<T> {
  data: T[];
  count: number | null;
}

export interface ShippingAddress {
  street: string;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  phone: string;
}

export interface Review {
  id: string;
  rating: number;
  comment: string;
  reviewer_name: string;
  created_at: string;
}

export interface ProductComment {
  id: string;
  product_id: string;
  user_id: string;
  /** null = top-level comment; set = a (seller) reply to that comment. */
  parent_id: string | null;
  body: string;
  created_at: string;
  updated_at: string;
}

export interface ProductCommentWithAuthor extends ProductComment {
  author: Pick<
    Profile,
    "id" | "name" | "store_username" | "profile_image"
  > | null;
  /** One-level seller replies, present on top-level comments. */
  replies?: ProductCommentWithAuthor[];
}

export interface Order {
  id: string;
  order_code: string | null;
  seller_id: string;
  product_id: string | null; // NULL for multi-product orders (use order_items instead)
  quantity: number;
  buyer_email: string;
  buyer_name: string;
  shipping_address: ShippingAddress;
  transaction_code: string;
  transaction_uuid: string;
  amount: number;
  shipping_fee: number;
  items_subtotal: number | null;
  discounted_items_total: number | null;
  shipping_option: "home" | "branch" | null;
  payment_method: string;
  status: OrderStatus;
  sellers_earning: number;
  platform_earnings: number;
  /** The Thriftverse fee rate this order was charged, saved at checkout (085). null = before 085 (5%). */
  platform_fee_percent?: number | null;
  offer_code_id: string | null;
  offer_code_text: string | null;
  offer_discount_percent: number | null;
  offer_discount_amount: number | null;
  offer_source?: "seller" | "admin" | null; // which code system (034); 'admin' = platform-funded promo code
  // Thriftverse offer (072), platform-funded; null when none. Optional: rows
  // read before 072 is applied don't have them.
  platform_offer_id?: string | null;
  platform_offer_discount?: number | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null; // when the order was delivered/completed (migration 032; basis for 24h refund window)
  revenue_pending_credited_at?: string | null; // set once the net was added to the seller's pending balance (migration 046)
  // Cancellation (migration 031)
  cancelled_at: string | null;
  cancelled_by: "buyer" | "seller" | "admin" | "ncm" | null;
  cancellation_reason: string | null;
  refund_due: boolean; // prepaid order cancelled — admin refunds manually
  // NCM (Nepal Can Move) tracking fields
  ncm_order_id: number | null;
  ncm_status: string | null; // "sent_to_ncm", etc.
  ncm_delivery_status: string | null; // Last delivery status from NCM (e.g., "Delivered", "Sent for Pickup")
  ncm_payment_status: string | null; // Payment status from NCM (e.g., "Pending", "Completed")
  ncm_delivery_charge: number | null; // Actual delivery charge from NCM
  ncm_last_synced_at: string | null; // When we last fetched status from NCM
  ncm_data: NCMCachedData | null; // Full cached NCM response (saves API calls, used by website)
}

/** Cached NCM data stored as JSONB — avoids repeated API calls (200/day limit) */
export interface NCMCachedData {
  order_id: number;
  cod_charge: string;
  delivery_charge: string;
  last_delivery_status: string;
  payment_status: string;
  status_history: {
    status: string;
    added_time: string;
  }[];
  last_synced_at: string;
  delivery_type?: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string;
  product_name: string;
  quantity: number;
  price: number;
  cover_image: string | null;
  // This line's Thriftverse offer discount (072, unit discount × quantity). Optional before 072.
  discount_amount?: number | null;
  created_at: string;
}

export interface OrderWithDetails extends Order {
  seller: Pick<Profile, "id" | "name" | "store_username"> | null;
  product: Pick<Product, "id" | "title" | "cover_image" | "price"> | null;
}

export interface OrderWithItems extends Order {
  seller: Pick<Profile, "id" | "name" | "store_username" | "currency"> | null;
  order_items: OrderItem[];
}

export interface AccountDeletionRequest {
  id: string;
  user_id: string;
  email: string;
  reason: string;
  status: DeletionRequestStatus;
  admin_notes: string | null;
  requested_at: string;
  processed_at: string | null;
  processed_by: string | null;
  created_at: string;
  updated_at: string;
}

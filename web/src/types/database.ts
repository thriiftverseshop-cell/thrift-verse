// Database types for Supabase tables

import type { Tables } from './database.types';

export type UserRole = 'ADMIN' | 'USER';
export type SubscriptionPlan = 'BASIC' | 'SILVER' | 'GOLD';
export type OrderStatus =
  | 'pending'
  | 'processing'
  | 'completed'
  | 'cancelled'
  | 'refunded';
export type ProfileStatus = 'active' | 'suspended' | 'deleted';
export type DeletionRequestStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'completed';

export interface ProfileConfig {
  status: ProfileStatus;
  requestedForDeletion: boolean;
}

export interface ProfileOfferCodeObject {
  code: string;
  discountPercent: number;
  expiresAt: string;
  updatedAt: string;
}

export interface ShippingAddress {
  street: string;
  city: string;
  district: string;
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
  reviews: Review[];
  config: ProfileConfig;
  offer_code_object: ProfileOfferCodeObject | null;
  is_verified: boolean;
  /** Generated (migration 050): closets always, stores once verified. Buyers only see visible sellers' listings. */
  listing_visible: boolean;
  verified_at: string | null;
  verified_by: string | null;
  is_founder: boolean;
  is_founder_creator: boolean;
  is_founder_seller: boolean;
  founder_verified_at: string | null;
  created_at: string;
  updated_at: string;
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

export interface PaginatedResponse<T> {
  data: T[];
  count: number | null;
}

export type ProductStatus = 'available' | 'out_of_stock';
export type ProductVerificationStatus = 'pending' | 'verified' | 'rejected';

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

export interface CategoryField {
  id: string;
  key: string;
  label: string;
  type: CategoryFieldType;
  required: boolean;
}

/**
 * Category row as it exists in Supabase (see the generated `database.types.ts`
 * - table `categories`). We derive from the generated Row so columns like
 * `is_active`, `sort_order`, `name`, `image_url` always track the real schema,
 * and only narrow the two `Json` columns (`checklist`, `fields`) to their
 * structured shapes for the admin/listing flows.
 */
export type Category = Omit<Tables<'categories'>, 'checklist' | 'fields'> & {
  checklist: CategoryChecklistItem[];
  fields: CategoryField[];
};

/**
 * A sub-category under a category, e.g. Clothing → Jackets & Coats (app
 * migration 071). Not in the generated types yet; `slug` is the ?sub= value.
 */
export interface Subcategory {
  id: string;
  category_id: string;
  name: string;
  slug: string;
  sort_order: number;
  is_active: boolean;
  /**
   * App migration 075: sellers can suggest one ('pending'); it joins the
   * pills once an admin approves it. Absent before 075 (all approved).
   */
  status?: 'approved' | 'pending' | 'rejected';
}

/** "Is it original?" (app migration 075). Copies aren't allowed at all. */
export type Authenticity = 'original' | 'unbranded' | 'not_sure';

/**
 * A brand from the admin-managed list (app migration 075); `slug` is the
 * ?brand= value. Only approved, active brands are read.
 */
export interface Brand {
  id: string;
  name: string;
  slug: string;
}

export interface Product {
  id: string;
  store_id: string;
  title: string;
  description: string | null;
  category: string;
  price: number;
  cover_image: string;
  other_images: string[];
  availability_count: number;
  status: ProductStatus;
  shipping_fee: number;
  verification_status: ProductVerificationStatus;
  rejected_reason: string | null;
  condition: string | null;
  checklist_confirmations: ChecklistConfirmation[];
  details: Record<string, string | number | null>;
  // Mobile migration 067: the seller takes make-an-offer bids in the app. The
  // website shows no offer UI and always sells at `price`.
  accepts_offers?: boolean;
  // App migration 071: the category row and optional sub-category. Absent on
  // rows read before 071 is applied.
  category_id?: string | null;
  subcategory_id?: string | null;
  // App migration 072: when the price was last set, for the Thriftverse-offer
  // price-gaming guard (lib/platform-offers). Absent before 072 is applied.
  price_changed_at?: string | null;
  // App migration 075: the picked brand, its display name (kept by a trigger
  // from brands.name, never written by clients), the seller's "Is it
  // original?" answer, and a sub-category's name while it waits for approval.
  // Absent before 075 is applied.
  brand_id?: string | null;
  brand_name?: string | null;
  authenticity?: Authenticity | null;
  subcategory_name?: string | null;
  // App migration 081: who it's for. Absent before 081 is applied.
  department?: 'men' | 'women' | 'kids' | 'unisex' | null;
  created_at: string;
  updated_at: string;
}

export interface ProductWithStore extends Product {
  store:
    | (Pick<Profile, 'id' | 'name' | 'store_username' | 'currency'> &
        // Only the product page's query selects these.
        Partial<Pick<Profile, 'profile_image' | 'is_verified'>>)
    | null;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string;
  product_name: string;
  quantity: number;
  price: number;
  cover_image: string | null;
  created_at: string;
}

export interface Order {
  id: string;
  order_code: string | null;
  seller_id: string;
  product_id: string | null; // Nullable for multi-product orders
  quantity: number;
  buyer_email: string;
  buyer_name: string;
  buyer_notes: string | null;
  shipping_address: ShippingAddress;
  transaction_code: string;
  transaction_uuid: string;
  amount: number;
  shipping_fee: number;
  items_subtotal: number | null;
  discounted_items_total: number | null;
  shipping_option: 'home' | 'branch' | null;
  payment_method: string;
  status: OrderStatus;
  sellers_earning: number;
  platform_earnings: number;
  offer_code_id: string | null;
  offer_code_text: string | null;
  offer_discount_percent: number | null;
  offer_discount_amount: number | null;
  // Free-delivery campaign (migration 040). `shipping_fee` above is what the
  // BUYER paid, so a covered order stores 0 there and the platform's subsidy
  // here — the two together are what let a receipt say "FREE, saved NPR 170"
  // rather than just showing no delivery line at all.
  free_delivery_campaign_id: string | null;
  delivery_discount_amount: number | null;
  // Signed-in buyer (app orders; NULL for guests and web checkouts).
  buyer_user_id?: string | null;
  // Make an offer (mobile migrations 067/068): set when the order was bought
  // at a negotiated price; `items_subtotal` is then that price.
  price_offer_id?: string | null;
  // Thriftverse offer (mobile migration 072): a discount Thriftverse paid for;
  // `discounted_items_total` already has it taken off. NULL without one.
  platform_offer_id?: string | null;
  platform_offer_discount?: number | null;
  created_at: string;
  updated_at: string;
  // Cancellation (migration 031)
  cancelled_at: string | null;
  cancelled_by: 'buyer' | 'seller' | 'admin' | 'ncm' | null;
  cancellation_reason: string | null;
  refund_due: boolean; // prepaid order cancelled - admin refunds manually
  // NCM tracking
  ncm_order_id: number | null;
  ncm_delivery_status: string | null;
  ncm_payment_status: string | null;
  ncm_delivery_charge: number | null;
  ncm_last_synced_at: string | null;
  ncm_data: NCMCachedData | null;
}

/** Cached NCM data stored as JSONB - used by website to show tracking without hitting NCM API */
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
}

export interface OrderWithDetails extends Order {
  seller: Pick<Profile, 'id' | 'name' | 'store_username'> | null;
  product: Pick<Product, 'id' | 'title' | 'cover_image' | 'price'> | null;
}

export interface OrderWithItems extends Order {
  seller: Pick<Profile, 'id' | 'name' | 'store_username' | 'currency'> | null;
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

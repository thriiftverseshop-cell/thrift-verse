/**
 * Explicit column lists for the read paths that feed rendered pages.
 *
 * Never `select('*')` on `products` or `profiles`. Two reasons, both measured:
 *
 * 1. `products` carries `embedding`, a 384-float vector for semantic search.
 *    On real rows it is ~4.7KB, roughly 85% of the row, and nothing that
 *    renders reads it. It was being fetched, parsed out of the cache, copied,
 *    re-serialised into the RSC payload and shipped to the browser.
 * 2. `profiles` carries seller PII and operational data - `phone_number`,
 *    `pan_number`, `owner_id_image`, `pan_doc_image`, `payment_qr_image`,
 *    `revenue`, `expo_push_tokens`. Storefront and listing components are
 *    client components, so `*` put all of it in a public payload.
 *
 * These live outside the action files because those carry `'use server'`,
 * which permits only async function exports.
 *
 * Columns used only in a WHERE clause (`is_active`, `verification_status`,
 * `role`, `status`) are filtered on but deliberately not selected.
 */

/** Everything a product card or landing page renders. */
export const PRODUCT_CARD_COLUMNS = [
  'id',
  'store_id',
  'title',
  'description',
  'category',
  'price',
  'cover_image',
  'availability_count',
  'status',
  'condition',
  'details',
  'created_at',
  'updated_at',
].join(',')

/**
 * Everything a storefront header, store card, store schema or city resolver
 * reads. `seller_data` is the structured onboarding blob - only `.district` is
 * used, by resolveProfileCitySlug.
 */
export const STORE_PROFILE_COLUMNS = [
  'id',
  'name',
  'bio',
  'address',
  'seller_data',
  'profile_image',
  'currency',
  'store_username',
  'is_verified',
  'is_founder',
  'listing_visible',
  'created_at',
  'updated_at',
].join(',')

import { isNetworkError } from "./fetch-with-retry";
import { platformCodeError, validatePlatformOfferCode, type PlatformOfferItemInput } from "./platform-offers-api";
import { offerErrorMessage } from "./price-offer-rules";
import type { ShoppingPreferences } from "./shopping-preferences";
import { supabase } from "./supabase";
import {
  AppNotification,
  OfferCode,
  PaginatedResponse,
  Product,
  ProductCommentWithAuthor,
  ProductStatus,
} from "./types/database";

const OFFER_CODE_REGEX = /^[A-Z0-9_-]{4,24}$/;
const MAX_OFFER_DISCOUNT_PERCENT = 90;
const MAX_OFFER_VALID_HOURS = 24 * 365;

/**
 * Check if email already exists in auth.users table
 * Uses RPC function 'check_email_exists' which must be created in Supabase
 */
export const checkEmailExists = async (
  email: string,
): Promise<{ exists: boolean; error?: string }> => {
  try {
    const { data, error } = await supabase.rpc("check_email_exists", {
      email_to_check: email.toLowerCase().trim(),
    });

    if (error) {
      console.error("Error checking email:", error);
      // If RPC doesn't exist, fall back to assuming email might exist
      if (error.code === "PGRST202") {
        return { exists: true, error: "Email check unavailable" };
      }
      return { exists: false, error: error.message };
    }

    return { exists: !!data };
  } catch (error) {
    console.error("Unexpected error checking email:", error);
    return { exists: false, error: "Failed to check email" };
  }
};

/**
 * Get the authentication method (provider) for a given email
 * Returns 'google' if user signed up with Google, 'email' for email/password
 * Requires RPC function 'get_user_auth_method' in Supabase
 */
export const getUserAuthMethod = async (
  email: string,
): Promise<"email" | "google" | null> => {
  try {
    const { data, error } = await supabase.rpc("get_user_auth_method", {
      email_to_check: email.toLowerCase().trim(),
    });

    if (error) {
      console.error("Error getting auth method:", error);
      // PGRST202 = RPC not found; 42703 = column doesn't exist in the SQL function
      if (error.code === "PGRST202" || error.code === "42703") {
        return "email";
      }
      return null;
    }

    return data || "email";
  } catch (error) {
    console.error("Unexpected error getting auth method:", error);
    return null;
  }
};

/**
 * Check if store username already exists in the database
 */
export const checkUsernameExists = async (
  username: string,
): Promise<boolean> => {
  try {
    const lowercaseUsername = username.toLowerCase();

    const { data, error } = await supabase
      .from("profiles")
      .select("id")
      .eq("store_username", lowercaseUsername)
      .maybeSingle();

    if (error) {
      // Table doesn't exist
      if (error.code === "PGRST205") {
        console.warn("⚠️  profiles table not found - skipping username check.");
        return false;
      }
      // Invalid API key
      if (error.message?.includes("Invalid API key")) {
        console.warn("⚠️  Supabase API key invalid - skipping username check.");
        return false;
      }
      // No rows found is not an error for our purposes
      if (error.code !== "PGRST116") {
        console.warn("⚠️  Error checking username:", error.message);
        return false;
      }
    }

    return !!data;
  } catch (error) {
    console.error("Error in checkUsernameExists:", error);
    return false;
  }
};

/**
 * Create user profile after successful signup
 */
export interface CreateProfileData {
  userId: string;
  name: string;
  store_username: string;
  bio?: string;
  profile_image?: string | null;
  currency?: string;
  address?: string;
  /** WhatsApp number, 10 digits (+977 prefix is display-only). */
  phone_number?: string | null;
}

export const createUserProfile = async (data: CreateProfileData) => {
  try {
    const { error } = await supabase.from("profiles").insert({
      id: data.userId,
      name: data.name,
      store_username: data.store_username.toLowerCase(),
      bio: data.bio || "",
      profile_image: data.profile_image || null,
      currency: data.currency || "NPR",
      address: data.address || "",
      phone_number: data.phone_number || null,
    });

    if (error) {
      return { success: false, error };
    }

    return { success: true };
  } catch (error) {
    console.error("💥 Error in createUserProfile:", error);
    return { success: false, error };
  }
};

/**
 * Verify if user profile exists in database
 * Call this before operations that require profile (like creating products)
 */
export const verifyProfileExists = async (userId: string): Promise<boolean> => {
  try {
    const { data, error } = await supabase
      .from("profiles")
      .select("id")
      .eq("id", userId)
      .maybeSingle();

    if (error) {
      console.error("Error checking profile:", error);
      return false;
    }

    return !!data;
  } catch (error) {
    console.error("Error in verifyProfileExists:", error);
    return false;
  }
};

/**
 * Automatically create missing profile for users who signed up before profile creation was fixed
 * Uses auth metadata to populate profile data
 */
export const createMissingProfile = async () => {
  try {
    // Use getUser() (not getSession()) so user_metadata is server-fresh —
    // we read name/email/avatar from it to seed the new profile row.
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      console.error("❌ No authenticated user found:", userError);
      return {
        success: false,
        error: {
          message: "You must be logged in. Please sign in again.",
        },
      };
    }

    // Check if profile already exists
    const profileExists = await verifyProfileExists(user.id);
    if (profileExists) {
      return { success: true, alreadyExists: true };
    }

    // Extract data from user metadata
    const metadata = user.user_metadata || {};
    const name = metadata.name || user.email?.split("@")[0] || "User";
    const username =
      metadata.username ||
      user.email?.split("@")[0] ||
      `user_${user.id.slice(0, 8)}`;
    const profileImage = metadata.profile_image || null;
    const address = metadata.address || "Kathmandu, Nepal"; // Default address

    // Create the profile
    const result = await createUserProfile({
      userId: user.id,
      name,
      store_username: username,
      bio: "",
      profile_image: profileImage,
      currency: "NPR",
      address,
    });

    if (!result.success) {
      console.error("❌ Failed to create missing profile:", result.error);
      return {
        success: false,
        error: {
          message: "Failed to create your profile. Please contact support.",
        },
      };
    }

    return { success: true, created: true };
  } catch (error) {
    console.error("💥 Error in createMissingProfile:", error);
    return {
      success: false,
      error: {
        message: "An unexpected error occurred while creating your profile.",
      },
    };
  }
};

/**
 * Get products by user/store ID
 */
interface GetProductsParams {
  storeId: string;
  limit?: number;
  offset?: number;
  status?: ProductStatus;
}

export const getProductsByStoreId = async (
  params: GetProductsParams,
): Promise<PaginatedResponse<Product>> => {
  try {
    const { storeId, limit = 12, offset = 0, status } = params;

    let query = supabase
      .from("products")
      .select("*", { count: "exact" })
      .eq("store_id", storeId)
      .eq("is_active", true)
      .order("created_at", { ascending: false });

    // Filter by status if provided
    if (status) {
      query = query.eq("status", status);
    }

    // Apply pagination
    if (limit) {
      query = query.limit(limit);
    }

    if (offset) {
      const rangeEnd = offset + limit - 1;
      query = query.range(offset, rangeEnd);
    }

    const { data, error, count } = await query;

    if (error) {
      // Table doesn't exist yet
      if (error.code === "PGRST205") {
        console.warn("⚠️  products table not found. Please run SQL migration.");
        return { data: [], count: 0 };
      }

      console.error("Error fetching products:", error);
      throw new Error(error.message);
    }

    return { data: data || [], count };
  } catch (error) {
    console.error("Failed to fetch products:", error);
    return { data: [], count: 0 };
  }
};

/**
 * Get available products by user/store ID (convenience function)
 */
export const getAvailableProductsByStoreId = async (
  storeId: string,
  limit?: number,
  offset?: number,
): Promise<PaginatedResponse<Product>> => {
  return getProductsByStoreId({ storeId, limit, offset, status: "available" });
};

/**
 * Get products count by store ID
 */
export const getProductsCountByStore = async (
  storeId: string,
): Promise<number> => {
  try {
    const { count, error } = await supabase
      .from("products")
      .select("*", { count: "exact", head: true })
      .eq("store_id", storeId);

    if (error) {
      if (error.code === "PGRST205") {
        console.warn("⚠️  products table not found. Please run SQL migration.");
        return 0;
      }
      console.error("Error fetching products count:", error);
      return 0;
    }

    return count || 0;
  } catch (error) {
    console.error("Failed to fetch products count:", error);
    return 0;
  }
};

/**
 * Update user profile
 */
interface UpdateProfileData {
  userId: string;
  name?: string;
  store_username?: string;
  bio?: string;
  address?: string;
  profile_image?: string;
  payment_username?: string;
  payment_qr_image?: string;
  phone_number?: string;
  seller_data?: Record<string, any>;
}

export const updateUserProfile = async (data: UpdateProfileData) => {
  try {
    const updateData: any = {};
    if (data.name !== undefined) updateData.name = data.name;
    if (data.store_username !== undefined)
      updateData.store_username = data.store_username.toLowerCase();
    if (data.bio !== undefined) updateData.bio = data.bio;
    if (data.address !== undefined) updateData.address = data.address;
    if (data.profile_image !== undefined)
      updateData.profile_image = data.profile_image;
    if (data.payment_username !== undefined)
      updateData.payment_username = data.payment_username;
    if (data.payment_qr_image !== undefined)
      updateData.payment_qr_image = data.payment_qr_image;
    if (data.phone_number !== undefined)
      updateData.phone_number = data.phone_number;
    if (data.seller_data !== undefined)
      updateData.seller_data = data.seller_data;

    const { error } = await supabase
      .from("profiles")
      .update(updateData)
      .eq("id", data.userId);

    if (error) {
      // Table doesn't exist - warn but don't fail
      if (error.code === "PGRST205") {
        console.warn(
          "⚠️  profiles table not found - profile NOT updated. Please run SQL migration.",
        );
        return { success: false, error, tableNotFound: true };
      }

      console.error("❌ Error updating profile:", error);
      return { success: false, error };
    }

    return { success: true };
  } catch (error) {
    console.error("💥 Error in updateUserProfile:", error);
    return { success: false, error };
  }
};

/**
 * The buyer's picks for "Picked for you" (profiles.shopping_preferences,
 * migration 051). Owner-only write under the existing update-own-profile policy.
 */
export const updateShoppingPreferences = async (userId: string, preferences: ShoppingPreferences) => {
  const { error } = await supabase
    .from("profiles")
    .update({ shopping_preferences: preferences })
    .eq("id", userId);
  if (error) {
    console.error("Error saving shopping preferences:", error);
    return { success: false as const, error };
  }
  return { success: true as const };
};

/**
 * Submit (or re-submit) a store verification request.
 *
 * Sets the request to `pending` for an admin to review and stores the
 * submitted PAN number + document images. A rejected store can call this
 * again to resubmit — we clear the previous rejection reason so the store
 * doesn't keep seeing a stale message while the new request is pending.
 *
 * Note: this never touches `is_verified` — only an admin approval flips that.
 */
interface SubmitStoreVerificationData {
  userId: string;
  panNumber: string;
  ownerIdType: "citizenship" | "passport" | "national_id";
  ownerIdImage: string; // S3 key / URL (already uploaded)
  panDocImage: string; // S3 key / URL (already uploaded)
  socialMediaLink: string;
}

export const submitStoreVerification = async (
  data: SubmitStoreVerificationData,
) => {
  try {
    const { error } = await supabase
      .from("profiles")
      .update({
        verification_status: "pending",
        pan_number: data.panNumber.trim(),
        owner_id_type: data.ownerIdType,
        owner_id_image: data.ownerIdImage,
        pan_doc_image: data.panDocImage,
        social_media_link: data.socialMediaLink.trim(),
        verification_submitted_at: new Date().toISOString(),
        verification_rejection_reason: null,
      })
      .eq("id", data.userId);

    if (error) {
      console.error("❌ Error submitting store verification:", error);
      return { success: false, error };
    }

    return { success: true };
  } catch (error) {
    console.error("💥 Error in submitStoreVerification:", error);
    return { success: false, error };
  }
};

interface SubmitClosetVerificationData {
  userId: string;
  socialMediaLink: string;
  // Closet trust document = a government-issued ID. Reuses the owner_id_*
  // columns (migration 027) rather than adding new ones. No PAN for closet.
  ownerIdType: "citizenship" | "passport" | "national_id";
  ownerIdImage: string; // S3 key / URL (already uploaded)
}

// Closet verification request. On top of the base items the admin checks from
// existing profile data (profile/logo, address + contact, 5+ products), the
// closet user submits a social media link and a government ID document so we
// can trust the account. This moves the request into review and clears any
// prior rejection reason.
export const submitClosetVerification = async (
  data: SubmitClosetVerificationData,
) => {
  try {
    const { error } = await supabase
      .from("profiles")
      .update({
        verification_status: "pending",
        owner_id_type: data.ownerIdType,
        owner_id_image: data.ownerIdImage,
        social_media_link: data.socialMediaLink.trim(),
        verification_submitted_at: new Date().toISOString(),
        verification_rejection_reason: null,
      })
      .eq("id", data.userId);

    if (error) {
      console.error("❌ Error submitting closet verification:", error);
      return { success: false, error };
    }

    return { success: true };
  } catch (error) {
    console.error("💥 Error in submitClosetVerification:", error);
    return { success: false, error };
  }
};

interface UpsertOfferCodeData {
  code: string;
  discountPercent: number;
  validHours: number;
}

const normalizeOfferCode = (code: string) => code.trim().toUpperCase();

export const getMyOfferCode = async (): Promise<{
  success: boolean;
  data?: OfferCode | null;
  error?: string;
}> => {
  try {
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();
    const user = session?.user ?? null;

    if (sessionError || !user) {
      return {
        success: false,
        error: "You must be signed in to manage offer codes.",
      };
    }

    const { data, error } = await supabase
      .from("offer_codes")
      .select("*")
      .eq("owner_user_id", user.id)
      .is("deleted_at", null)
      .maybeSingle();

    if (error) {
      if (error.code === "PGRST205") {
        return {
          success: false,
          error:
            "Offer code system is not configured yet. Please run the latest Supabase migration.",
        };
      }

      console.error("Error fetching offer code:", error);
      return { success: false, error: "Failed to load your offer code." };
    }

    return { success: true, data: (data as OfferCode | null) ?? null };
  } catch (error) {
    console.error("Unexpected error in getMyOfferCode:", error);
    return { success: false, error: "Failed to load your offer code." };
  }
};

export const upsertMyOfferCode = async (
  data: UpsertOfferCodeData,
): Promise<{ success: boolean; data?: OfferCode; error?: string }> => {
  try {
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();
    const user = session?.user ?? null;

    if (sessionError || !user) {
      return {
        success: false,
        error: "You must be signed in to manage offer codes.",
      };
    }

    const normalizedCode = normalizeOfferCode(data.code);
    if (!OFFER_CODE_REGEX.test(normalizedCode)) {
      return {
        success: false,
        error:
          "Offer code must be 4-24 characters and only use letters, numbers, hyphens, or underscores.",
      };
    }

    if (!Number.isFinite(data.discountPercent) || data.discountPercent <= 0) {
      return { success: false, error: "Discount must be greater than 0%." };
    }

    if (data.discountPercent > MAX_OFFER_DISCOUNT_PERCENT) {
      return {
        success: false,
        error:
          "Discount can be at most 90%, so every sale still covers the Thriftverse fee.",
      };
    }

    if (
      !Number.isFinite(data.validHours) ||
      data.validHours <= 0 ||
      data.validHours > MAX_OFFER_VALID_HOURS
    ) {
      return {
        success: false,
        error: "Validity must be between 1 hour and 8760 hours.",
      };
    }

    const expiresAt = new Date(
      Date.now() + data.validHours * 60 * 60 * 1000,
    ).toISOString();
    const existing = await getMyOfferCode();
    if (!existing.success) {
      return { success: false, error: existing.error };
    }

    if (existing.data) {
      const { data: updated, error } = await supabase
        .from("offer_codes")
        .update({
          code: normalizedCode,
          code_normalized: normalizedCode,
          discount_percent: data.discountPercent,
          expires_at: expiresAt,
          deleted_at: null,
        })
        .eq("id", existing.data.id)
        .select("*")
        .single();

      if (error) {
        if (error.code === "23505") {
          return {
            success: false,
            error: "That offer code is already taken globally.",
          };
        }

        console.error("Error updating offer code:", error);
        return { success: false, error: "Failed to update your offer code." };
      }

      return { success: true, data: updated as OfferCode };
    }

    const { data: created, error } = await supabase
      .from("offer_codes")
      .insert({
        owner_user_id: user.id,
        code: normalizedCode,
        code_normalized: normalizedCode,
        discount_percent: data.discountPercent,
        expires_at: expiresAt,
      })
      .select("*")
      .single();

    if (error) {
      if (error.code === "23505") {
        return {
          success: false,
          error: "That offer code is already taken globally.",
        };
      }

      if (error.code === "PGRST205") {
        return {
          success: false,
          error:
            "Offer code system is not configured yet. Please run the latest Supabase migration.",
        };
      }

      console.error("Error creating offer code:", error);
      return { success: false, error: "Failed to create your offer code." };
    }

    return { success: true, data: created as OfferCode };
  } catch (error) {
    console.error("Unexpected error in upsertMyOfferCode:", error);
    return { success: false, error: "Failed to save your offer code." };
  }
};

export const deleteMyOfferCode = async (): Promise<{
  success: boolean;
  error?: string;
}> => {
  try {
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();
    const user = session?.user ?? null;

    if (sessionError || !user) {
      return {
        success: false,
        error: "You must be signed in to manage offer codes.",
      };
    }

    const { error } = await supabase
      .from("offer_codes")
      .update({ deleted_at: new Date().toISOString() })
      .eq("owner_user_id", user.id)
      .is("deleted_at", null);

    if (error) {
      console.error("Error deleting offer code:", error);
      return { success: false, error: "Failed to delete your offer code." };
    }

    return { success: true };
  } catch (error) {
    console.error("Unexpected error in deleteMyOfferCode:", error);
    return { success: false, error: "Failed to delete your offer code." };
  }
};

/** Resolved offer code, ready to apply to a checkout total. */
export interface AppliedCheckoutOffer {
  offerCodeId: string;
  code: string;
  /** Percent for percent-based codes; null for fixed-amount admin codes. */
  discountPercent: number | null;
  itemsSubtotal: number;
  discountAmount: number;
  discountedItemsTotal: number;
  /** Seller codes carry an expiry; admin codes don't (they use cap/window). */
  expiresAt: string | null;
  /**
   * Which system the code belongs to. Seller codes are scoped to one store;
   * admin codes are platform-wide and funded by the platform; "platform" is
   * a Thriftverse code offer (072), also platform-funded, for some categories.
   */
  source: "seller" | "admin" | "platform";
}

/**
 * Buyer-side offer code validation for native checkout.
 * Mirrors the web's resolveAppliedOfferForCheckout, but goes through the
 * SECURITY DEFINER RPC (008 migration) since RLS won't let a buyer read a
 * seller's offer_codes row directly.
 *
 * Lookup order: the seller's code → a Thriftverse code offer (072, needs
 * `items`) → a platform-wide admin promo code. `offer.source` says which.
 */
export const validateCheckoutOfferCode = async (params: {
  sellerId: string;
  code: string;
  itemsSubtotal: number;
  /** The order's items — needed to check a Thriftverse code offer. */
  items?: PlatformOfferItemInput[];
  /** For a Thriftverse code's once-per-buyer limit. */
  buyerEmail?: string | null;
}): Promise<{
  success: boolean;
  offer?: AppliedCheckoutOffer;
  error?: string;
}> => {
  try {
    const normalized = normalizeOfferCode(params.code);
    if (!OFFER_CODE_REGEX.test(normalized)) {
      return { success: false, error: "Enter a valid offer code." };
    }
    if (!params.sellerId) {
      return { success: false, error: "Seller not found for this checkout." };
    }
    if (
      !Number.isFinite(params.itemsSubtotal) ||
      params.itemsSubtotal <= 0
    ) {
      return {
        success: false,
        error: "Offer code cannot be applied to an empty order.",
      };
    }

    const { data, error } = await supabase.rpc(
      "validate_offer_code_for_checkout",
      {
        p_seller_id: params.sellerId,
        p_code: normalized,
        p_items_subtotal: params.itemsSubtotal,
      },
    );

    if (error) {
      if (error.code === "PGRST202" || error.code === "PGRST205") {
        return {
          success: false,
          error:
            "Offer codes are not configured yet. Please run the latest Supabase migration.",
        };
      }
      console.error("validateCheckoutOfferCode RPC failed:", error);
      return {
        success: false,
        error: "Could not validate offer code right now.",
      };
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row) {
      // No seller code matched — try a Thriftverse code offer, then a
      // platform-wide admin code. One code per order: we only reach here
      // when the seller path is empty.
      const platform = params.items?.length
        ? await validatePlatformOfferCode({ code: normalized, items: params.items, buyerEmail: params.buyerEmail })
        : null;
      if (platform?.valid && platform.offerId && platform.totalDiscount > 0) {
        return {
          success: true,
          offer: {
            offerCodeId: platform.offerId,
            code: normalized,
            discountPercent: platform.discountType === "percent" ? platform.value : null,
            itemsSubtotal: platform.itemsSubtotal,
            discountAmount: platform.totalDiscount,
            discountedItemsTotal: platform.itemsSubtotal - platform.totalDiscount,
            expiresAt: null,
            source: "platform",
          },
        };
      }
      const adminResult = await validateAdminCheckoutOfferCode({
        code: normalized,
        itemsSubtotal: params.itemsSubtotal,
      });
      if (adminResult.success && adminResult.offer) {
        return adminResult;
      }
      // A Thriftverse code that exists but doesn't fit this order says why.
      if (platform && platform.reason && platform.reason !== "NOT_FOUND") {
        return { success: false, error: platformCodeError(platform) };
      }
      return { success: false, error: "Invalid or expired offer code." };
    }

    return {
      success: true,
      offer: {
        offerCodeId: row.offer_code_id,
        code: row.code,
        discountPercent: Number(row.discount_percent),
        itemsSubtotal: Number(row.items_subtotal),
        discountAmount: Number(row.discount_amount),
        discountedItemsTotal: Number(row.discounted_items_total),
        expiresAt: row.expires_at,
        source: "seller",
      },
    };
  } catch (error) {
    console.error("Unexpected error in validateCheckoutOfferCode:", error);
    return {
      success: false,
      error: "Could not validate offer code right now.",
    };
  }
};

/**
 * Buyer-side validation for a platform-wide ADMIN offer code.
 * Seller-independent — goes through the SECURITY DEFINER RPC (migration 034)
 * since RLS hides admin_offer_codes from buyers. Returns the resolved discount
 * (percent or fixed) with source: "admin".
 */
export const validateAdminCheckoutOfferCode = async (params: {
  code: string;
  itemsSubtotal: number;
}): Promise<{
  success: boolean;
  offer?: AppliedCheckoutOffer;
  error?: string;
}> => {
  try {
    const normalized = normalizeOfferCode(params.code);
    if (!OFFER_CODE_REGEX.test(normalized)) {
      return { success: false, error: "Enter a valid offer code." };
    }
    if (
      !Number.isFinite(params.itemsSubtotal) ||
      params.itemsSubtotal <= 0
    ) {
      return {
        success: false,
        error: "Offer code cannot be applied to an empty order.",
      };
    }

    const { data, error } = await supabase.rpc(
      "validate_admin_offer_code_for_checkout",
      {
        p_code: normalized,
        p_items_subtotal: params.itemsSubtotal,
      },
    );

    if (error) {
      if (error.code === "PGRST202" || error.code === "PGRST205") {
        // Admin offer codes not migrated yet — treat as "no match" so the
        // seller-code flow is entirely unaffected.
        return { success: false, error: "Invalid or expired offer code." };
      }
      console.error("validateAdminCheckoutOfferCode RPC failed:", error);
      return {
        success: false,
        error: "Could not validate offer code right now.",
      };
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row) {
      return { success: false, error: "Invalid or expired offer code." };
    }

    return {
      success: true,
      offer: {
        offerCodeId: row.admin_offer_code_id,
        code: row.code,
        discountPercent:
          row.discount_percent != null ? Number(row.discount_percent) : null,
        itemsSubtotal: Number(row.items_subtotal),
        discountAmount: Number(row.discount_amount),
        discountedItemsTotal: Number(row.discounted_items_total),
        expiresAt: null,
        source: "admin",
      },
    };
  } catch (error) {
    console.error("Unexpected error in validateAdminCheckoutOfferCode:", error);
    return {
      success: false,
      error: "Could not validate offer code right now.",
    };
  }
};

// ─── Free-delivery campaigns ──────────────────────────────────────────────────
// Platform-wide, code-less shipping waivers (migrations 040 / 042). Unlike an
// offer code the buyer types nothing: if a campaign is live and the order
// matches its filters, delivery is free and ThriftVerse pays the courier.
//
// The read below is a preview for the UI only: it returns the campaign's own
// rules, and lib/free-delivery.ts applies them to a cart. The waiver that
// actually counts is re-resolved server-side inside create_buyer_cod_order /
// create_buyer_coin_order under a row lock, so a campaign that runs out between
// preview and submit is caught there rather than here.

/** A live campaign, for the buyer-facing banner. */
export interface FreeDeliveryCampaign {
  campaignId: string;
  name: string;
  description: string | null;
  /** Item subtotal the order must reach to qualify (null = no minimum). */
  minOrderAmount: number | null;
  /** Delivery methods the waiver covers — a subset of ["home", "branch"]. */
  deliveryMethods: ("home" | "branch")[];
  /** Date-window campaigns only; null for usage-cap campaigns. */
  endsAt: string | null;
}

/**
 * The one campaign currently running, or null. Used for the banner, which is
 * shown before a cart exists — so it carries the campaign's filters (minimum
 * order, delivery methods) for the copy rather than a resolved amount.
 */
export const getActiveFreeDeliveryCampaign =
  async (): Promise<FreeDeliveryCampaign | null> => {
    try {
      const { data, error } = await supabase.rpc(
        "get_active_free_delivery_campaign",
      );

      if (error) {
        // Campaigns not migrated yet — behave exactly as "no campaign running"
        // so every checkout screen keeps working on an older database.
        if (error.code === "PGRST202" || error.code === "PGRST205") return null;
        if (isNetworkError(error)) console.warn("⚠️  Free-delivery campaign not loaded — network unavailable.");
        else console.error("getActiveFreeDeliveryCampaign RPC failed:", error);
        return null;
      }

      const row = Array.isArray(data) ? data[0] : data;
      if (!row) return null;

      return {
        campaignId: row.campaign_id,
        name: row.name,
        description: row.description ?? null,
        minOrderAmount:
          row.min_order_amount != null ? Number(row.min_order_amount) : null,
        deliveryMethods: (row.delivery_methods ?? []) as ("home" | "branch")[],
        endsAt: row.ends_at ?? null,
      };
    } catch (error) {
      console.error("Unexpected error in getActiveFreeDeliveryCampaign:", error);
      return null;
    }
  };

/**
 * Create a new product
 */
interface CreateProductData {
  title: string;
  description: string;
  price: number;
  category: string;
  availability_count: number;
  cover_image: string;
  other_images: string[];
  store_id: string;
}

/**
 * Get user profile by user ID
 */
export const getUserProfile = async (userId: string) => {
  try {
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .single();

    if (error) {
      // Table doesn't exist
      if (error.code === "PGRST205") {
        console.warn("⚠️  profiles table not found. Please run SQL migration.");
        return { success: false, error, tableNotFound: true };
      }

      // No profile found
      if (error.code === "PGRST116") {
        console.warn("⚠️  No profile found for user:", userId);
        return { success: false, error, notFound: true };
      }

      // Offline / dropped connection (reads already retried in lib/supabase.ts).
      if (isNetworkError(error)) {
        console.warn("⚠️  Profile not loaded — network unavailable.");
        return { success: false, error, network: true };
      }

      console.error("❌ Error fetching profile:", error);
      return { success: false, error };
    }

    return { success: true, data };
  } catch (error) {
    console.error("💥 Error in getUserProfile:", error);
    return { success: false, error };
  }
};

/**
 * Get current user auth data from Supabase Auth
 */
export const getCurrentUser = async () => {
  try {
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error) {
      console.error("❌ Error fetching current user:", error);
      return { success: false, error };
    }

    if (!user) {
      console.warn("⚠️  No authenticated user found");
      return { success: false, error: { message: "No authenticated user" } };
    }

    return { success: true, data: user };
  } catch (error) {
    console.error("💥 Error in getCurrentUser:", error);
    return { success: false, error };
  }
};

/**
 * Get current session from Supabase Auth
 */
export const getCurrentSession = async () => {
  try {
    const {
      data: { session },
      error,
    } = await supabase.auth.getSession();

    if (error) {
      console.error("❌ Error fetching current session:", error);
      return { success: false, error };
    }

    if (!session) {
      console.warn("⚠️  No active session found");
      return { success: false, error: { message: "No active session" } };
    }

    return { success: true, data: session };
  } catch (error) {
    console.error("💥 Error in getCurrentSession:", error);
    return { success: false, error };
  }
};

/**
 * Get orders where user is the buyer (purchases)
 */
export const getOrdersByBuyer = async (buyerEmail: string) => {
  try {
    const { data, error } = await supabase
      .from("orders")
      .select(
        `
        *,
        seller:profiles!orders_seller_id_fkey(id, name, store_username),
        product:products!orders_product_id_fkey(id, title, cover_image, price)
      `,
      )
      .eq("buyer_email", buyerEmail)
      .order("created_at", { ascending: false });

    if (error) {
      if (error.code === "PGRST205") {
        console.warn("⚠️  orders table not found. Please run SQL migration.");
        return { success: false, data: [], tableNotFound: true };
      }
      if (isNetworkError(error)) console.warn("⚠️  Buyer orders not loaded — network unavailable.");
      else console.error("❌ Error fetching buyer orders:", error);
      return { success: false, data: [], error };
    }

    return { success: true, data: data || [] };
  } catch (error) {
    console.error("💥 Error in getOrdersByBuyer:", error);
    return { success: false, data: [], error };
  }
};

/**
 * Get orders where user is the seller (sales)
 * For multi-product orders (product_id = NULL), also fetches order_items
 */
export const getOrdersBySeller = async (sellerId: string) => {
  try {
    const { data, error } = await supabase
      .from("orders")
      .select(
        `
        *,
        product:product_id(id, title, cover_image, price)
      `,
      )
      .eq("seller_id", sellerId)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("❌ Error fetching seller orders:", error);
      return { success: false, data: [], error };
    }

    const orders = data || [];

    // Batch-fetch order_items for multi-product orders (product_id IS NULL)
    // and custom orders created via the custom-order flow (flagged in shipping_address)
    const multiProductOrderIds = orders
      .filter((o: any) => !o.product_id || o.shipping_address?.is_custom_order)
      .map((o: any) => o.id);

    if (multiProductOrderIds.length > 0) {
      const { data: allItems, error: itemsError } = await supabase
        .from("order_items")
        .select("*")
        .in("order_id", multiProductOrderIds)
        .order("created_at", { ascending: true });

      if (itemsError) {
        console.error(
          "❌ Error fetching order_items:",
          JSON.stringify(itemsError),
        );
      }

      // Attach order_items to each order
      const itemsByOrder: Record<string, any[]> = {};
      (allItems || []).forEach((item: any) => {
        if (!itemsByOrder[item.order_id]) itemsByOrder[item.order_id] = [];
        itemsByOrder[item.order_id].push(item);
      });

      orders.forEach((order: any) => {
        order.order_items = itemsByOrder[order.id] || [];
      });
    }

    return { success: true, data: orders };
  } catch (error) {
    console.error("💥 Error in getOrdersBySeller:", error);
    return { success: false, data: [], error };
  }
};

/**
 * Get a single order by ID with full details and order_items (for multi-product orders)
 */
export const getOrderById = async (orderId: string) => {
  try {
    const { data, error } = await supabase
      .from("orders")
      .select(
        `
        *,
        product:products(id, title, cover_image, price),
        seller:profiles!orders_seller_id_fkey(id, name, store_username)
      `,
      )
      .eq("id", orderId)
      .single();

    if (error) {
      // Try without join if relationship fails
      if (
        error.code === "PGRST200" ||
        error.message?.includes("relationship")
      ) {
        const { data: orderOnly, error: orderError } = await supabase
          .from("orders")
          .select("*")
          .eq("id", orderId)
          .single();

        if (orderError) {
          console.error("❌ Error fetching order:", orderError);
          return {
            success: false,
            data: null,
            order_items: [],
            error: orderError,
          };
        }

        // Fetch order_items for this order
        const { data: items } = await supabase
          .from("order_items")
          .select("*")
          .eq("order_id", orderId)
          .order("created_at", { ascending: true });

        return { success: true, data: orderOnly, order_items: items || [] };
      }

      // PGRST116 = 0 rows: the order isn't visible to this client (e.g. a guest
      // blocked by RLS, who has no JWT to match buyer_email). Not a real error —
      // callers fall back to getOrderReceipt. Don't spam the console.
      if (error.code !== "PGRST116") {
        console.error("❌ Error fetching order:", error);
      }
      return { success: false, data: null, order_items: [], error };
    }

    // Fetch order_items for this order
    const { data: items, error: itemsError } = await supabase
      .from("order_items")
      .select("*")
      .eq("order_id", orderId)
      .order("created_at", { ascending: true });

    if (itemsError) {
      console.error(
        "❌ Error fetching order_items:",
        JSON.stringify(itemsError),
      );
    }

    return { success: true, data, order_items: items || [] };
  } catch (error) {
    console.error("💥 Error in getOrderById:", error);
    return { success: false, data: null, order_items: [], error };
  }
};

/**
 * Public receipt fetch for guests, who have no JWT and so can't read their order
 * through RLS (the buyer SELECT policy matches buyer_email = auth email, see
 * migration 011). Routes through the `get_order_receipt` SECURITY DEFINER RPC
 * (migration 023) and returns the SAME shape as getOrderById so mapOrderResponse
 * can be reused unchanged. The order id is the unguessable UUID the buyer just
 * received; the payload omits seller earnings/platform fee.
 */
export const getOrderReceipt = async (orderId: string) => {
  try {
    const { data, error } = await supabase.rpc("get_order_receipt", {
      p_order_id: orderId,
    });

    if (error || !data || !data.order) {
      return { success: false, data: null, order_items: [], error };
    }

    return {
      success: true,
      data: { ...data.order, product: data.product, seller: data.seller },
      order_items: data.order_items || [],
    };
  } catch (error) {
    console.error("💥 Error in getOrderReceipt:", error);
    return { success: false, data: null, order_items: [], error };
  }
};

/**
 * Update order status
 */
export const updateOrderStatus = async (
  orderId: string,
  status: "pending" | "completed" | "cancelled" | "refunded",
) => {
  try {
    const { error } = await supabase
      .from("orders")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", orderId);

    if (error) {
      console.error("❌ Error updating order status:", error);
      return { success: false, error };
    }

    // Buyer earns ThriftCoin once the order completes (idempotent server-side).
    if (status === "completed") {
      await awardThriftcoinForOrder(orderId);
    }

    return { success: true };
  } catch (error) {
    console.error("💥 Error in updateOrderStatus:", error);
    return { success: false, error };
  }
};

/**
 * Credit the buyer's ThriftCoin balance for a completed order.
 *
 * Thin wrapper over the `award_thriftcoin_for_order` SECURITY DEFINER RPC
 * (migration 018), which resolves the buyer by email, applies the admin's
 * reward percentage to the order total, and is idempotent (awards once).
 * Best-effort: a failure here must never break the order-completion flow.
 */
/**
 * Read the global ThriftCoin economy settings (single admin-managed row).
 * Anyone may read it (RLS), so the client can compute the coin price of an
 * order. Falls back to the DB defaults if the row can't be read.
 */
export const getThriftcoinSettings = async (): Promise<{
  coinsPerNpr: number;
  codRewardPercent: number;
  esewaRewardPercent: number;
  gatewayFeePercent: number;
  reviewReward: number;
}> => {
  const fallback = {
    coinsPerNpr: 100,
    codRewardPercent: 0,
    esewaRewardPercent: 0,
    gatewayFeePercent: 2,
    reviewReward: 100,
  };
  try {
    const { data, error } = await supabase
      .from("thriftcoin_settings")
      .select(
        "coins_per_npr, cod_reward_percent, esewa_reward_percent, gateway_fee_percent, review_reward",
      )
      .eq("id", 1)
      .single();
    if (error || !data) {
      return fallback;
    }
    return {
      coinsPerNpr: data.coins_per_npr ?? 100,
      codRewardPercent: data.cod_reward_percent ?? 0,
      esewaRewardPercent: data.esewa_reward_percent ?? 0,
      gatewayFeePercent: data.gateway_fee_percent ?? 2,
      reviewReward: data.review_reward ?? 100,
    };
  } catch {
    return fallback;
  }
};

/**
 * Seller reviews (migration 033). A buyer rates the seller once per completed
 * order via the "Rate your seller" modal, earning the admin-configured review
 * reward (thriftcoin_settings.review_reward) in ThriftCoin.
 */
export interface SubmitSellerReviewParams {
  orderId: string;
  rating: number;
  comment?: string | null;
  tags?: string[];
}

/**
 * Does this order already have a seller review? Used to decide whether to show
 * the rating modal / entry point. Reviews are publicly readable (RLS), so a
 * single-row existence check is enough.
 */
export const getSellerReviewForOrder = async (
  orderId: string,
): Promise<{ reviewed: boolean; rating: number | null }> => {
  try {
    const { data, error } = await supabase
      .from("seller_reviews")
      .select("rating")
      .eq("order_id", orderId)
      .maybeSingle();
    if (error || !data) return { reviewed: false, rating: null };
    return { reviewed: true, rating: data.rating ?? null };
  } catch {
    return { reviewed: false, rating: null };
  }
};

/** A completed order still awaiting the buyer's seller review. */
export interface UnreviewedOrderSummary {
  id: string;
  orderCode: string | null;
  sellerName: string | null;
  /** Products in the order (one seller). One review covers the whole order. */
  items: { title: string; image: string | null; quantity?: number }[];
}

/**
 * All of the buyer's completed orders that don't yet have a seller review,
 * newest first. Powers the app-open "Rate your seller" prompt. Each order maps
 * to exactly one seller (one review per order), so multi-product orders appear
 * once with all their items.
 */
export const getUnreviewedCompletedOrders = async (
  buyerEmail: string,
): Promise<UnreviewedOrderSummary[]> => {
  try {
    const res = await getOrdersByBuyer(buyerEmail);
    if (!res.success) return [];
    const completed = (res.data as any[]).filter(
      (o) => o?.status === "completed" && !!o?.seller_id,
    );
    if (completed.length === 0) return [];

    // Which of these already have a review? seller_reviews is publicly readable.
    const ids = completed.map((o) => o.id);
    const { data: reviews } = await supabase
      .from("seller_reviews")
      .select("order_id")
      .in("order_id", ids);
    const reviewed = new Set((reviews || []).map((r: any) => r.order_id));

    return completed
      .filter((o) => !reviewed.has(o.id))
      .map((o) => ({
        id: o.id as string,
        orderCode: o.order_code
          ? `#${String(o.order_code).replace(/^#/, "")}`
          : null,
        sellerName: o.seller?.name ?? null,
        items: o.product
          ? [
              {
                title: o.product.title as string,
                image: (o.product.cover_image as string) ?? null,
                quantity: (o.quantity as number) ?? 1,
              },
            ]
          : [],
      }));
  } catch (error) {
    console.warn("getUnreviewedCompletedOrders failed:", error);
    return [];
  }
};

/**
 * Submit the buyer's seller review and credit the review reward. The RPC
 * re-enforces buyer identity, completed status, and one-review-per-order
 * server-side, so this only carries the form values.
 */
export const submitSellerReview = async (
  params: SubmitSellerReviewParams,
): Promise<{
  success: boolean;
  coins: number;
  alreadyReviewed: boolean;
  error?: string;
}> => {
  try {
    const { data, error } = await supabase.rpc("submit_seller_review", {
      p_order_id: params.orderId,
      p_rating: params.rating,
      p_comment: params.comment ?? null,
      p_tags: params.tags ?? [],
    });
    if (error) {
      return {
        success: false,
        coins: 0,
        alreadyReviewed: false,
        error: error.message,
      };
    }
    const result = (data ?? {}) as {
      success?: boolean;
      coins?: number;
      already_reviewed?: boolean;
    };
    return {
      success: !!result.success,
      coins: result.coins ?? 0,
      alreadyReviewed: !!result.already_reviewed,
    };
  } catch (error) {
    return {
      success: false,
      coins: 0,
      alreadyReviewed: false,
      error: error instanceof Error ? error.message : "Failed to submit review",
    };
  }
};

export const awardThriftcoinForOrder = async (orderId: string) => {
  try {
    const { data, error } = await supabase.rpc("award_thriftcoin_for_order", {
      p_order_id: orderId,
    });
    if (error) {
      console.warn("⚠️ ThriftCoin award failed:", error.message);
      return { success: false, coins: 0, error };
    }
    return { success: true, coins: (data as number) ?? 0 };
  } catch (error) {
    console.warn("⚠️ ThriftCoin award threw:", error);
    return { success: false, coins: 0, error };
  }
};

/**
 * Update order details (buyer info, shipping address)
 * Only allowed for pending orders that haven't been sent to NCM yet
 */
export interface UpdateOrderDetailsParams {
  orderId: string;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  shippingAddress: {
    street: string;
    city: string;
    district: string;
    country?: string;
    phone?: string;
  };
  buyerNotes?: string;
}

export const updateOrderDetails = async (params: UpdateOrderDetailsParams) => {
  try {
    // First, verify the order exists and is still pending (not sent to NCM)
    const { data: existingOrder, error: fetchError } = await supabase
      .from("orders")
      .select("id, status, ncm_order_id")
      .eq("id", params.orderId)
      .single();

    if (fetchError || !existingOrder) {
      console.error("❌ Error fetching order:", fetchError);
      return { success: false, error: "Order not found" };
    }

    // Check if order is still editable (pending and not sent to NCM)
    if (existingOrder.status !== "pending") {
      return {
        success: false,
        error: "Only pending orders can be edited",
      };
    }

    if (existingOrder.ncm_order_id) {
      return {
        success: false,
        error: "Order has already been sent to NCM and cannot be edited",
      };
    }

    // Build shipping address object (phone is stored inside shipping_address)
    const shippingAddress = {
      street: params.shippingAddress.street,
      city: params.shippingAddress.city,
      district: params.shippingAddress.district,
      country: params.shippingAddress.country || "Nepal",
      phone: params.buyerPhone,
    };

    // Update the order (note: phone is stored in shipping_address, not as separate column).
    // Re-checks status in the UPDATE itself: the pre-flight read above is racy
    // against a buyer cancelling in between.
    const { error: updateError } = await supabase
      .from("orders")
      .update({
        buyer_name: params.buyerName,
        buyer_email: params.buyerEmail.toLowerCase(),
        shipping_address: shippingAddress,
        updated_at: new Date().toISOString(),
      })
      .eq("id", params.orderId)
      .eq("status", "pending");

    if (updateError) {
      console.error("❌ Error updating order details:", updateError);
      return { success: false, error: updateError.message };
    }

    return { success: true };
  } catch (error) {
    console.error("💥 Error in updateOrderDetails:", error);
    return { success: false, error: "Failed to update order" };
  }
};

export const createProduct = async (data: CreateProductData) => {
  try {
    // IMPORTANT: Verify the user session before creating product
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError || !session) {
      console.error("❌ No active session found:", sessionError);
      return {
        success: false,
        error: {
          message:
            "You must be logged in to create a product. Please sign in again.",
        },
      };
    }

    // Verify that the store_id matches the authenticated user
    if (session.user.id !== data.store_id) {
      console.error("❌ User ID mismatch:", {
        sessionUserId: session.user.id,
        requestedStoreId: data.store_id,
      });
      return {
        success: false,
        error: { message: "Cannot create product for another user." },
      };
    }

    // Validate required images
    if (!data.cover_image) {
      console.error("❌ No cover image provided");
      return {
        success: false,
        error: { message: "Cover image is required" },
      };
    }

    if (!data.other_images || data.other_images.length === 0) {
      console.error("❌ No additional images provided");
      return {
        success: false,
        error: { message: "At least one additional image is required" },
      };
    }

    const { data: product, error } = await supabase
      .from("products")
      .insert({
        title: data.title,
        description: data.description,
        price: data.price,
        category: data.category,
        availability_count: data.availability_count,
        cover_image: data.cover_image,
        other_images: data.other_images,
        store_id: data.store_id,
        status: "available",
      })
      .select()
      .single();

    if (error) {
      // Table doesn't exist
      if (error.code === "PGRST205") {
        console.warn("⚠️  products table not found. Please run SQL migration.");
        return { success: false, error, tableNotFound: true };
      }

      // RLS policy violation
      if (error.code === "42501") {
        console.error("❌ RLS Policy Error:", error);
        console.error("This usually means:");
        console.error(
          "1. The products table RLS policies are not set up correctly",
        );
        console.error(
          "2. Your session token is not being sent with the request",
        );
        console.error("3. The auth.uid() does not match the store_id");
        return {
          success: false,
          error: {
            ...error,
            message:
              "Permission denied. Please check Supabase RLS policies and try logging out and back in.",
          },
          rlsError: true,
        };
      }

      // Foreign key constraint violation (profile doesn't exist)
      if (
        error.code === "23503" &&
        error.message?.includes("products_store_id_fkey")
      ) {
        console.error("❌ Foreign Key Error: Profile doesn't exist");
        console.error(
          "This means the user's profile was not created during signup",
        );
        console.error("store_id:", data.store_id);

        // Try to automatically create the missing profile
        const recoveryResult = await createMissingProfile();

        if (recoveryResult.success) {
          // Retry the product creation now that profile exists
          const { data: retryProduct, error: retryError } = await supabase
            .from("products")
            .insert({
              title: data.title,
              description: data.description,
              price: data.price,
              category: data.category,
              availability_count: data.availability_count,
              cover_image: data.cover_image,
              other_images: data.other_images,
              store_id: data.store_id,
              status: "available",
            })
            .select()
            .single();

          if (retryError) {
            console.error(
              "❌ Retry failed after profile recovery:",
              retryError,
            );
            return {
              success: false,
              error: {
                message:
                  "Profile was recovered but product creation still failed. Please try again.",
              },
            };
          }

          return { success: true, data: retryProduct, profileRecovered: true };
        } else {
          // Profile recovery failed
          return {
            success: false,
            error: {
              ...error,
              message:
                "Your profile is missing and could not be automatically recovered. Please sign out and sign up again, or contact support.",
            },
            profileMissing: true,
          };
        }
      }

      console.error("❌ Error creating product:", error);
      return { success: false, error };
    }

    return { success: true, data: product };
  } catch (error) {
    console.error("💥 Error in createProduct:", error);
    return { success: false, error };
  }
};

/**
 * Get available products for order creation (seller's products)
 */
export const getAvailableProductsForOrder = async (sellerId: string) => {
  try {
    const { data, error } = await supabase
      .from("products")
      .select("id, title, price, availability_count, cover_image, category")
      .eq("store_id", sellerId)
      .eq("status", "available")
      .gt("availability_count", 0)
      .order("title", { ascending: true });

    if (error) {
      console.error("❌ Error fetching products for order:", error);
      return { success: false, data: [], error };
    }

    return { success: true, data: data || [] };
  } catch (error) {
    console.error("💥 Error in getAvailableProductsForOrder:", error);
    return { success: false, data: [], error };
  }
};

/**
 * Create a manual order (seller-initiated)
 */
interface CreateManualOrderParams {
  seller_id: string;
  product_id: string;
  quantity: number;
  buyer_name: string;
  buyer_email: string;
  buyer_phone: string;
  street: string;
  city: string;
  district: string;
  country: string;
  shipping_fee: number;
  shipping_option: "home" | "branch";
  payment_method: "COD" | "Online" | "Manual/Cash Received";
  buyer_notes?: string;
  product_price: number;
}

export const createManualOrder = async (params: CreateManualOrderParams) => {
  try {
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError || !session) {
      return {
        success: false,
        error: { message: "You must be logged in to create an order." },
      };
    }

    // Verify seller matches authenticated user
    if (session.user.id !== params.seller_id) {
      return {
        success: false,
        error: { message: "Cannot create order for another user." },
      };
    }

    // Generate order code (format: #TV-YYMMDD-HHMMSS-XXXX)
    const now = new Date();
    const timestamp = Date.now();
    const year = now.getFullYear().toString().substring(2);
    const month = (now.getMonth() + 1).toString().padStart(2, "0");
    const day = now.getDate().toString().padStart(2, "0");
    const hours = now.getHours().toString().padStart(2, "0");
    const minutes = now.getMinutes().toString().padStart(2, "0");
    const seconds = now.getSeconds().toString().padStart(2, "0");
    const randomStr = Math.random().toString(36).substring(2, 9);
    const hash = Math.abs(
      `${timestamp}-${randomStr}`.split("").reduce((acc, char) => {
        return (acc << 5) - acc + char.charCodeAt(0);
      }, 0),
    );
    const code = hash
      .toString(36)
      .toUpperCase()
      .substring(0, 4)
      .padStart(4, "0");
    const orderCode = `#TV-${year}${month}${day}-${hours}${minutes}${seconds}-${code}`;

    // Calculate amounts
    const productCost = params.product_price * params.quantity;
    const totalAmount = productCost + params.shipping_fee;

    // Written at 5%; the orders trigger (migration 085) re-does the fee with the
    // seller's own rate (store / influencer / closet) and saves that rate.
    const platformFee = Math.round(productCost * 0.05);
    const sellersEarning = productCost - platformFee;

    // Create shipping address object
    const shippingAddress = {
      city: params.city,
      phone: params.buyer_phone,
      street: params.street,
      country: params.country,
      district: params.district,
    };

    // Insert order
    const { data: order, error } = await supabase
      .from("orders")
      .insert({
        seller_id: params.seller_id,
        product_id: params.product_id,
        quantity: params.quantity,
        buyer_email: params.buyer_email,
        buyer_name: params.buyer_name,
        shipping_address: shippingAddress,
        transaction_code: null,
        transaction_uuid: null,
        amount: totalAmount,
        shipping_fee: params.shipping_fee,
        shipping_option: params.shipping_option,
        payment_method: params.payment_method,
        status: "pending",
        order_code: orderCode,
        sellers_earning: sellersEarning,
        platform_earnings: platformFee,
      })
      .select()
      .single();

    if (error) {
      console.error("❌ Error creating manual order:", error);
      return { success: false, error: { message: error.message } };
    }

    // Update product availability - first check if it's still available
    const { data: product } = await supabase
      .from("products")
      .select("availability_count")
      .eq("id", params.product_id)
      .single();

    if (product && product.availability_count >= params.quantity) {
      const { error: updateError } = await supabase
        .from("products")
        .update({
          availability_count: product.availability_count - params.quantity,
        })
        .eq("id", params.product_id);

      if (updateError) {
        console.warn("⚠️  Failed to update product availability:", updateError);
        // Don't fail the order, just log the warning
      }
    } else {
      console.warn(
        "⚠️  Product availability insufficient or not found. Order created but inventory not updated.",
      );
    }

    return { success: true, data: order };
  } catch (error) {
    console.error("💥 Error in createManualOrder:", error);
    return { success: false, error };
  }
};

/**
 * Update order with NCM tracking information
 */
export const updateOrderWithNCM = async (
  orderId: string,
  ncmOrderId: number,
  deliveryType?: string,
) => {
  try {
    const now = new Date().toISOString();

    // Build initial ncm_data with creation info
    const initialNcmData = {
      order_id: ncmOrderId,
      cod_charge: "",
      delivery_charge: "",
      last_delivery_status: "Pickup Order Created",
      payment_status: "Pending",
      status_history: [
        {
          status: "Pickup Order Created",
          added_time: now,
        },
      ],
      last_synced_at: now,
      ...(deliveryType ? { delivery_type: deliveryType } : {}),
    };

    // Conditional on status: a buyer can cancel while the NCM modal is open,
    // and a blind update here would resurrect the cancelled order (and later
    // webhook cancels would restock it a second time).
    const { data: updatedRows, error } = await supabase
      .from("orders")
      .update({
        ncm_order_id: ncmOrderId,
        ncm_status: "sent_to_ncm",
        ncm_delivery_status: "Pickup Order Created",
        ncm_payment_status: "Pending",
        ncm_data: initialNcmData,
        ncm_last_synced_at: now,
        status: "processing",
        updated_at: now,
      })
      .eq("id", orderId)
      .eq("status", "pending")
      .select("id");

    if (error) {
      console.error("❌ Error updating order with NCM info:", error);
      return { success: false, error };
    }

    if (!updatedRows?.length) {
      console.warn("⚠️ Order no longer pending — NCM update skipped:", orderId);
      return { success: false, error: "ORDER_NOT_PENDING" };
    }

    // The net moves into the seller's pending balance in the database, once
    // per order (seller_revenue_add_pending, migration 046). A failed credit
    // must not fail the NCM hand-off, which has already happened.
    const { error: revenueError } = await supabase.rpc("seller_revenue_add_pending", { p_order_id: orderId });
    if (revenueError) console.error("❌ Pending revenue credit failed:", revenueError);

    // Delay background sync to avoid 429 rate limit — NCM API throttles
    // when requests arrive immediately after order creation.
    setTimeout(() => {
      syncNCMOrderStatus(orderId, ncmOrderId).catch((e) =>
        console.warn("⚠️ Background NCM sync failed:", e),
      );
    }, 3000);

    return { success: true };
  } catch (error) {
    console.error("💥 Error in updateOrderWithNCM:", error);
    return { success: false, error };
  }
};

/**
 * Sync order status from NCM
 * Fetches latest status from NCM API and updates local database
 * Note: If NCM API fails, we still return success with null data
 * so the UI can continue to work with cached data
 */
export const syncNCMOrderStatus = async (
  orderId: string,
  ncmOrderId: number,
) => {
  try {
    // Import NCM helpers dynamically to avoid circular dependency
    const { getNCMOrderDetails, getNCMOrderStatus } =
      await import("./ncm-helpers");

    // Fetch order details from NCM
    const detailsResult = await getNCMOrderDetails(ncmOrderId);

    if (!detailsResult.success || !detailsResult.data) {
      console.warn(
        "⚠️ Could not fetch NCM order details (API may have limited read access):",
        detailsResult.error,
      );

      // Just update the last synced timestamp so user knows we tried
      await supabase
        .from("orders")
        .update({
          ncm_last_synced_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", orderId);

      return {
        success: true,
        data: null,
        warning:
          "NCM status sync not available. Please check the NCM portal for updates.",
      };
    }

    const ncmDetails = detailsResult.data;
    const now = new Date().toISOString();

    // Fetch status history for the full timeline
    let statusHistory: { status: string; added_time: string }[] = [];
    try {
      const statusResult = await getNCMOrderStatus(ncmOrderId);
      if (statusResult.success && statusResult.data) {
        statusHistory = statusResult.data.map((s) => ({
          status: s.status,
          added_time: s.added_time,
        }));
      }
    } catch (e) {
      console.warn("⚠️ Could not fetch NCM status history:", e);
    }

    // Determine if order should be marked as completed based on NCM status
    const isDelivered = ncmDetails.last_delivery_status === "Delivered";
    const isReturned = ncmDetails.last_delivery_status === "Returned";
    const isCancelled = ncmDetails.last_delivery_status === "Cancelled";

    // Build the cached NCM data object (JSONB)
    const ncmData = {
      order_id: ncmOrderId,
      cod_charge: ncmDetails.cod_charge,
      delivery_charge: ncmDetails.delivery_charge,
      last_delivery_status: ncmDetails.last_delivery_status,
      payment_status: ncmDetails.payment_status,
      status_history: statusHistory,
      last_synced_at: now,
    };

    // Build update object
    const updateData: Record<string, any> = {
      ncm_delivery_status: ncmDetails.last_delivery_status,
      ncm_payment_status: ncmDetails.payment_status,
      ncm_delivery_charge: parseFloat(ncmDetails.delivery_charge) || null,
      ncm_last_synced_at: now,
      ncm_data: ncmData,
      updated_at: now,
    };

    // Update main order status based on NCM delivery status
    if (isDelivered) {
      updateData.status = "completed";
      // Stamp the completion time — basis for the 2-day refund window (032).
      updateData.completed_at = now;
    } else if (isCancelled) {
      updateData.status = "cancelled";
    } else if (isReturned) {
      updateData.status = "refunded";
      console.log("↩️ NCM marked as Returned → Order status set to 'refunded'");
    }

    // Update local database with NCM data
    const { error } = await supabase
      .from("orders")
      .update(updateData)
      .eq("id", orderId);

    if (error) {
      console.error("❌ Error updating order with NCM sync data:", error);
      return { success: false, error };
    }

    // Order just reached "completed" via delivery — credit the buyer's
    // ThriftCoin. Idempotent server-side, so repeated syncs never double-award.
    if (isDelivered) {
      await awardThriftcoinForOrder(orderId);
    }

    return {
      success: true,
      data: {
        delivery_status: ncmDetails.last_delivery_status,
        payment_status: ncmDetails.payment_status,
        delivery_charge: ncmDetails.delivery_charge,
        cod_charge: ncmDetails.cod_charge,
      },
    };
  } catch (error) {
    console.error("💥 Error in syncNCMOrderStatus:", error);
    // Still return success so UI doesn't show error
    return { success: true, data: null, warning: "Could not connect to NCM" };
  }
};

// ============================================================
// Notification Helpers
// ============================================================

export const getNotifications = async (
  userId: string,
  limit = 20,
  offset = 0,
): Promise<{ success: boolean; data: AppNotification[]; count: number }> => {
  try {
    const { data, error, count } = await supabase
      .from("notifications")
      .select("*", { count: "exact" })
      .eq("user_id", userId)
      .neq("is_deleted", true)
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      if (isNetworkError(error)) console.warn("⚠️  Notifications not loaded — network unavailable.");
      else console.error("Error fetching notifications:", JSON.stringify(error));
      return { success: false, data: [], count: 0 };
    }

    return { success: true, data: data || [], count: count || 0 };
  } catch (error) {
    console.error("Error in getNotifications:", error);
    return { success: false, data: [], count: 0 };
  }
};

export const softDeleteNotification = async (id: string): Promise<boolean> => {
  const { error } = await supabase
    .from("notifications")
    .update({ is_deleted: true })
    .eq("id", id);
  if (error) console.error("Error deleting notification:", error);
  return !error;
};

export const getUnreadNotificationCount = async (
  userId: string,
): Promise<number> => {
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) return 0;

    const { data, error } = await supabase
      .from("notifications")
      .select("id")
      .eq("user_id", userId)
      .eq("is_read", false)
      .neq("is_deleted", true);

    if (error) {
      console.error("Error fetching unread count:", JSON.stringify(error));
      return 0;
    }

    return data?.length || 0;
  } catch (error) {
    console.error("Error in getUnreadNotificationCount:", error);
    return 0;
  }
};

export const markNotificationAsRead = async (
  notificationId: string,
): Promise<boolean> => {
  try {
    const { data, error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", notificationId)
      .select("id");

    if (error) {
      console.error("Error marking notification as read:", error);
      return false;
    }

    if (!data || data.length === 0) {
      console.warn(
        "markNotificationAsRead: no rows updated for id:",
        notificationId,
      );
      return false;
    }

    return true;
  } catch (error) {
    console.error("Error in markNotificationAsRead:", error);
    return false;
  }
};

export const markNotificationAsUnread = async (
  notificationId: string,
): Promise<boolean> => {
  try {
    const { data, error } = await supabase
      .from("notifications")
      .update({ is_read: false })
      .eq("id", notificationId)
      .select("id");
    if (error) { console.error("Error marking notification as unread:", error); return false; }
    return !!(data && data.length > 0);
  } catch (error) {
    console.error("Error in markNotificationAsUnread:", error);
    return false;
  }
};

export const markAllNotificationsAsRead = async (
  userId: string,
): Promise<boolean> => {
  try {
    const { data, error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("user_id", userId)
      .eq("is_read", false)
      .select("id");

    if (error) {
      console.error("Error marking all notifications as read:", error);
      return false;
    }

    console.log("Marked", data?.length || 0, "notifications as read");
    return true;
  } catch (error) {
    console.error("Error in markAllNotificationsAsRead:", error);
    return false;
  }
};

// ── Founder Circle helpers ──────────────────────────────────────────────────

/**
 * Verify a founder access code against the founder_circle_applications table.
 * On success, marks the user's profile as a founder and captures their role.
 */
export const verifyFounderAccess = async (
  code: string,
  email: string,
): Promise<{ success: boolean; error?: string }> => {
  try {
    const trimmedCode = code.trim().toUpperCase();

    // Always bind verification to the signed-in account email.
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return {
        success: false,
        error: "You must be signed in to verify founder access.",
      };
    }

    const authEmail = user.email?.trim().toLowerCase();
    if (!authEmail) {
      return {
        success: false,
        error: "Your account email is missing. Please contact support.",
      };
    }

    const trimmedEmail = email.trim().toLowerCase();
    if (trimmedEmail !== authEmail) {
      return {
        success: false,
        error: "Please use the same email as your signed-in account.",
      };
    }

    // RLS blocks direct client reads on founder applications, so use a
    // SECURITY DEFINER RPC that safely validates code+email.
    const { data, error: lookupError } = await supabase.rpc(
      "verify_founder_access",
      {
        p_code: trimmedCode,
        p_email: trimmedEmail,
      },
    );

    const application = Array.isArray(data) ? data[0] : data;

    if (lookupError) {
      console.error("Founder lookup error:", lookupError);
      if (lookupError.code === "PGRST202") {
        return {
          success: false,
          error:
            "Founder verification is not configured on the server yet. Please run the latest Supabase migration.",
        };
      }
      return {
        success: false,
        error: "Could not verify access code. Please try again.",
      };
    }

    if (!application) {
      return {
        success: false,
        error: "Invalid access code or email. Please check and try again.",
      };
    }

    if (!application.is_approved) {
      return {
        success: false,
        error:
          "Your application is still under review. We'll notify you once it's approved.",
      };
    }

    const { error: updateError } = await supabase
      .from("profiles")
      .update({
        is_founder: true,
        is_founder_creator: application.is_creator,
        is_founder_seller: application.is_seller,
        founder_verified_at: new Date().toISOString(),
      })
      .eq("id", user.id);

    if (updateError) {
      console.error("Error updating founder status:", updateError);
      return {
        success: false,
        error: "Failed to activate founder status. Please try again.",
      };
    }

    return { success: true };
  } catch (err) {
    console.error("Unexpected error in verifyFounderAccess:", err);
    return {
      success: false,
      error: "An unexpected error occurred. Please try again.",
    };
  }
};

/**
 * Generate a unique referral code for a Founding Creator and persist it.
 * If the user already has a code, returns the existing one.
 */
const mapReferralApplyError = (errorCode: string): string => {
  switch (errorCode) {
    case "invalid_code":
      return "Invalid referral code. Please check and try again.";
    case "self_referral":
      return "You cannot use your own referral code.";
    case "inactive":
      return "This referral code is currently inactive.";
    case "expired":
      return "This referral code has expired.";
    case "max_redemptions_reached":
      return "This referral code has reached its usage limit.";
    case "throttled":
      return "Too many referral attempts. Please wait a bit and try again.";
    default:
      return "Failed to apply referral code. Please try again.";
  }
};

interface MyReferralCodeResult {
  code: string | null;
  referralId: string | null;
  isActive: boolean;
  expiresAt: string | null;
  maxRedemptions: number | null;
  usedCount: number;
}

const REFERRAL_CODE_REGEX = /^[A-Z0-9_-]{4,24}$/;
const MAX_REFERRAL_CODE_GENERATION_ATTEMPTS = 20;

const generateRandomReferralCodeValue = () => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "THRIFT-";

  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }

  return code;
};

export const generateReferralCodeSuggestion = () =>
  generateRandomReferralCodeValue();

const normalizeReferralCode = (value: string | null | undefined) =>
  (value ?? "").trim().toUpperCase();

const isSameReferralCode = (
  left: string | null | undefined,
  right: string | null | undefined,
) => normalizeReferralCode(left) === normalizeReferralCode(right);

export const generateReferralCode = async (
  userId: string,
  userEmail: string,
): Promise<{ success: boolean; code?: string; error?: string }> => {
  try {
    // Return existing code if one already exists
    const existing = await getMyReferralCode(userId);
    if (existing.code) {
      return { success: true, code: existing.code };
    }

    for (
      let attempt = 0;
      attempt < MAX_REFERRAL_CODE_GENERATION_ATTEMPTS;
      attempt++
    ) {
      const code = generateRandomReferralCodeValue();

      const { error } = await supabase.from("referrals").insert({
        referrer_id: userId,
        referrer_email: userEmail.toLowerCase(),
        code,
      });

      if (!error) {
        return { success: true, code };
      }

      // Unique violation: race condition — re-fetch the row that won the race
      if (error.code === "23505") {
        const retry = await getMyReferralCode(userId);
        if (retry.code) return { success: true, code: retry.code };
        continue;
      }

      console.error("Error generating referral code:", error);
      return {
        success: false,
        error: "Failed to generate referral code. Please try again.",
      };
    }

    return {
      success: false,
      error: "Could not generate a unique referral code. Please try again.",
    };
  } catch (err) {
    console.error("Unexpected error in generateReferralCode:", err);
    return { success: false, error: "An unexpected error occurred." };
  }
};

export const createCustomReferralCode = async (
  userId: string,
  userEmail: string,
  customCode: string,
): Promise<{ success: boolean; code?: string; error?: string }> => {
  try {
    const existing = await getMyReferralCode(userId);
    if (existing.code) {
      return { success: true, code: existing.code };
    }

    const normalizedCode = customCode.trim().toUpperCase();
    if (!REFERRAL_CODE_REGEX.test(normalizedCode)) {
      return {
        success: false,
        error: "Code must be 4-24 chars and use only letters, numbers, _ or -.",
      };
    }

    const { error } = await supabase.from("referrals").insert({
      referrer_id: userId,
      referrer_email: userEmail.toLowerCase(),
      code: normalizedCode,
    });

    if (error) {
      if (error.code === "23505") {
        if (error.message?.includes("referrals_one_code_per_referrer")) {
          const retry = await getMyReferralCode(userId);
          if (retry.code) return { success: true, code: retry.code };
        }
        return {
          success: false,
          error: "This code is already taken. Try another one.",
        };
      }

      console.error("Error creating custom referral code:", error);
      return {
        success: false,
        error: "Failed to create custom referral code. Please try again.",
      };
    }

    return { success: true, code: normalizedCode };
  } catch (err) {
    console.error("Unexpected error in createCustomReferralCode:", err);
    return { success: false, error: "An unexpected error occurred." };
  }
};

/**
 * Retrieve the current user's referral code (if any).
 */
export const getMyReferralCode = async (
  userId: string,
): Promise<MyReferralCodeResult> => {
  try {
    const { data, error } = await supabase
      .from("referrals")
      .select("id, code, is_active, expires_at, max_redemptions")
      .eq("referrer_id", userId)
      .maybeSingle();

    if (error) {
      console.error("Error fetching referral code:", error);
      return {
        code: null,
        referralId: null,
        isActive: false,
        expiresAt: null,
        maxRedemptions: null,
        usedCount: 0,
      };
    }

    if (!data?.id) {
      return {
        code: null,
        referralId: null,
        isActive: false,
        expiresAt: null,
        maxRedemptions: null,
        usedCount: 0,
      };
    }

    const { count, error: countError } = await supabase
      .from("referral_users")
      .select("id", { count: "exact", head: true })
      .eq("referral_id", data.id);

    if (countError) {
      console.error("Error fetching referral usage count:", countError);
    }

    return {
      code: data.code ?? null,
      referralId: data.id,
      isActive: data.is_active ?? true,
      expiresAt: data.expires_at ?? null,
      maxRedemptions: data.max_redemptions ?? null,
      usedCount: count ?? 0,
    };
  } catch (err) {
    console.error("Unexpected error in getMyReferralCode:", err);
    return {
      code: null,
      referralId: null,
      isActive: false,
      expiresAt: null,
      maxRedemptions: null,
      usedCount: 0,
    };
  }
};

export const deleteReferralCode = async (
  userId: string,
): Promise<{ success: boolean; error?: string }> => {
  try {
    const { data: rpcData, error: rpcError } = await supabase.rpc(
      "change_referral_code_atomic",
      {
        p_user_id: userId,
      },
    );

    if (!rpcError && rpcData) {
      const success = rpcData.success === true;
      if (!success) {
        if (rpcData.error === "code_used") {
          return {
            success: false,
            error:
              "This referral code has already been used and cannot be changed.",
          };
        }
        return { success: false, error: "Failed to change referral code." };
      }

      return { success: true };
    }

    // Fallback path before RPC migration is applied.
    if (rpcError && rpcError.code !== "PGRST202") {
      console.error("Error deleting referral code via RPC:", rpcError);
    }

    const { referralId } = await getMyReferralCode(userId);
    if (!referralId) return { success: true };

    const { count: usageCount, error: usageError } = await supabase
      .from("referral_users")
      .select("id", { count: "exact", head: true })
      .eq("referral_id", referralId);

    if (usageError) {
      console.error("Error checking referral usage:", usageError);
      return { success: false, error: "Failed to verify referral usage." };
    }

    if ((usageCount ?? 0) > 0) {
      return {
        success: false,
        error:
          "This referral code has already been used and cannot be changed.",
      };
    }

    const { error: deleteError } = await supabase
      .from("referrals")
      .delete()
      .eq("id", referralId)
      .eq("referrer_id", userId);

    if (deleteError) {
      console.error("Error deleting referral code:", deleteError);
      return { success: false, error: "Failed to change referral code." };
    }

    return { success: true };
  } catch (err) {
    console.error("Unexpected error in deleteReferralCode:", err);
    return { success: false, error: "An unexpected error occurred." };
  }
};

export const changeReferralCode = async (
  userId: string,
  nextCode?: string,
): Promise<{ success: boolean; code?: string; error?: string }> => {
  try {
    const current = await getMyReferralCode(userId);

    if (!current.referralId) {
      return { success: false, error: "No referral code found." };
    }

    if (current.usedCount > 0) {
      return {
        success: false,
        error:
          "This referral code has already been used and cannot be changed.",
      };
    }

    const normalizedCode = nextCode?.trim().toUpperCase();
    if (normalizedCode && !REFERRAL_CODE_REGEX.test(normalizedCode)) {
      return {
        success: false,
        error: "Code must be 4-24 chars and use only letters, numbers, _ or -.",
      };
    }

    if (normalizedCode && normalizedCode === current.code) {
      return {
        success: false,
        error: "Enter a different code to make a change.",
      };
    }

    const recreateCode = async (): Promise<{
      success: boolean;
      code?: string;
      error?: string;
    }> => {
      const deleteResult = await deleteReferralCode(userId);
      if (!deleteResult.success) {
        return {
          success: false,
          error: deleteResult.error || "Failed to change referral code.",
        };
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();

      const email = user?.email?.toLowerCase().trim();
      if (!email) {
        return {
          success: false,
          error: "Could not verify account email for referral code update.",
        };
      }

      if (normalizedCode) {
        return createCustomReferralCode(userId, email, normalizedCode);
      }

      return generateReferralCode(userId, email);
    };

    const attempts = normalizedCode
      ? [normalizedCode]
      : Array.from({ length: MAX_REFERRAL_CODE_GENERATION_ATTEMPTS }, () =>
          generateRandomReferralCodeValue(),
        );

    for (const candidateCode of attempts) {
      const { data, error } = await supabase
        .from("referrals")
        .update({ code: candidateCode })
        .eq("id", current.referralId)
        .eq("referrer_id", userId)
        .select("code")
        .maybeSingle();

      if (!error && data?.code) {
        return { success: true, code: data.code };
      }

      if (!error) {
        const refreshed = await getMyReferralCode(userId);
        if (isSameReferralCode(refreshed.code, candidateCode)) {
          return { success: true, code: refreshed.code ?? candidateCode };
        }

        // Some PostgREST setups can return empty update payloads even when write succeeded.
        // Verify with a direct code lookup before declaring failure.
        const { data: verifyByCode, error: verifyError } = await supabase
          .from("referrals")
          .select("code")
          .eq("referrer_id", userId)
          .eq("code", candidateCode)
          .maybeSingle();

        if (!verifyError && verifyByCode?.code) {
          return { success: true, code: verifyByCode.code };
        }

        if (normalizedCode) {
          return recreateCode();
        }

        continue;
      }

      if (error?.code === "23505") {
        if (normalizedCode) {
          return {
            success: false,
            error: "This code is already taken. Try another one.",
          };
        }

        continue;
      }

      if (error?.code === "42501") {
        return recreateCode();
      }

      if (error?.code === "PGRST116") {
        if (normalizedCode) {
          return recreateCode();
        }
        continue;
      }

      if (error) {
        console.error("Error changing referral code:", error);
        if (normalizedCode) {
          return recreateCode();
        }
        continue;
      }
    }

    if (!normalizedCode) {
      const recreateResult = await recreateCode();
      if (recreateResult.success) return recreateResult;
    }

    return {
      success: false,
      error: "Could not generate a unique referral code. Please try again.",
    };
  } catch (err) {
    console.error("Unexpected error in changeReferralCode:", err);
    return { success: false, error: "An unexpected error occurred." };
  }
};

export const toggleReferralCode = async (
  userId: string,
): Promise<{ success: boolean; isActive?: boolean; error?: string }> => {
  try {
    const { data: rpcData, error: rpcError } = await supabase.rpc(
      "toggle_referral_code_atomic",
      {
        p_user_id: userId,
      },
    );

    if (!rpcError && rpcData) {
      if (rpcData.success !== true) {
        return { success: false, error: "Failed to update referral status." };
      }

      return {
        success: true,
        isActive: rpcData.is_active === true,
      };
    }

    if (rpcError && rpcError.code !== "PGRST202") {
      console.error("Error toggling referral code via RPC:", rpcError);
    }

    const current = await getMyReferralCode(userId);
    if (!current.referralId) {
      return { success: false, error: "No referral code found." };
    }

    const newActive = !current.isActive;
    const { error } = await supabase
      .from("referrals")
      .update({ is_active: newActive })
      .eq("id", current.referralId)
      .eq("referrer_id", userId);

    if (error) {
      console.error("Error toggling referral code:", error);
      return { success: false, error: "Failed to update referral status." };
    }

    return { success: true, isActive: newActive };
  } catch (err) {
    console.error("Unexpected error in toggleReferralCode:", err);
    return { success: false, error: "An unexpected error occurred." };
  }
};

/**
 * Apply a referral code at the end of signup.
 * Validates the code exists, then creates a referral_users row linking
 * the new user to the creator who referred them.
 * A user can only be referred once (enforced by DB unique index).
 */
export const applyReferralCode = async (
  code: string,
  userId: string,
  userEmail: string,
): Promise<{ success: boolean; error?: string }> => {
  try {
    const trimmedCode = code.trim().toUpperCase();

    const { data: rpcData, error: rpcError } = await supabase.rpc(
      "apply_referral_code_atomic",
      {
        p_code: trimmedCode,
        p_user_id: userId,
        p_user_email: userEmail.toLowerCase().trim(),
      },
    );

    if (!rpcError && rpcData) {
      if (rpcData.success === true) {
        return { success: true };
      }
      return {
        success: false,
        error: mapReferralApplyError(rpcData.error || "unknown"),
      };
    }

    if (rpcError && rpcError.code !== "PGRST202") {
      // If RPC fails unexpectedly, continue with the direct table fallback
      // so valid codes still work while backend migration/state is fixed.
      console.error("Error applying referral code via RPC:", rpcError);
    }

    // Resolve the referral row for this code
    const { data: referral, error: lookupError } = await supabase
      .from("referrals")
      .select("id, referrer_id, is_active, expires_at, max_redemptions")
      .eq("code", trimmedCode)
      .maybeSingle();

    if (lookupError) {
      console.error("Error looking up referral code:", lookupError);
      return {
        success: false,
        error: "Could not validate referral code. Please try again.",
      };
    }

    if (!referral) {
      return {
        success: false,
        error: "Invalid referral code. Please check and try again.",
      };
    }

    if (referral.is_active === false) {
      return {
        success: false,
        error: "This referral code is currently inactive.",
      };
    }

    if (
      referral.expires_at &&
      referral.expires_at <= new Date().toISOString()
    ) {
      return {
        success: false,
        error: "This referral code has expired.",
      };
    }

    // Prevent self-referral
    if (referral.referrer_id === userId) {
      return {
        success: false,
        error: "You cannot use your own referral code.",
      };
    }

    if (typeof referral.max_redemptions === "number") {
      const { count: redemptionCount, error: countError } = await supabase
        .from("referral_users")
        .select("id", { count: "exact", head: true })
        .eq("referral_id", referral.id);

      if (countError) {
        console.error("Error checking redemption count:", countError);
        return {
          success: false,
          error: "Could not validate referral code. Please try again.",
        };
      }

      if ((redemptionCount ?? 0) >= referral.max_redemptions) {
        return {
          success: false,
          error: "This referral code has reached its usage limit.",
        };
      }
    }

    const { error: insertError } = await supabase
      .from("referral_users")
      .insert({
        referral_id: referral.id,
        referred_user_id: userId,
        referred_email: userEmail.toLowerCase(),
      });

    if (insertError) {
      // Unique violation means this user was already referred
      if (insertError.code === "23505") {
        return { success: true }; // Idempotent — treat as success
      }
      console.error("Error applying referral code:", insertError);
      return {
        success: false,
        error: "Failed to apply referral code. You may have already used one.",
      };
    }

    return { success: true };
  } catch (err) {
    console.error("Unexpected error in applyReferralCode:", err);
    return { success: false, error: "An unexpected error occurred." };
  }
};

/**
 * Fetch referral stats for a Founding Creator —
 * how many users they've referred and how many are still in the commission window.
 */
export const getReferralStats = async (
  userId: string,
): Promise<{ totalReferred: number; activeCommissions: number }> => {
  try {
    const { referralId } = await getMyReferralCode(userId);
    if (!referralId) return { totalReferred: 0, activeCommissions: 0 };

    const now = new Date().toISOString();
    const { data, error } = await supabase
      .from("referral_users")
      .select("id, commission_expires_at")
      .eq("referral_id", referralId);

    if (error) {
      console.error("Error fetching referral stats:", error);
      return { totalReferred: 0, activeCommissions: 0 };
    }

    const totalReferred = data?.length ?? 0;
    const activeCommissions =
      data?.filter((r) => r.commission_expires_at > now).length ?? 0;

    return { totalReferred, activeCommissions };
  } catch (err) {
    console.error("Unexpected error in getReferralStats:", err);
    return { totalReferred: 0, activeCommissions: 0 };
  }
};

export const getReferredUsers = async (
  userId: string,
): Promise<
  {
    referredUserId: string;
    referredEmail: string;
    storeUsername: string | null;
    profileImage: string | null;
    createdAt: string;
    commissionExpiresAt: string;
  }[]
> => {
  try {
    const { referralId } = await getMyReferralCode(userId);
    if (!referralId) return [];

    const { data, error } = await supabase
      .from("referral_users")
      .select(
        "referred_user_id, referred_email, created_at, commission_expires_at",
      )
      .eq("referral_id", referralId)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching referred users:", error);
      return [];
    }

    const referredUserIds = (data || [])
      .map((row) => row.referred_user_id)
      .filter((id): id is string => !!id);

    let profileById = new Map<
      string,
      { store_username: string | null; profile_image: string | null }
    >();

    if (referredUserIds.length > 0) {
      const { data: profileRows, error: profileError } = await supabase
        .from("profiles")
        .select("id, store_username, profile_image")
        .in("id", referredUserIds);

      if (profileError) {
        // Keep referral list usable even if profile lookup is blocked by RLS.
        console.error("Error fetching referred user profiles:", profileError);
      } else {
        profileById = new Map(
          (profileRows || []).map((row) => [
            row.id,
            {
              store_username: row.store_username ?? null,
              profile_image: row.profile_image ?? null,
            },
          ]),
        );
      }
    }

    return (data || []).map((row) => ({
      referredUserId: row.referred_user_id,
      referredEmail: row.referred_email,
      storeUsername:
        profileById.get(row.referred_user_id)?.store_username ?? null,
      profileImage:
        profileById.get(row.referred_user_id)?.profile_image ?? null,
      createdAt: row.created_at,
      commissionExpiresAt: row.commission_expires_at,
    }));
  } catch (err) {
    console.error("Unexpected error in getReferredUsers:", err);
    return [];
  }
};

/**
 * Get top selling products by seller for analytics/performance
 * Returns products sorted by total quantity sold
 */
interface TopSellingProduct {
  id: string;
  title: string;
  coverImage: string | null;
  totalQuantity: number;
  totalEarnings: number;
}

export const getTopSellingProducts = async (
  sellerId: string,
  limit: number = 3,
): Promise<TopSellingProduct[]> => {
  try {
    // Get orders for this seller
    const { data: orders, error: ordersError } = await supabase
      .from("orders")
      .select(
        `
        id,
        product_id,
        quantity,
        sellers_earning,
        product:product_id(id, title, cover_image)
      `,
      )
      .eq("seller_id", sellerId)
      .in("status", ["completed", "pending"]); // Only completed or pending orders

    if (ordersError) {
      console.error("❌ Error fetching top products:", ordersError);
      return [];
    }

    // Get order_items for multi-product orders
    const multiProductOrderIds = (orders || [])
      .filter((o: any) => !o.product_id)
      .map((o: any) => o.id);

    let orderItems: any[] = [];
    if (multiProductOrderIds.length > 0) {
      const { data: items, error: itemsError } = await supabase
        .from("order_items")
        .select("product_id, quantity, price, order_id");

      if (!itemsError && items) {
        orderItems = items;
      }
    }

    // Get product details for order_items
    let productsMap: Record<string, any> = {};
    if (orderItems.length > 0) {
      const productIds = [...new Set(orderItems.map((i) => i.product_id))];
      const { data: products } = await supabase
        .from("products")
        .select("id, title, cover_image")
        .in("id", productIds);

      if (products) {
        products.forEach((p: any) => {
          productsMap[p.id] = p;
        });
      }
    }

    // Aggregate sales by product
    const productMap = new Map<
      string,
      {
        title: string;
        coverImage: string | null;
        quantity: number;
        earnings: number;
      }
    >();

    // Process regular orders
    (orders || []).forEach((order: any) => {
      if (order.product_id && order.product) {
        const key = order.product_id;
        const existing = productMap.get(key) || {
          title: order.product.title,
          coverImage: order.product.cover_image,
          quantity: 0,
          earnings: 0,
        };
        existing.quantity += order.quantity || 1;
        existing.earnings += order.sellers_earning || 0;
        productMap.set(key, existing);
      }
    });

    // Process order_items
    orderItems.forEach((item: any) => {
      const key = item.product_id;
      const product = productsMap[key];
      if (product) {
        const existing = productMap.get(key) || {
          title: product.title,
          coverImage: product.cover_image,
          quantity: 0,
          earnings: 0,
        };
        existing.quantity += item.quantity || 1;
        existing.earnings += item.price * (item.quantity || 1);
        productMap.set(key, existing);
      }
    });

    // Convert to array and sort by total quantity (descending)
    const topProducts = Array.from(productMap.entries())
      .map(([id, data]) => ({
        id,
        title: data.title,
        coverImage: data.coverImage,
        totalQuantity: data.quantity,
        totalEarnings: data.earnings,
      }))
      .sort((a, b) => b.totalQuantity - a.totalQuantity)
      .slice(0, limit);

    return topProducts;
  } catch (error) {
    console.error("💥 Error in getTopSellingProducts:", error);
    return [];
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// Custom Order
// ─────────────────────────────────────────────────────────────────────────────

export interface CreateCustomOrderItem {
  product_id: string;
  product_name: string;
  price: number;
  quantity: number;
  cover_image?: string | null;
}

export interface CreateCustomOrderParams {
  seller_id: string;
  items: CreateCustomOrderItem[];
  buyer_name: string;
  buyer_email: string;
  buyer_phone: string;
  street: string;
  city: string;
  district: string;
  shipping_fee: number;
  shipping_option: "home" | "branch";
  payment_method: "COD" | "Online" | "Manual/Cash Received";
  notes?: string;
}

export const createCustomOrder = async (params: CreateCustomOrderParams) => {
  try {
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError || !session) {
      return { success: false, error: { message: "You must be logged in to create an order." } };
    }

    if (session.user.id !== params.seller_id) {
      return { success: false, error: { message: "Cannot create order for another user." } };
    }

    // Generate order code
    const now = new Date();
    const timestamp = Date.now();
    const year = now.getFullYear().toString().substring(2);
    const month = (now.getMonth() + 1).toString().padStart(2, "0");
    const day = now.getDate().toString().padStart(2, "0");
    const hours = now.getHours().toString().padStart(2, "0");
    const minutes = now.getMinutes().toString().padStart(2, "0");
    const seconds = now.getSeconds().toString().padStart(2, "0");
    const randomStr = Math.random().toString(36).substring(2, 9);
    const hash = Math.abs(
      `${timestamp}-${randomStr}`.split("").reduce((acc, char) => {
        return (acc << 5) - acc + char.charCodeAt(0);
      }, 0),
    );
    const code = hash.toString(36).toUpperCase().substring(0, 4).padStart(4, "0");
    const orderCode = `#TV-${year}${month}${day}-${hours}${minutes}${seconds}-${code}`;

    const itemsSubtotal = params.items.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0,
    );
    const totalQuantity = params.items.reduce((sum, item) => sum + item.quantity, 0);
    const totalAmount = itemsSubtotal + params.shipping_fee;
    // 5% here; the orders trigger (085) applies the seller's own rate.
    const platformFee = Math.round(itemsSubtotal * 0.05);
    const sellersEarning = itemsSubtotal - platformFee;

    const shippingAddress = {
      street: params.street,
      city: params.city,
      district: params.district,
      country: "Nepal",
      phone: params.buyer_phone,
      is_custom_order: true,
      ...(params.notes ? { notes: params.notes } : {}),
    };

    const { data: order, error } = await supabase
      .from("orders")
      .insert({
        seller_id: params.seller_id,
        product_id: params.items[0].product_id,
        quantity: totalQuantity,
        buyer_email: params.buyer_email,
        buyer_name: params.buyer_name,
        shipping_address: shippingAddress,
        transaction_code: null,
        transaction_uuid: null,
        amount: totalAmount,
        shipping_fee: params.shipping_fee,
        items_subtotal: itemsSubtotal,
        shipping_option: params.shipping_option,
        payment_method: params.payment_method,
        status: "pending",
        order_code: orderCode,
        sellers_earning: sellersEarning,
        platform_earnings: platformFee,
      })
      .select()
      .single();

    if (error) {
      console.error("❌ Error creating custom order:", error);
      return { success: false, error: { message: error.message } };
    }

    const { error: itemsError } = await supabase.from("order_items").insert(
      params.items.map((item) => ({
        order_id: order.id,
        product_id: item.product_id,
        product_name: item.product_name,
        price: item.price,
        quantity: item.quantity,
        cover_image: item.cover_image ?? null,
      })),
    );

    if (itemsError) {
      console.error("❌ Error inserting order_items:", itemsError);
      // Roll back the order so we don't leave an orphaned row
      await supabase.from("orders").delete().eq("id", order.id);
      return { success: false, error: { message: itemsError.message } };
    }

    return { success: true, data: order };
  } catch (error) {
    console.error("💥 Error in createCustomOrder:", error);
    return { success: false, error };
  }
};

// ─── Buyer-initiated COD order ────────────────────────────────────────────────

/**
 * Make an offer (068): with p_price_offer_id the order RPCs raise stable
 * tokens (OFFER_EXPIRED, PRODUCT_UNAVAILABLE, …). Turn one into a friendly
 * line and keep the token so checkout can tell a deal that's gone. Anything
 * else is left to the caller's usual handling.
 */
function priceOfferOrderError(
  priceOfferId: string | null | undefined,
  raw: string | undefined,
): { error: string; errorCode: string } | null {
  const token = (raw ?? "").trim();
  if (!priceOfferId || !/^[A-Z_]+$/.test(token)) return null;
  return { error: offerErrorMessage(token), errorCode: token };
}

export interface CreateBuyerCodOrderParams {
  productId: string;
  sellerId: string;
  productName: string;
  productPrice: number;
  quantity: number;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  street: string;
  city: string;
  district: string;
  shippingOption: "home" | "branch";
  shippingFee: number;
  buyerNotes?: string;
  /** Optional offer code resolved via validateCheckoutOfferCode. */
  offer?: AppliedCheckoutOffer | null;
  /**
   * Make an offer: buy at this accepted offer's price (server-priced,
   * quantity 1, no offer code). Left out of the RPC call when unset.
   */
  priceOfferId?: string | null;
}

export const createBuyerCodOrder = async (
  params: CreateBuyerCodOrderParams,
): Promise<{ success: boolean; orderId?: string; orderCode?: string; error?: string; errorCode?: string }> => {
  try {
    // Generate order code
    const now = new Date();
    const timestamp = Date.now();
    const year = now.getFullYear().toString().substring(2);
    const month = (now.getMonth() + 1).toString().padStart(2, "0");
    const day = now.getDate().toString().padStart(2, "0");
    const hours = now.getHours().toString().padStart(2, "0");
    const minutes = now.getMinutes().toString().padStart(2, "0");
    const seconds = now.getSeconds().toString().padStart(2, "0");
    const randomStr = Math.random().toString(36).substring(2, 9);
    const hash = Math.abs(
      `${timestamp}-${randomStr}`.split("").reduce((acc, char) => {
        return (acc << 5) - acc + char.charCodeAt(0);
      }, 0),
    );
    const code = hash.toString(36).toUpperCase().substring(0, 4).padStart(4, "0");
    const orderCode = `#TV-${year}${month}${day}-${hours}${minutes}${seconds}-${code}`;

    // All money math, the offer re-resolution, the orders INSERT, offer-usage
    // recording and stock decrement happen server-side in the
    // `create_buyer_cod_order` SECURITY DEFINER RPC. It runs as the function
    // owner, so it bypasses RLS on `orders` entirely (a raw client INSERT is
    // blocked by RLS, and the buyer also can't SELECT the row back). Price is
    // re-read from `products` and the offer re-validated inside the function,
    // so neither can be tampered with from the client.
    const { data: rpcRows, error: rpcError } = await supabase.rpc(
      "create_buyer_cod_order",
      {
        p_product_id: params.productId,
        p_seller_id: params.sellerId,
        p_quantity: params.quantity,
        p_buyer_name: params.buyerName,
        p_buyer_email: params.buyerEmail,
        p_buyer_phone: params.buyerPhone,
        p_street: params.street,
        p_city: params.city,
        p_district: params.district,
        p_shipping_option: params.shippingOption,
        p_shipping_fee: params.shippingFee,
        p_order_code: orderCode,
        p_buyer_notes: params.buyerNotes ?? null,
        // Seller, admin and Thriftverse codes travel in separate params — only
        // one is ever set (one code per order). The RPC re-resolves whichever
        // is present, and weighs it against the automatic Thriftverse offer.
        p_offer_code:
          params.offer?.source === "seller" ? params.offer.code : null,
        p_admin_offer_code:
          params.offer?.source === "admin" ? params.offer.code : null,
        // Only sent when set, so the call still matches a database without 072.
        ...(params.offer?.source === "platform" ? { p_platform_offer_code: params.offer.code } : {}),
        ...(params.priceOfferId ? { p_price_offer_id: params.priceOfferId } : {}),
      },
    );

    // RETURNS TABLE(...) comes back as an array of rows.
    const order = Array.isArray(rpcRows) ? rpcRows[0] : rpcRows;

    if (rpcError || !order) {
      // Full diagnostic dump — code/details/hint reveal RLS vs column vs FK.
      console.error("🛑 createBuyerCodOrder RPC failed", {
        supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
        message: rpcError?.message,
        code: (rpcError as any)?.code,
        details: (rpcError as any)?.details,
        hint: (rpcError as any)?.hint,
        raw: JSON.stringify(rpcError),
      });
      const offerError = priceOfferOrderError(params.priceOfferId, rpcError?.message);
      if (offerError) return { success: false, ...offerError };
      return {
        success: false,
        error:
          rpcError?.message ??
          "Failed to create order (no row returned from RPC)",
      };
    }

    return { success: true, orderId: order.id, orderCode: order.order_code };
  } catch (error: any) {
    console.error("💥 Error in createBuyerCodOrder:", error);
    return { success: false, error: error?.message ?? "Unexpected error" };
  }
};

export interface CreateBuyerCoinOrderParams {
  productId: string;
  sellerId: string;
  productName: string;
  productPrice: number;
  quantity: number;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  street: string;
  city: string;
  district: string;
  shippingOption: "home" | "branch";
  shippingFee: number;
  buyerNotes?: string;
  /** Make an offer: as on CreateBuyerCodOrderParams. */
  priceOfferId?: string | null;
}

/**
 * Place an order paid entirely with ThriftCoin.
 *
 * Mirrors createBuyerCodOrder but routes through the `create_buyer_coin_order`
 * SECURITY DEFINER RPC (migration 019), which recomputes the total, deducts the
 * coin cost atomically from the authenticated buyer, and records the order as
 * coin-paid. No offer codes apply. The order looks like a normal COD order to
 * the seller. Surfaces a friendly message when the balance is short.
 */
export const createBuyerCoinOrder = async (
  params: CreateBuyerCoinOrderParams,
): Promise<{ success: boolean; orderId?: string; orderCode?: string; error?: string; errorCode?: string }> => {
  try {
    const now = new Date();
    const timestamp = Date.now();
    const year = now.getFullYear().toString().substring(2);
    const month = (now.getMonth() + 1).toString().padStart(2, "0");
    const day = now.getDate().toString().padStart(2, "0");
    const hours = now.getHours().toString().padStart(2, "0");
    const minutes = now.getMinutes().toString().padStart(2, "0");
    const seconds = now.getSeconds().toString().padStart(2, "0");
    const randomStr = Math.random().toString(36).substring(2, 9);
    const hash = Math.abs(
      `${timestamp}-${randomStr}`.split("").reduce((acc, char) => {
        return (acc << 5) - acc + char.charCodeAt(0);
      }, 0),
    );
    const code = hash.toString(36).toUpperCase().substring(0, 4).padStart(4, "0");
    const orderCode = `#TV-${year}${month}${day}-${hours}${minutes}${seconds}-${code}`;

    const { data: rpcRows, error: rpcError } = await supabase.rpc(
      "create_buyer_coin_order",
      {
        p_product_id: params.productId,
        p_seller_id: params.sellerId,
        p_quantity: params.quantity,
        p_buyer_name: params.buyerName,
        p_buyer_email: params.buyerEmail,
        p_buyer_phone: params.buyerPhone,
        p_street: params.street,
        p_city: params.city,
        p_district: params.district,
        p_shipping_option: params.shippingOption,
        p_shipping_fee: params.shippingFee,
        p_order_code: orderCode,
        p_buyer_notes: params.buyerNotes ?? null,
        ...(params.priceOfferId ? { p_price_offer_id: params.priceOfferId } : {}),
      },
    );

    const order = Array.isArray(rpcRows) ? rpcRows[0] : rpcRows;

    if (rpcError || !order) {
      const raw = rpcError?.message ?? "";
      const friendly = raw.includes("insufficient_thriftcoin")
        ? "You don't have enough ThriftCoin for this order."
        : (raw || "Failed to place order (no row returned from RPC)");
      console.error("🛑 createBuyerCoinOrder RPC failed", {
        message: rpcError?.message,
        code: (rpcError as any)?.code,
        details: (rpcError as any)?.details,
        hint: (rpcError as any)?.hint,
      });
      const offerError = priceOfferOrderError(params.priceOfferId, raw);
      if (offerError) return { success: false, ...offerError };
      return { success: false, error: friendly };
    }

    return { success: true, orderId: order.id, orderCode: order.order_code };
  } catch (error: any) {
    console.error("💥 Error in createBuyerCoinOrder:", error);
    return { success: false, error: error?.message ?? "Unexpected error" };
  }
};

/** Stable error tokens raised by the cancel_order_by_buyer RPC (migration 031). */
const CANCEL_ORDER_ERROR_MESSAGES: Record<string, string> = {
  not_authenticated: "Please sign in to cancel this order.",
  order_not_found: "We couldn't find this order.",
  not_your_order: "You can only cancel your own orders.",
  already_cancelled: "This order is already cancelled.",
  cancel_locked: "This order is already on its way and can no longer be cancelled.",
};

/**
 * Buyer-initiated order cancellation, via the `cancel_order_by_buyer`
 * SECURITY DEFINER RPC (migration 031). Only the order's buyer (JWT email
 * match) can cancel, and only while the order is pending and not yet sent to
 * NCM. The RPC restocks stock, refunds ThriftCoin for coin orders, flags
 * prepaid orders for a manual admin refund (refundDue), and notifies the
 * seller in-app — all atomically.
 */
export const cancelOrderByBuyer = async (
  orderId: string,
  reason?: string | null,
): Promise<{ success: boolean; refundDue?: boolean; error?: string }> => {
  try {
    const { data, error } = await supabase.rpc("cancel_order_by_buyer", {
      p_order_id: orderId,
      p_reason: reason?.trim() || null,
    });

    if (error || !data?.success) {
      const raw = error?.message ?? "";
      const token = Object.keys(CANCEL_ORDER_ERROR_MESSAGES).find((key) =>
        raw.includes(key),
      );
      console.error("🛑 cancelOrderByBuyer RPC failed", {
        message: raw,
        code: (error as any)?.code,
        details: (error as any)?.details,
      });
      return {
        success: false,
        error: token
          ? CANCEL_ORDER_ERROR_MESSAGES[token]
          : raw || "Failed to cancel order",
      };
    }

    return { success: true, refundDue: !!data.refund_due };
  } catch (error: any) {
    console.error("💥 Error in cancelOrderByBuyer:", error);
    return { success: false, error: error?.message ?? "Unexpected error" };
  }
};

// =====================================================
// Refund requests (see supabase/migrations/032_refund_requests.sql)
// =====================================================

/** A buyer's refund request row, as stored in `refund_requests`. */
export interface RefundRequest {
  id: string;
  order_id: string;
  buyer_email: string;
  reason: string | null;
  photos: string[];
  status: "pending" | "approved" | "rejected";
  admin_note: string | null;
  resolved_by: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
}

/** Stable error tokens raised by the request_refund_by_buyer RPC (migration 032). */
const REQUEST_REFUND_ERROR_MESSAGES: Record<string, string> = {
  not_authenticated: "Please sign in to request a refund.",
  order_not_found: "We couldn't find this order.",
  not_your_order: "You can only request a refund on your own orders.",
  not_completed: "Only delivered orders can be refunded.",
  refund_window_closed:
    "The 2-day refund window for this order has closed.",
  already_requested: "You already have a refund request on this order.",
};

/**
 * Buyer-initiated refund request on a delivered (completed) order, via the
 * `request_refund_by_buyer` SECURITY DEFINER RPC (migration 032). Only the
 * order's buyer (JWT email match) can request, only while the order is
 * completed and within 2 days of delivery, and only once per order. The RPC moves
 * the order to `refund_requested`, records the request, and notifies the seller
 * in-app — all atomically. An admin then approves/rejects it in the portal.
 */
export const requestRefundByBuyer = async (
  orderId: string,
  reason?: string | null,
  photos: string[] = [],
): Promise<{ success: boolean; requestId?: string; error?: string }> => {
  try {
    const { data, error } = await supabase.rpc("request_refund_by_buyer", {
      p_order_id: orderId,
      p_reason: reason?.trim() || null,
      p_photos: photos,
    });

    if (error || !data?.success) {
      const raw = error?.message ?? "";
      const token = Object.keys(REQUEST_REFUND_ERROR_MESSAGES).find((key) =>
        raw.includes(key),
      );
      console.error("🛑 requestRefundByBuyer RPC failed", {
        message: raw,
        code: (error as any)?.code,
        details: (error as any)?.details,
      });
      return {
        success: false,
        error: token
          ? REQUEST_REFUND_ERROR_MESSAGES[token]
          : raw || "Failed to request a refund",
      };
    }

    return { success: true, requestId: data.refund_request_id };
  } catch (error: any) {
    console.error("💥 Error in requestRefundByBuyer:", error);
    return { success: false, error: error?.message ?? "Unexpected error" };
  }
};

/**
 * Fetch the latest refund request for an order (if any). Readable by the
 * order's buyer and seller via RLS (migration 032). Used to render the refund
 * case card on both order-detail screens.
 */
export const getRefundRequestForOrder = async (
  orderId: string,
): Promise<RefundRequest | null> => {
  try {
    const { data, error } = await supabase
      .from("refund_requests")
      .select("*")
      .eq("order_id", orderId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      console.error("Error fetching refund request:", JSON.stringify(error));
      return null;
    }
    return (data as RefundRequest) || null;
  } catch (error) {
    console.error("Error in getRefundRequestForOrder:", error);
    return null;
  }
};

// =====================================================
// Product comments (see supabase/migrations/030_product_comments.sql)
// =====================================================

/**
 * Fetch top-level comments for a product with their seller replies + authors,
 * newest first. Public read (RLS allows anon), so guests see comments too.
 */
export const getProductComments = async (
  productId: string,
  limit = 20,
  offset = 0,
): Promise<{
  success: boolean;
  data: ProductCommentWithAuthor[];
  count: number;
}> => {
  try {
    const { data, error, count } = await supabase
      .from("product_comments")
      .select(
        "*, author:profiles!user_id(id, name, store_username, profile_image), replies:product_comments!parent_id(*, author:profiles!user_id(id, name, store_username, profile_image))",
        { count: "exact" },
      )
      .eq("product_id", productId)
      .is("parent_id", null)
      .order("created_at", { ascending: false })
      .order("created_at", { foreignTable: "replies", ascending: true })
      .range(offset, offset + limit - 1);

    if (error) {
      console.error("Error fetching product comments:", JSON.stringify(error));
      return { success: false, data: [], count: 0 };
    }
    return {
      success: true,
      data: (data as ProductCommentWithAuthor[]) || [],
      count: count || 0,
    };
  } catch (error) {
    console.error("Error in getProductComments:", error);
    return { success: false, data: [], count: 0 };
  }
};

/**
 * Post a comment (or a seller reply when parentId is set). The author is taken
 * from the active session — never trusted from the client. Fires a best-effort
 * in-app notification to the seller (new comment) or the original commenter
 * (seller reply); notification failures never fail the comment.
 */
export const addProductComment = async (params: {
  productId: string;
  body: string;
  parentId?: string | null;
}): Promise<{
  success: boolean;
  error?: string;
  data?: ProductCommentWithAuthor;
}> => {
  const body = params.body.trim();
  if (!body) return { success: false, error: "Comment cannot be empty" };
  if (body.length > 500)
    return { success: false, error: "Comment must be 500 characters or less" };

  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.user) {
      return { success: false, error: "You must be signed in to comment" };
    }

    const { data, error } = await supabase
      .from("product_comments")
      .insert({
        product_id: params.productId,
        user_id: session.user.id,
        parent_id: params.parentId ?? null,
        body,
      })
      .select(
        "*, author:profiles!user_id(id, name, store_username, profile_image)",
      )
      .single();

    if (error) {
      console.error("Error adding product comment:", JSON.stringify(error));
      return { success: false, error: error.message };
    }

    const comment = data as ProductCommentWithAuthor;
    // The recipient notification (seller for a comment, original commenter for a
    // seller reply) is created by the notify_product_comment DB trigger — see
    // supabase/migrations/031_product_comment_notifications.sql. It runs
    // SECURITY DEFINER so it works for any recipient, unlike a client-side
    // insert which RLS blocks when notifying a non-seller (i.e. a buyer).

    return { success: true, data: comment };
  } catch (error: any) {
    console.error("Error in addProductComment:", error);
    return {
      success: false,
      error: error?.message ?? "Failed to post comment",
    };
  }
};

/** Delete a comment. RLS restricts this to the author or the product's seller. */
export const deleteProductComment = async (
  commentId: string,
): Promise<boolean> => {
  try {
    const { error } = await supabase
      .from("product_comments")
      .delete()
      .eq("id", commentId);
    if (error) {
      console.error("Error deleting product comment:", JSON.stringify(error));
      return false;
    }
    return true;
  } catch (error) {
    console.error("Error in deleteProductComment:", error);
    return false;
  }
};


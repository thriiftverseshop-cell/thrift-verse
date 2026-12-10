/**
 * Event details ("parameters") and the rules that keep them reportable and
 * privacy-safe. Pure functions, no React and no SDKs, so they're unit-tested
 * on their own (lib/analytics/__tests__/params.test.ts).
 *
 * Limits that keep every stored event small and reportable (migration 083
 * also caps params at 4 KB):
 * - at most 25 parameters per event,
 * - parameter names up to 40 characters, values up to 100,
 * - values are strings or numbers (booleans and lists are converted).
 */

/** What the user is acting as right now. Influencers pick buyer or seller view. */
export type ActiveRole = "guest" | "buyer" | "seller";

/**
 * Every detail an event may carry. One shared list, so a typo in a key fails
 * the type check. Never put an email, phone, address, password, message text
 * or anything else private here: search terms go through normalizeSearchTerm.
 */
export type EventParams = {
  // Where and how
  screen?: string;
  previous_screen?: string;
  source?: string;
  entry_source?: string;
  method?: string;
  status?: string;
  duration_sec?: number;
  duration_ms?: number;

  // Roles
  role?: string;
  account_type?: string;
  previous_role?: string;
  new_role?: string;

  // Search
  search_term?: string;
  previous_search_term?: string;
  search_scope?: string;
  result_count?: number;
  result_position?: number;
  result_type?: string;

  // Categories, filters, sorting
  category?: string;
  sub_category?: string;
  department?: string;
  filter_name?: string;
  filter_value?: string;
  results_before?: number;
  results_after?: number;
  sort_option?: string;

  // Products, cart, orders
  item_id?: string;
  item_ids?: string;
  item_name?: string;
  brand?: string;
  brand_id?: string;
  seller_id?: string;
  seller_type?: string;
  price?: number;
  quantity?: number;
  value?: number;
  currency?: string;
  item_count?: number;
  order_id?: string;
  transaction_id?: string;
  stock_quantity?: number;
  previous_stock_quantity?: number;
  share_channel?: string;

  // Influencers and referrals
  creator_id?: string;
  campaign?: string;

  // Errors and performance
  error_code?: string;
  error_category?: string;
  endpoint?: string;
  status_code?: number;

  // Session labels Clarity also receives (see CLARITY_TAG_KEYS)
  payment_method?: "esewa" | "fonepay" | "cod" | "thriftcoin";
  ad_placement?: string;
  share_target?: "product" | "store" | "reel";
  entry_point?: string;
};

/** The params that are also Clarity session labels: fixed values, never free text. */
export const CLARITY_TAG_KEYS = ["payment_method", "ad_placement", "share_target", "entry_point"] as const;

export type ParamValue = string | number;

const MAX_PARAMS = 25;
const MAX_VALUE_LENGTH = 100;

/**
 * Drops empty values, trims and shortens strings, turns booleans into
 * "true"/"false" and lists into a comma-separated string, and keeps at most
 * 25 parameters (the ones given first win).
 */
export function cleanParams(params: Record<string, unknown> | undefined): Record<string, ParamValue> {
  const out: Record<string, ParamValue> = {};
  if (!params) return out;
  for (const [key, raw] of Object.entries(params)) {
    if (Object.keys(out).length >= MAX_PARAMS) break;
    const value = toParamValue(raw);
    if (value !== null) out[key.slice(0, 40)] = value;
  }
  return out;
}

function toParamValue(raw: unknown): ParamValue | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : null;
  if (typeof raw === "boolean") return raw ? "true" : "false";
  if (Array.isArray(raw)) {
    const joined = raw.filter((v) => v !== null && v !== undefined && v !== "").join(",");
    return joined ? joined.slice(0, MAX_VALUE_LENGTH) : null;
  }
  const text = String(raw).trim();
  return text ? text.slice(0, MAX_VALUE_LENGTH) : null;
}

/** Stands in for a search that looked like an email or phone number. */
export const REDACTED_TERM = "[redacted]";

/**
 * A search term as it goes to analytics: lower case, trimmed, single spaces,
 * at most 100 characters. Something that looks like an email address or a
 * phone number (7+ digits) is replaced by "[redacted]", so it still counts
 * as a search without storing what was typed.
 */
export function normalizeSearchTerm(raw: string | null | undefined): string | null {
  const term = (raw ?? "").toLowerCase().replace(/\s+/g, " ").trim();
  if (!term) return null;
  if (/\S+@\S+\.\S+/.test(term)) return REDACTED_TERM;
  if ((term.match(/\d/g) ?? []).length >= 7) return REDACTED_TERM;
  return term.slice(0, MAX_VALUE_LENGTH);
}

/** The listing fields the tracking doc asks for, from any product-shaped row. */
export function productParams(
  product:
    | {
        id: string;
        category?: string | null;
        subcategory_name?: string | null;
        brand_name?: string | null;
        brand_id?: string | null;
        store_id?: string | null;
        price?: number | null;
        title?: string | null;
      }
    | null
    | undefined,
): EventParams {
  if (!product) return {};
  return {
    item_id: product.id,
    item_name: product.title ?? undefined,
    category: product.category ?? undefined,
    sub_category: product.subcategory_name ?? undefined,
    brand: product.brand_name ?? undefined,
    brand_id: product.brand_id ?? undefined,
    seller_id: product.store_id ?? undefined,
    price: product.price ?? undefined,
  };
}

/** Whole seconds since `startedAt` (ms), or undefined when it's unknown. */
export function secondsSince(startedAt: number | null | undefined, now = Date.now()): number | undefined {
  if (startedAt === null || startedAt === undefined || !Number.isFinite(startedAt) || startedAt > now) return undefined;
  return Math.round((now - startedAt) / 1000);
}

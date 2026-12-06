import type { StatusTone } from "@/components/_atomic/atoms";
import type { Page } from "@/lib/explore-search";
import { getProductImageUrl } from "@/lib/storage-helpers";
import { supabase } from "@/lib/supabase";

/**
 * Buyer requests, seller side (migration 068): shoppers who couldn't find an
 * item leave a request, and sellers answer with their own listings. Every
 * response is checked by an admin before the buyer hears anything, and sellers
 * never see a buyer's name, number or email — the database functions below
 * return public columns only. No React here.
 */

export type BuyerRequestUrgency = "asap" | "week" | "two_weeks" | "month" | "browsing";

export type ResponseStatus =
  | "pending"
  | "approved"
  | "sent_to_buyer"
  | "buyer_clicked"
  | "buyer_declined"
  | "rejected"
  | "withdrawn"
  | "fulfilled";

export interface BuyerRequest {
  id: string;
  public_code: string;
  title: string;
  description: string;
  category: string;
  attributes: { size?: string; brand?: string; colour?: string; condition?: string } | null;
  image_urls: string[];
  budget_min: number | null;
  budget_max: number | null;
  open_to_offers: boolean;
  urgency: BuyerRequestUrgency;
  expires_at: string;
  created_at: string;
  city: string | null;
  my_response_id: string | null;
  my_response_status: ResponseStatus | null;
}

export interface BuyerRequestDetail extends BuyerRequest {
  /** False once the request has ended — a seller who already answered can still open it. */
  is_live: boolean;
}

export interface ResponseProduct {
  id: string;
  title: string;
  cover_image: string | null;
  price: number;
}

export interface MyResponse {
  id: string;
  request_id: string;
  request_title: string;
  request_category: string;
  request_is_live: boolean;
  status: ResponseStatus;
  rejected_reason: string | null;
  message: string | null;
  offered_price: number | null;
  products: ResponseProduct[];
  created_at: string;
}

export const URGENCY_LABEL: Record<BuyerRequestUrgency, string> = {
  asap: "Needed ASAP",
  week: "Within a week",
  two_weeks: "Within 2 weeks",
  month: "Within a month",
  browsing: "No rush",
};

/** How a response reads to the seller — and the badge colour that goes with it. */
export const RESPONSE_STATUS: Record<ResponseStatus, { label: string; tone: StatusTone; note: string }> = {
  pending: { label: "In review", tone: "warning", note: "We're checking it before it goes to the buyer." },
  approved: { label: "Approved", tone: "info", note: "Approved. We'll pass it to the buyer next." },
  sent_to_buyer: { label: "Sent to buyer", tone: "info", note: "The buyer has your listing." },
  buyer_clicked: { label: "Buyer looked", tone: "success", note: "The buyer opened your listing." },
  buyer_declined: { label: "Not this one", tone: "neutral", note: "The buyer passed on this one." },
  rejected: { label: "Not a fit", tone: "error", note: "This one wasn't sent to the buyer." },
  withdrawn: { label: "Withdrawn", tone: "neutral", note: "You took this response back." },
  fulfilled: { label: "Sold", tone: "success", note: "The buyer ordered it." },
};

/** A response the seller can still take back — before the buyer has been told. */
export function canWithdraw(status: ResponseStatus): boolean {
  return status === "pending" || status === "approved";
}

const npr = (amount: number) => `Rs ${amount.toLocaleString("en-IN")}`;

export function budgetLabel(request: Pick<BuyerRequest, "budget_min" | "budget_max" | "open_to_offers">): string {
  const { budget_min: min, budget_max: max, open_to_offers: open } = request;
  if (!max) return open ? "Open to offers" : "Budget not set";
  const range = min ? `${npr(min)} – ${npr(max)}` : `Up to ${npr(max)}`;
  return open ? `${range} · open to offers` : range;
}

const DAY = 24 * 60 * 60 * 1000;

/** "Ends today", "1 day left", "5 days left" — or null once it has ended. */
export function timeLeftLabel(expiresAt: string, now: number = Date.now()): string | null {
  const ms = new Date(expiresAt).getTime() - now;
  if (Number.isNaN(ms) || ms <= 0) return null;
  const days = Math.ceil(ms / DAY);
  if (days <= 1) return "Ends today";
  return `${days} days left`;
}

/** Size, brand, colour and condition the buyer gave, as short chips. */
export function attributeChips(attributes: BuyerRequest["attributes"]): string[] {
  if (!attributes) return [];
  const chips: string[] = [];
  if (attributes.size) chips.push(`Size ${attributes.size}`);
  if (attributes.brand) chips.push(attributes.brand);
  if (attributes.colour) chips.push(attributes.colour);
  if (attributes.condition) chips.push(attributes.condition);
  return chips;
}

type BoardRow = BuyerRequest & { total_count: number };

/** One page of live requests an admin has approved for the board, most urgent first. null on failure. */
export async function fetchBoard(
  category: string | null,
  offset: number,
  limit: number,
): Promise<Page<BuyerRequest> | null> {
  const { data, error } = await supabase.rpc("list_buyer_requests_for_sellers", {
    p_category: category,
    p_limit: limit,
    p_offset: offset,
  });
  if (error) {
    console.error("Buyer requests load failed:", error);
    return null;
  }
  const rows = (data ?? []) as BoardRow[];
  return { data: rows.map(({ total_count: _count, ...request }) => request), count: rows[0]?.total_count ?? 0 };
}

/** One request, or null when it's gone or the caller can't see it. */
export async function fetchRequest(id: string): Promise<BuyerRequestDetail | null> {
  const { data, error } = await supabase.rpc("get_buyer_request_for_seller", { p_id: id });
  if (error) {
    console.error("Buyer request load failed:", error);
    return null;
  }
  return ((data ?? [])[0] as BuyerRequestDetail | undefined) ?? null;
}

/** The seller's own responses, newest first. null on failure. */
export async function fetchMyResponses(): Promise<MyResponse[] | null> {
  const { data, error } = await supabase.rpc("list_my_buyer_request_responses");
  if (error) {
    console.error("My responses load failed:", error);
    return null;
  }
  return ((data ?? []) as MyResponse[]).map((response) => ({
    ...response,
    products: (response.products ?? []).map((product) => ({
      ...product,
      cover_image: product.cover_image ? getProductImageUrl(product.cover_image) : null,
    })),
  }));
}

/**
 * Can this listing go in an offer? respond_to_buyer_request's own rule (068):
 * switched on, for sale, at least one in stock, and not waiting for or failing
 * verification. Checked here too so the picker greys out what the database
 * would refuse — e.g. a listing that sold out but still says "available".
 */
export function isOfferableListing(product: {
  is_active?: boolean | null;
  status?: string | null;
  availability_count?: number | null;
  verification_status?: string | null;
}): boolean {
  return (
    product.is_active === true &&
    product.status === "available" &&
    (product.availability_count ?? 0) > 0 &&
    product.verification_status !== "pending" &&
    product.verification_status !== "rejected"
  );
}

/** Friendly copy for the fixed error messages respond_to_buyer_request raises. */
const RESPOND_ERRORS: Record<string, string> = {
  not_a_seller: "Your store needs to be visible to buyers before you can respond.",
  request_closed: "This request has ended.",
  own_request: "You can't respond to your own request.",
  pick_one_to_three: "Pick one to three of your listings.",
  products_unavailable: "One of those listings isn't available any more. Pick again.",
  daily_limit: "You've reached today's limit of responses. Try again tomorrow.",
  already_responded: "You've already responded to this request.",
};

export interface RespondInput {
  requestId: string;
  productIds: string[];
  message: string;
  /** Whole rupees, or null to offer at the listing price. */
  offeredPrice: number | null;
}

export async function respondToRequest(input: RespondInput): Promise<{ ok: true } | { ok: false; error: string }> {
  const { error } = await supabase.rpc("respond_to_buyer_request", {
    p_request_id: input.requestId,
    p_product_ids: input.productIds,
    p_message: input.message.trim() || null,
    p_offered_price: input.offeredPrice,
  });
  if (!error) return { ok: true };
  const known = Object.keys(RESPOND_ERRORS).find((key) => error.message.includes(key));
  // A rule the database checks (sold out, daily limit…) is told to the seller, not an app error.
  if (!known) console.error("Respond to buyer request failed:", error);
  return { ok: false, error: known ? RESPOND_ERRORS[known] : "Couldn't send your response. Please try again." };
}

/** Takes a response back before the buyer has been told. */
export async function withdrawResponse(id: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("withdraw_buyer_request_response", { p_id: id });
  if (error) {
    console.error("Withdraw response failed:", error);
    return false;
  }
  return data === true;
}

/** Parses the price field: digits only, whole rupees, empty means "listing price". */
export function parseOfferedPrice(text: string): number | null | "invalid" {
  const digits = text.replace(/\D/g, "");
  if (!digits) return null;
  const value = Number(digits);
  return value > 0 && value <= 10_000_000 ? value : "invalid";
}

// ─────────────────────────────────────────────
// Buyer side: post a request from the app (migration 077)
// ─────────────────────────────────────────────
//
// The rules and copy below are the website's, copied on purpose so a buyer
// gets the same answer in both places. Keep them in step with
// web/src/lib/buyer-requests.ts (URGENCIES, BUDGET_PRESETS, MAX_* and
// normalizeNepaliPhone) and web/src/actions/buyer-requests.ts
// (submitBuyerRequest). The database function create_buyer_request checks all
// of it again; these only let a mistake show before anything is sent.

export const REQUEST_URGENCIES: readonly { value: BuyerRequestUrgency; label: string; hint: string }[] = [
  { value: "asap", label: "ASAP", hint: "Within 3 days" },
  { value: "week", label: "This week", hint: "Within 1 week" },
  { value: "two_weeks", label: "In 2 weeks", hint: "Within 2 weeks" },
  { value: "month", label: "This month", hint: "Within a month" },
  { value: "browsing", label: "No rush", hint: "Just browsing" },
];

export const REQUEST_BUDGET_PRESETS: readonly { label: string; min: number; max: number }[] = [
  { label: "Under 1,000", min: 0, max: 1000 },
  { label: "1,000 – 3,000", min: 1000, max: 3000 },
  { label: "3,000 – 7,000", min: 3000, max: 7000 },
  { label: "7,000+", min: 7000, max: 20000 },
];

/** Highest budget accepted — a typo guard, not a real ceiling. */
export const MAX_REQUEST_BUDGET = 10_000_000;
export const MAX_REQUEST_PHOTOS = 3;
export const REQUEST_PHOTO_BUCKET = "request-photos";
export const REQUEST_TITLE_MAX = 120;
export const REQUEST_DESCRIPTION_MAX = 500;

/** Where a request was started from — stored as buyer_requests.source. */
export type RequestSource =
  | "app_explore_empty"
  | "app_explore"
  | "app_home"
  | "app_looking_for"
  | "app_looking_for_empty";

const REQUEST_SOURCES: readonly RequestSource[] = [
  "app_explore_empty",
  "app_explore",
  "app_home",
  "app_looking_for",
  "app_looking_for_empty",
];

/** A route param as a source; anything else is just "app". */
export function asRequestSource(value?: string): RequestSource | null {
  return (REQUEST_SOURCES as readonly string[]).includes(value ?? "") ? (value as RequestSource) : null;
}

/**
 * Collapses every accepted spelling of a Nepali mobile to E.164, so
 * `9812345678` and `+977 98-1234-5678` are the same buyer. Same as the website.
 */
export function normalizeNepaliPhone(raw: string): string | null {
  let local = raw.replace(/\D/g, "");
  if (local.startsWith("977")) local = local.slice(3);
  if (local.startsWith("0")) local = local.slice(1);
  if (!/^9[678]\d{8}$/.test(local)) return null;
  return `+977${local}`;
}

export const REQUEST_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** The website's clean(): control characters out, spaces collapsed, trimmed, cut to `max`. */
export function cleanRequestText(value: string, max: number): string {
  return value.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

/** What the form holds. Budgets are the digits typed, "" when empty. */
export interface RequestFormValues {
  title: string;
  description: string;
  category: string;
  urgency: BuyerRequestUrgency | "";
  budgetMin: string;
  budgetMax: string;
  openToOffers: boolean;
  name: string;
  phone: string;
  email: string;
  city: string;
  consent: boolean;
}

export type RequestField = "title" | "description" | "category" | "urgency" | "budget" | "name" | "phone" | "email" | "consent";

/** The order the fields appear on screen — the first error is the one scrolled to. */
export const REQUEST_FIELD_ORDER: readonly RequestField[] = [
  "title",
  "category",
  "description",
  "budget",
  "urgency",
  "name",
  "phone",
  "email",
  "consent",
];

export type RequestFormErrors = Partial<Record<RequestField, string>>;

/**
 * Every problem with the form, one message per field, in the website's words
 * (its RequestModal checks, plus the server's budget ceiling). Empty when the
 * form can be sent.
 */
export function validateRequestForm(values: RequestFormValues): RequestFormErrors {
  const errors: RequestFormErrors = {};

  if (cleanRequestText(values.title, REQUEST_TITLE_MAX).length < 3) errors.title = "Tell us what you are looking for.";
  if (!values.category.trim()) errors.category = "Choose a category.";
  if (cleanRequestText(values.description, REQUEST_DESCRIPTION_MAX).length < 10) {
    errors.description = "Add a little detail so sellers know what to look for (at least 10 characters).";
  }

  const wholeNumber = (text: string) => !text || /^\d+$/.test(text);
  if (!values.openToOffers && (!wholeNumber(values.budgetMin) || !wholeNumber(values.budgetMax))) {
    // create_buyer_request takes whole rupees only.
    errors.budget = "Enter your budget as a number.";
  } else if (!values.openToOffers) {
    const max = Number(values.budgetMax);
    const min = values.budgetMin ? Number(values.budgetMin) : null;
    // Both boxes start empty and both are required (unless open to offers).
    if (!values.budgetMin && !values.budgetMax) {
      errors.budget = 'Enter your lowest and highest budget, or tick "open to offers".';
    } else if (!values.budgetMin) {
      errors.budget = "Enter your lowest budget (Min Rs).";
    } else if (!values.budgetMax || !Number.isFinite(max) || max <= 0) {
      errors.budget = 'Tell us your highest budget, or tick "open to offers".';
    } else if (max > MAX_REQUEST_BUDGET || (min !== null && (!Number.isFinite(min) || min < 0 || min > MAX_REQUEST_BUDGET))) {
      errors.budget = "That budget does not look right. Please check it.";
    } else if (min !== null && min > max) {
      errors.budget = "Your highest budget must be at least your lowest.";
    }
  }

  if (!values.urgency) errors.urgency = "Tell us how soon you need it.";
  if (cleanRequestText(values.name, 100).length < 2) errors.name = "Enter your name.";
  if (!normalizeNepaliPhone(values.phone)) errors.phone = "Enter a valid Nepali WhatsApp number (e.g. 98XXXXXXXX).";
  const email = values.email.trim();
  if (email && !REQUEST_EMAIL_PATTERN.test(email)) errors.email = "That email address does not look right.";
  if (!values.consent) errors.consent = "Please accept the terms and conditions to continue.";

  return errors;
}

/** The first field with a problem, in screen order. */
export function firstRequestError(errors: RequestFormErrors): RequestField | null {
  return REQUEST_FIELD_ORDER.find((field) => errors[field]) ?? null;
}

export interface CreateRequestInput {
  values: RequestFormValues;
  /** Public URLs of photos already uploaded to REQUEST_PHOTO_BUCKET. */
  imageUrls: string[];
  /** What they had searched for, when they came from a search. */
  searchQuery?: string | null;
  source?: RequestSource | null;
}

export interface PostedRequest {
  id: string;
  publicCode: string;
  expiresAt: string;
  onBoard: boolean;
  /** The secret for the website's manage page; null if the database is older than 077's manage_token. */
  manageToken: string | null;
}

const WEB_URL = process.env.EXPO_PUBLIC_WEB_URL ?? "https://thriftverse.shop";

/** The website page where a buyer extends or closes their request — the same link the website's thank-you gives. */
export function requestManageUrl(token: string): string {
  return `${WEB_URL}/request/manage/${token}`;
}

export type CreateRequestResult = { ok: true; request: PostedRequest } | { ok: false; error: string };

/** The arguments create_buyer_request takes, built from the form. Budgets are dropped when open to offers. */
export function toCreateRequestArgs({ values, imageUrls, searchQuery, source }: CreateRequestInput) {
  const amount = (digits: string) => (values.openToOffers || !digits ? null : Number(digits));
  return {
    p_title: values.title,
    p_description: values.description,
    p_category: values.category,
    p_urgency: values.urgency,
    p_budget_min: amount(values.budgetMin),
    p_budget_max: amount(values.budgetMax),
    p_open_to_offers: values.openToOffers,
    p_buyer_name: values.name,
    p_whatsapp_phone: values.phone,
    p_consent: values.consent,
    p_email: values.email.trim() || null,
    p_city: values.city.trim() || null,
    p_image_urls: imageUrls.slice(0, MAX_REQUEST_PHOTOS),
    p_search_query: searchQuery?.trim() || null,
    p_source: source ?? "app",
  };
}

const NOT_READY = "Posting a request from the app isn't switched on yet. Please try again later.";
const GENERIC = "Failed to save your request. Please try again.";

/**
 * What the buyer reads when create_buyer_request says no. Its own messages
 * (RAISE EXCEPTION, SQLSTATE P0001) are written for buyers and shown as they
 * are; anything else gets a plain retry line.
 */
export function requestErrorMessage(error: { code?: string; message?: string } | null | undefined): string {
  if (!error) return GENERIC;
  if (error.code === "PGRST202") return NOT_READY;
  if (error.code === "P0001" && error.message) return error.message;
  if (error.code === "42501") return "Please sign in to post a request.";
  if (error.code === "23514") return "Some of your details did not pass validation. Please review the form.";
  if (/network request failed|failed to fetch/i.test(error.message ?? "")) {
    return "Couldn't reach Thriftverse. Check your connection and try again.";
  }
  return GENERIC;
}

type CreatedRow = { id: string; public_code: string; expires_at: string; on_board: boolean; manage_token?: string | null };

/** Posts the request as the signed-in buyer. */
export async function createBuyerRequest(input: CreateRequestInput): Promise<CreateRequestResult> {
  const { data, error } = await supabase.rpc("create_buyer_request", toCreateRequestArgs(input));
  if (error) {
    // P0001 = a message written for the buyer; PGRST202 = migration 077 not applied yet.
    if (error.code === "PGRST202") console.warn("create_buyer_request is missing — apply migration 077.");
    else if (error.code !== "P0001") console.error("Create buyer request failed:", error);
    return { ok: false, error: requestErrorMessage(error) };
  }
  const row = (Array.isArray(data) ? data[0] : data) as CreatedRow | null | undefined;
  if (!row?.public_code) return { ok: false, error: GENERIC };
  return {
    ok: true,
    request: {
      id: row.id,
      publicCode: row.public_code,
      expiresAt: row.expires_at,
      onBoard: row.on_board === true,
      manageToken: row.manage_token || null,
    },
  };
}

/**
 * How many requests the signed-in buyer has ever posted. null when it can't be
 * told — the function isn't deployed yet (PGRST202) or the call failed — which
 * the app treats as "not their first".
 */
export async function getMyRequestCount(): Promise<number | null> {
  const { data, error } = await supabase.rpc("my_buyer_request_count");
  if (error) {
    if (error.code !== "PGRST202") console.error("My request count failed:", error);
    return null;
  }
  return typeof data === "number" ? data : null;
}

/** The website's photo name: a random id plus the file's own extension. */
export function requestPhotoPath(fileName: string | null | undefined, id: string): string {
  const ext = fileName?.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  return `${id}.${ext}`;
}

/** Format a date the way the website's thank-you does: "6 Dec 2026". */
export function requestDateLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

/** The request form's route, with what to fill in. Empty values are left off. */
export function requestFormHref(params: { source: RequestSource; query?: string | null; category?: string | null }): string {
  const parts = [`source=${encodeURIComponent(params.source)}`];
  const query = params.query?.trim();
  if (query) parts.push(`q=${encodeURIComponent(query.slice(0, REQUEST_TITLE_MAX))}`);
  if (params.category) parts.push(`category=${encodeURIComponent(params.category)}`);
  return `/buyer-requests/new?${parts.join("&")}`;
}

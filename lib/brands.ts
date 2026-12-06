import type { Authenticity, Brand, Category, Product } from "@/lib/types/database";

/**
 * Brand rules (migration 075), shared by the listing forms, product page,
 * cards and Explore. Pure data, no React or Supabase.
 *
 * Before 075 is applied nothing here asks for or sends a brand: a category
 * row only carries `brand_required` once 075 has added the column, so its
 * presence is the switch.
 *
 * Copies of branded items aren't allowed on Thriftverse, so there are only
 * three answers: original, unbranded, not sure.
 */

/** What the seller picked in the Brand field. null = nothing yet. */
export type BrandChoice =
  | { kind: "brand"; id: string; name: string; pending?: boolean }
  | { kind: "unbranded" }
  | null;

/** The answer under "Is it original?" — only asked when a real brand is picked. */
export type OriginalAnswer = Extract<Authenticity, "original" | "not_sure">;

export const UNBRANDED_LABEL = "Unbranded / Local";
export const COPIES_NOT_ALLOWED = "Copies of branded items aren't allowed on Thriftverse.";

/** How a listing's answer reads to a buyer. */
export const AUTHENTICITY_LABEL: Record<Authenticity, string> = {
  original: "Original",
  unbranded: UNBRANDED_LABEL,
  not_sure: "Seller isn't sure it's original",
};

/** The two chips under "Is it original?", in order. */
export const ORIGINAL_OPTIONS: { value: OriginalAnswer; label: string }[] = [
  { value: "original", label: "Original" },
  { value: "not_sure", label: "Not sure" },
];

type WithBrandFlag = Pick<Category, "brand_required"> | null | undefined;

/** Whether 075 is applied — the category row has its brand_required column. */
export function brandsReady(category: WithBrandFlag): boolean {
  return typeof category?.brand_required === "boolean";
}

/**
 * Whether the listing must name a brand (or say it's unbranded): only a NEW
 * listing, and only in a category the admin marked. Old listings may stay blank.
 */
export function brandRequired(category: WithBrandFlag, isNewListing: boolean): boolean {
  return isNewListing && brandsReady(category) && category?.brand_required === true;
}

/** The error to show under the Brand field, or undefined when it's fine. */
export function brandProblem(category: WithBrandFlag, choice: BrandChoice, isNewListing: boolean): string | undefined {
  if (!brandRequired(category, isNewListing) || choice) return undefined;
  return `Pick a brand, or ${UNBRANDED_LABEL}`;
}

/** The error to show under "Is it original?", or undefined when it's fine. */
export function authenticityProblem(
  category: WithBrandFlag,
  choice: BrandChoice,
  answer: OriginalAnswer | null | undefined,
): string | undefined {
  if (!brandsReady(category) || choice?.kind !== "brand" || answer) return undefined;
  return "Say if it's original";
}

/**
 * The 075 columns to save with a listing. Nothing before 075 is applied —
 * PostgREST rejects unknown columns. brand_name is never sent: a trigger
 * copies it from the brand.
 */
export function brandColumns(
  category: WithBrandFlag,
  choice: BrandChoice,
  answer: OriginalAnswer | null | undefined,
): { brand_id?: string | null; authenticity?: Authenticity | null } {
  if (!brandsReady(category)) return {};
  if (choice?.kind === "brand") return { brand_id: choice.id, authenticity: answer ?? "not_sure" };
  if (choice?.kind === "unbranded") return { brand_id: null, authenticity: "unbranded" };
  return { brand_id: null, authenticity: null };
}

type BrandFields = Pick<Product, "brand_id" | "brand_name" | "authenticity" | "details">;

/** The Brand field's starting value when editing a listing. */
export function brandChoiceOf(product: Partial<BrandFields> | null | undefined): BrandChoice {
  if (product?.brand_id) return { kind: "brand", id: product.brand_id, name: product.brand_name?.trim() ?? "" };
  if (product?.authenticity === "unbranded") return { kind: "unbranded" };
  return null;
}

/** The "Is it original?" starting value when editing a listing. */
export function originalAnswerOf(product: Partial<BrandFields> | null | undefined): OriginalAnswer | null {
  const value = product?.authenticity;
  return value === "original" || value === "not_sure" ? value : null;
}

/**
 * Where brands used to live before 075: free-text answers in `details`. The
 * first ones were the brand alone, the rest brand plus model or name.
 */
export const LEGACY_BRAND_KEYS = ["brand", "brand_model", "toy_name_brand", "product_name_brand", "brand_type"] as const;

const text = (value: unknown): string | null => {
  if (value == null) return null;
  const trimmed = String(value).trim();
  return trimmed || null;
};

/**
 * The brand to show on the product page: the brand's name, else what the
 * seller typed in an old brand question. `fromKey` names that details key so
 * the page doesn't list it twice. null when there's nothing to show.
 */
export function brandDisplay(
  product: Partial<BrandFields> | null | undefined,
): { name: string; fromKey: string | null } | null {
  const name = text(product?.brand_name);
  if (name) return { name, fromKey: null };
  if (product?.authenticity === "unbranded") return { name: UNBRANDED_LABEL, fromKey: null };
  for (const key of LEGACY_BRAND_KEYS) {
    const legacy = text(product?.details?.[key]);
    if (legacy) return { name: legacy, fromKey: key };
  }
  return null;
}

/** The brand name alone, for places with one line (a card): never a model name. */
export function cardBrandName(product: Partial<BrandFields> | null | undefined): string | null {
  return text(product?.brand_name) ?? text(product?.details?.brand);
}

/** The line under the brand on the product page, or null (unbranded or unknown). */
export function authenticityLine(product: Partial<BrandFields> | null | undefined): string | null {
  const value = product?.authenticity;
  return value === "original" || value === "not_sure" ? AUTHENTICITY_LABEL[value] : null;
}

/** "  nike   air " → "nike air": what a suggestion is saved as. */
export function cleanName(name: string): string {
  return name.replace(/\s+/g, " ").trim();
}

const NAME_CHARS = /^[\p{L}\p{N} &'.\-+]+$/u;

/**
 * Checks a typed brand or sub-category name before it's sent, with the same
 * limits the database uses. undefined when it's fine.
 */
export function suggestionProblem(name: string, kind: "brand" | "subcategory"): string | undefined {
  const clean = cleanName(name);
  const max = kind === "brand" ? 40 : 30;
  const what = kind === "brand" ? "brand" : "sub-category";
  if (clean.length < 2) return `Type the ${what} name`;
  if (clean.length > max) return `Keep it under ${max} letters`;
  if (!NAME_CHARS.test(clean)) return "Use letters, numbers, spaces and & ' . - + only";
  return undefined;
}

/**
 * The brand list to show while the seller types: the sub-category's own
 * brands that match first, then matches from all brands, no repeats.
 */
export function mergeBrandResults(own: Brand[], query: string, everywhere: Brand[]): Brand[] {
  const q = cleanName(query).toLowerCase();
  if (!q) return own;
  const mine = own.filter((brand) => brand.name.toLowerCase().includes(q));
  const seen = new Set(mine.map((brand) => brand.id));
  return [...mine, ...everywhere.filter((brand) => !seen.has(brand.id))];
}

/** A brand with how many live listings carry it, for the Explore filter. */
export interface BrandCount extends Brand {
  count: number;
}

/** How many brand chips Explore shows before "More brands". */
export const TOP_BRANDS = 12;

/**
 * The brand chips: the top ones, plus the picked brand if it's further down
 * the list, so the picked chip never disappears.
 */
export function brandChips(counts: BrandCount[], selectedId: string | null): BrandCount[] {
  const top = counts.slice(0, TOP_BRANDS);
  if (!selectedId || top.some((brand) => brand.id === selectedId)) return top;
  const picked = counts.find((brand) => brand.id === selectedId);
  return picked ? [picked, ...top] : top;
}

/**
 * Short uppercase label for a product's condition chip ("EXCELLENT", "NEW").
 *
 * `products.condition` is free text: current listings store the form's label
 * ("Excellent Condition", "Brand New", …), older rows can hold the retired enum
 * values ("brand_new", "like_new", …) or null. Unknown values fall back to the
 * text itself, uppercased, with filler words dropped.
 */
const CONDITION_CHIP_LABELS: Record<string, string> = {
  "excellent condition": "EXCELLENT",
  "lightly used": "LIGHTLY USED",
  "brand new": "NEW",
  "vintage item": "VINTAGE",
  brand_new: "NEW",
  like_new: "LIKE NEW",
  gently_used: "GENTLY USED",
  thrifted_chic: "THRIFTED",
};

export function conditionChipLabel(condition?: string | null): string | null {
  const key = condition?.trim().toLowerCase();
  if (!key) return null;

  const known = CONDITION_CHIP_LABELS[key];
  if (known) return known;

  const fallback = key
    .replace(/_/g, " ")
    .replace(/\b(condition|item)\b/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
  return fallback || null;
}

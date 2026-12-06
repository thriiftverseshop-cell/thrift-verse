import { Card } from "@/components/ui/Card";
import { Typography } from "@/components/ui/Typography";
import { authenticityLine, brandDisplay } from "@/lib/brands";
import { Category, Product } from "@/lib/types/database";
import React from "react";
import { View } from "react-native";

interface Props {
  condition: string | null;
  details: Record<string, string | number | null> | null | undefined;
  // The product's category (if still defined) — used to label/order fields.
  category?: Category;
  // The listing's brand (075): its name, what the seller said about it, and
  // the old typed answers in `details` for listings from before 075.
  brand?: Pick<Product, "brand_name" | "authenticity" | "details"> | null;
}

function prettify(key: string) {
  return key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Buyer-facing listing details: the chosen condition tier, the brand and
 * whether it's original (075), plus the structured fields the seller filled
 * in. Field order/labels follow the current category definition when
 * available, otherwise the stored keys are prettified. Renders nothing for
 * legacy products with no condition or details.
 */
export function ProductDetails({ condition, details, category, brand }: Props) {
  // Every field renders the same way — a small muted label on top, value below
  // it, left-aligned — so short and long values share one consistent layout.
  const entries: { label: string; value: string }[] = [];

  // Condition is just the first entry, so it follows the same layout as the rest.
  if (condition) entries.push({ label: "Condition", value: condition });

  const detailMap = details || {};
  const usedKeys = new Set<string>();

  // The brand once, near the top. An old typed brand answer it came from
  // isn't repeated below, and neither is a plain "brand" answer.
  const shownBrand = brandDisplay(brand ? { ...brand, details: detailMap } : { details: detailMap });
  if (shownBrand) {
    entries.push({ label: "Brand", value: shownBrand.name });
    if (shownBrand.fromKey) usedKeys.add(shownBrand.fromKey);
    usedKeys.add("brand");
  }
  const original = authenticityLine(brand);
  if (original) entries.push({ label: "Original?", value: original });

  if (category) {
    for (const f of category.fields) {
      if (usedKeys.has(f.key)) continue;
      const v = detailMap[f.key];
      if (v != null && String(v).trim()) {
        entries.push({ label: f.label, value: String(v) });
        usedKeys.add(f.key);
      }
    }
  }
  // Any stored keys not covered by the current category (legacy/renamed).
  for (const [k, v] of Object.entries(detailMap)) {
    if (usedKeys.has(k)) continue;
    if (v != null && String(v).trim()) {
      entries.push({ label: prettify(k), value: String(v) });
    }
  }

  if (entries.length === 0) return null;

  return (
    <Card variant="outlined">
      <Typography variation="h5" className="text-brand-espresso mb-3">
        Product details
      </Typography>
      <View style={{ gap: 14 }}>
        {entries.map((e) => (
          <View key={e.label} style={{ gap: 3 }}>
            <Typography
              variation="caption"
              className="text-ui-secondary"
              style={{ textTransform: "uppercase", letterSpacing: 0.5 }}
            >
              {e.label}
            </Typography>
            <Typography variation="body-sm" className="text-brand-espresso">
              {e.value}
            </Typography>
          </View>
        ))}
      </View>
    </Card>
  );
}

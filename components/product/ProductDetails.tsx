import { Card } from "@/components/ui/Card";
import { Typography } from "@/components/ui/Typography";
import { Category } from "@/lib/types/database";
import React from "react";
import { View } from "react-native";

interface Props {
  condition: string | null;
  details: Record<string, string | number | null> | null | undefined;
  // The product's category (if still defined) — used to label/order fields.
  category?: Category;
}

function prettify(key: string) {
  return key
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Buyer-facing listing details: the chosen condition tier plus the structured
 * fields the seller filled in. Field order/labels follow the current category
 * definition when available, otherwise the stored keys are prettified. Renders
 * nothing for legacy products with no condition or details.
 */
export function ProductDetails({ condition, details, category }: Props) {
  const entries: { label: string; value: string }[] = []

  const detailMap = details || {}
  const usedKeys = new Set<string>()

  if (category) {
    for (const f of category.fields) {
      const v = detailMap[f.key]
      if (v != null && String(v).trim()) {
        entries.push({ label: f.label, value: String(v) })
        usedKeys.add(f.key)
      }
    }
  }
  // Any stored keys not covered by the current category (legacy/renamed).
  for (const [k, v] of Object.entries(detailMap)) {
    if (usedKeys.has(k)) continue
    if (v != null && String(v).trim()) {
      entries.push({ label: prettify(k), value: String(v) })
    }
  }

  if (!condition && entries.length === 0) return null

  return (
    <Card variant="outlined">
      <Typography variation="h5" className="text-brand-espresso mb-2">
        Product details
      </Typography>
      <View style={{ gap: 10 }}>
        {condition ? (
          <View
            style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}
          >
            <Typography variation="body-sm" className="text-ui-secondary">
              Condition
            </Typography>
            <Typography
              variation="body-sm"
              className="flex-1 text-right text-brand-espresso"
              style={{ fontWeight: "600" }}
            >
              {condition}
            </Typography>
          </View>
        ) : null}
        {entries.map((e) => (
          <View
            key={e.label}
            style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}
          >
            <Typography variation="body-sm" className="text-ui-secondary">
              {e.label}
            </Typography>
            <Typography
              variation="body-sm"
              className="flex-1 text-right text-brand-espresso"
            >
              {e.value}
            </Typography>
          </View>
        ))}
      </View>
    </Card>
  );
}

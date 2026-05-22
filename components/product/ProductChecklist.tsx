import { Card } from "@/components/ui/Card";
import { Typography } from "@/components/ui/Typography";
import { ChecklistConfirmation } from "@/lib/types/database";
import React from "react";
import { View } from "react-native";

interface Props {
  confirmations: ChecklistConfirmation[];
}

/**
 * Shows the category quality checklist the seller was asked to confirm, with
 * a clear ✓ (confirmed) / ✗ (not confirmed) per statement so buyers know
 * exactly what they're getting. Renders nothing for legacy products that
 * have no snapshot.
 */
export function ProductChecklist({ confirmations }: Props) {
  if (!confirmations || confirmations.length === 0) return null;

  return (
    <Card variant="outlined">
      <Typography variation="h5" className="text-brand-espresso mb-2">
        Seller&apos;s quality checklist
      </Typography>
      <View style={{ gap: 10 }}>
        {confirmations.map((c, index) => (
          <View
            key={`${index}-${c.label}`}
            style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}
          >
            <Typography
              variation="body-sm"
              style={{
                color: c.checked ? "#16a34a" : "#9ca3af",
                fontWeight: "700",
              }}
            >
              {c.checked ? "✓" : "✗"}
            </Typography>
            <Typography
              variation="body-sm"
              className="flex-1"
              style={{ color: c.checked ? "#1f2937" : "#9ca3af" }}
            >
              {c.label}
            </Typography>
          </View>
        ))}
      </View>
    </Card>
  );
}

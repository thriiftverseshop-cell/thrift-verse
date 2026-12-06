import BagIcon from "@/components/icons/BagIcon";
import { Typography } from "@/components/ui/Typography";
import { Events, track } from "@/lib/analytics/events";

import React, { useEffect } from "react";
import { View } from "react-native";
import { alpha, colors } from "@/constants/tokens";

interface OrderEmptyStateProps {
  /** Pass the active filter label to show a contextual message */
  filterLabel?: string;
}

export function OrderEmptyState({ filterLabel }: OrderEmptyStateProps) {
  const isFiltered = filterLabel && filterLabel !== "All";

  useEffect(() => {
    track(Events.EMPTY_STATE_SEEN);
  }, []);

  return (
    <View style={{ flex: 1, alignItems: "center", paddingVertical: 64, paddingHorizontal: 32 }}>
      {/* Icon circle */}
      <View
        style={{
          width: 88,
          height: 88,
          borderRadius: 44,
          backgroundColor: alpha(colors.ink, 0.06),
          alignItems: "center",
          justifyContent: "center",
          marginBottom: 20,
        }}
      >
        <BagIcon width={36} height={36} color={alpha(colors.ink, 0.3)} />
      </View>

      <Typography variation="h2"
        style={{ fontSize: 20, color: colors.ink, marginBottom: 8, textAlign: "center" }}
      >
        {isFiltered ? `No ${filterLabel} Orders` : "No Orders Yet"}
      </Typography>

      <Typography variation="body-sm"
        style={{ color: alpha(colors.ink, 0.5), textAlign: "center", lineHeight: 22 }}
      >
        {isFiltered
          ? `You don't have any ${filterLabel?.toLowerCase()} orders right now.`
          : "When customers purchase your products, their orders will appear here to manage and track."}
      </Typography>
    </View>
  );
}

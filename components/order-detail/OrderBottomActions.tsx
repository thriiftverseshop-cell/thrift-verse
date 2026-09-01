import { PencilIcon, ShippingBoxIcon } from "@/components/icons";
import { Typography } from "@/components/ui/Typography";
import React from "react";
import { ActivityIndicator, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { alpha, colors } from "@/constants/tokens";

interface OrderBottomActionsProps {
  /** "pending" shows Edit + Send to NCM. Other statuses render nothing. */
  status: string;
  isEditable: boolean;
  submitting?: boolean;
  onEditOrder: () => void;
  onSendToNCM: () => void;
}

export function OrderBottomActions({
  status,
  isEditable,
  submitting = false,
  onEditOrder,
  onSendToNCM,
}: OrderBottomActionsProps) {
  // Only show for pending orders (seller must take action)
  if (status !== "pending") return null;

  return (
    <View
      style={{
        position: "absolute",
        bottom: 0,
        left: 0,
        right: 0,
        backgroundColor: colors.canvas,
        borderTopWidth: 1,
        borderTopColor: alpha(colors.ink, 0.08),
        shadowColor: colors.ink,
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.06,
        shadowRadius: 12,
        elevation: 12,
      }}
    >
      <SafeAreaView edges={["bottom"]}>
        <View style={{ flexDirection: "row", paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10, gap: 12 }}>
          {/* Edit Order — secondary */}
          {isEditable && (
            <TouchableOpacity
              onPress={onEditOrder}
              activeOpacity={0.75}
              disabled={submitting}
              style={{
                flex: 1,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                paddingVertical: 16,
                borderRadius: 16,
                backgroundColor: colors.white,
                borderWidth: 1.5,
                borderColor: alpha(colors.ink, 0.15),
              }}
            >
              <PencilIcon width={16} height={16} color={colors.ink} />
              <Typography variation="label" style={{ fontSize: 15, color: colors.ink }}>
                Edit Order
              </Typography>
            </TouchableOpacity>
          )}

          {/* Send to NCM — primary */}
          <TouchableOpacity
            onPress={onSendToNCM}
            activeOpacity={0.85}
            disabled={submitting}
            style={{
              flex: isEditable ? 1.4 : 1,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              paddingVertical: 16,
              borderRadius: 16,
              backgroundColor: colors.ink,
              shadowColor: colors.ink,
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.3,
              shadowRadius: 10,
              elevation: 6,
              opacity: submitting ? 0.7 : 1,
            }}
          >
            {submitting ? (
              <ActivityIndicator size="small" color={colors.white} />
            ) : (
              <ShippingBoxIcon width={16} height={16} color={colors.white} />
            )}
            <Typography variation="label" style={{ fontSize: 15, color: colors.white }}>
              {submitting ? "Processing..." : "Send to NCM"}
            </Typography>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </View>
  );
}

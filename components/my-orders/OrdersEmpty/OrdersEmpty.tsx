import { EmptyState, OutlinePillButton } from "@/components/_atomic/molecules";
import { spacing } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { OrdersEmptyProps } from "./OrdersEmpty.types";

/** Empty Buying / Selling tab: a message and one way forward. */
export function OrdersEmpty({ icon, title, description, actionLabel, onAction }: OrdersEmptyProps) {
  return (
    <View style={styles.wrap}>
      <EmptyState icon={icon} title={title} description={description} />
      <OutlinePillButton label={actionLabel} onPress={onAction} style={styles.action} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexGrow: 1, justifyContent: "center", paddingBottom: spacing.xxl },
  action: { alignSelf: "center" },
});

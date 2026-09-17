import { ProductSavedBy, VerificationBanner } from "@/components/product";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { OwnerListingPanelProps } from "./OwnerListingPanel.types";

/**
 * What a seller sees on their own listing instead of the buy bar: the
 * verification state and how many people saved it. Edit / web / delete live
 * in the gallery's three-dot menu.
 */
export function OwnerListingPanel({ verificationStatus, rejectedReason, storeUsername, saveCount, onEdit }: OwnerListingPanelProps) {
  return (
    <View style={styles.panel}>
      <VerificationBanner status={verificationStatus} rejectedReason={rejectedReason} storeUsername={storeUsername} onEdit={onEdit} />
      <ProductSavedBy count={saveCount} />
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: 12 },
});

import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { colors, spacing } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import { CreateOptionRow } from "../CreateOptionRow";
import type { CreateSheetProps } from "./CreateSheet.types";

/**
 * What the store's "+" opens: list a product, or post a reel. A sheet rather
 * than a screen — it's a choice, not a place, and it comes back to whatever
 * the seller was looking at.
 */
export function CreateSheet({ visible, onClose, onListProduct, onPostReel }: CreateSheetProps) {
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Create"
      footer={<Button label="Cancel" variant="tertiary" onPress={onClose} />}
    >
      <View style={styles.options}>
        <CreateOptionRow
          icon="tag"
          title="List a product"
          description="Photos, price, done — about a minute"
          onPress={onListProduct}
        />
        <CreateOptionRow
          icon="video"
          title="Post a reel"
          description="Tag a product so buyers can shop it"
          onPress={onPostReel}
        />
        {/* caption = 12/16 */}
        <Typography variation="caption" style={styles.note}>
          Every reel carries a tagged product — that&apos;s how buyers shop from it.
        </Typography>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  options: { gap: 12, paddingBottom: spacing.sm },
  note: { color: colors.inkFaint, paddingTop: 4, textAlign: "center" },
});

import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { colors, spacing } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import { CreateOptionRow } from "../CreateOptionRow";
import type { CreateSheetProps } from "./CreateSheet.types";

/**
 * What the store's "+" (and the closet profile's header "+") opens: list a
 * product, or post a reel. A sheet rather than a screen — it's a choice, not
 * a place, and it comes back to whatever the seller was looking at.
 */
export function CreateSheet({
  visible,
  onClose,
  onListProduct,
  onPostReel,
  noun = "product",
  canPostReel = true,
  optionsRef,
  preview,
}: CreateSheetProps) {
  const aNoun = `${noun === "item" ? "an" : "a"} ${noun}`;
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Create"
      footer={<Button label="Cancel" variant="tertiary" onPress={onClose} />}
      preview={preview}
    >
      {/* collapsable={false}: the Home guide measures these rows on Android too. */}
      <View ref={optionsRef} collapsable={false} style={styles.options}>
        <CreateOptionRow
          icon="tag"
          title={`List ${aNoun}`}
          description="Photos, price, done — about a minute"
          onPress={onListProduct}
        />
        <CreateOptionRow
          icon="video"
          title="Post a reel"
          description={canPostReel ? `Tag ${aNoun} so buyers can shop it` : `List ${aNoun} first — every reel tags one`}
          onPress={onPostReel}
        />
        {/* caption = 12/16 */}
        <Typography variation="caption" style={styles.note}>
          Every reel carries a tagged {noun} — that&apos;s how buyers shop from it.
        </Typography>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  options: { gap: 12, paddingBottom: spacing.sm },
  note: { color: colors.inkFaint, paddingTop: 4, textAlign: "center" },
});

import { LineIcon } from "@/components/_atomic/atoms";
import { ActionModal } from "@/components/ui/ActionModal";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, radius } from "@/constants/tokens";
import { formatRupees } from "@/lib/format-currency";
import { getProductImageUrl } from "@/lib/storage-helpers";
import { Image } from "expo-image";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { ListingPostedModalProps } from "./ListingPostedModal.types";

/**
 * Posted. Most listings go out for review before they reach Explore, so this
 * says so — sellers otherwise go looking for an item that isn't there yet. A
 * verified store's listing skips review (migration 053) and says it's live.
 */
export function ListingPostedModal({ listing, onView, onListAnother }: ListingPostedModalProps) {
  return (
    <ActionModal
      visible={listing !== null}
      icon={<LineIcon name="check" size={26} color={colors.ink} strokeWidth={2.4} />}
      title="Listing posted"
      description={
        listing?.live
          ? "It's live — buyers can find it in Explore now."
          : "It's in your closet now and goes live in Explore once it clears review — usually within a day."
      }
      primaryLabel="View listing"
      secondaryLabel="List another"
      onPrimary={onView}
      onSecondary={onListAnother}
    >
      {listing ? (
        <View style={styles.card}>
          <Image
            source={{ uri: getProductImageUrl(listing.cover_image) }}
            style={styles.thumb}
            contentFit="cover"
          />
          <View style={styles.text}>
            {/* h5 = 15/21 · caption = 12/16 */}
            <Typography variation="h5" style={styles.title} numberOfLines={1}>
              {listing.title}
            </Typography>
            <Typography variation="caption" style={styles.meta}>
              {formatRupees(listing.price)} · {listing.live ? "Live" : "In review"}
            </Typography>
          </View>
        </View>
      ) : null}
    </ActionModal>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 10,
    borderRadius: radius.card,
    backgroundColor: colors.canvas,
  },
  thumb: { width: 52, height: 52, borderRadius: 12, backgroundColor: colors.canvasSunk },
  text: { flex: 1, minWidth: 0 },
  title: { fontFamily: fonts.bold, color: colors.ink },
  meta: { color: colors.inkSoft, marginTop: 2 },
});

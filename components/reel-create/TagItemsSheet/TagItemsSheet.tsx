import { OutlinePillButton } from "@/components/_atomic/molecules";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { SearchInput } from "@/components/ui/SearchInput";
import { Typography } from "@/components/ui/Typography";
import { colors, spacing } from "@/constants/tokens";
import { REEL_LIMITS } from "@/lib/types/reels";
import React from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { TagItemRow } from "../TagItemRow";
import type { TagItemsSheetProps } from "./TagItemsSheet.types";

/**
 * Pick the 1–5 listings a reel sells (Flow 04 R6b).
 *
 * Listings in review stay selectable with the consequence spelled out — their
 * reel waits for approval — because blocking them would stop a brand-new
 * closet, whose first listing is always pending, from posting at all.
 *
 * Stores pass `search`: a box to find one piece in a large catalogue, stock on
 * each row, and "Show more" to page. Closets see the sheet as it always was.
 */
export function TagItemsSheet({ visible, listings, selectedIds, onToggle, onClose, search }: TagItemsSheetProps) {
  const atMax = selectedIds.length >= REEL_LIMITS.maxItems;
  const noMatches = Boolean(search && !search.loading && search.value.trim() && listings.length === 0);

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Tag your items"
      subtitle="Pick 1–5 listings. These become the shoppable card on your reel."
      footer={
        <Button
          label={selectedIds.length === 0 ? "Pick at least one item" : `Done · ${selectedIds.length} tagged`}
          disabled={selectedIds.length === 0}
          onPress={onClose}
        />
      }
    >
      <View style={styles.list}>
        {search ? (
          <SearchInput
            value={search.value}
            onChangeText={search.onChange}
            onClear={() => search.onChange("")}
            placeholder="Search your listings"
            returnKeyType="search"
            containerStyle={styles.search}
          />
        ) : null}

        {listings.map((product) => {
          const selected = selectedIds.includes(product.id);
          return (
            <TagItemRow
              key={product.id}
              product={product}
              selected={selected}
              blocked={!selected && atMax}
              showStock={Boolean(search)}
              onPress={() => onToggle(product.id)}
            />
          );
        })}

        {noMatches ? (
          // caption = 12/16
          <Typography variation="caption" style={styles.empty}>
            {`No listings match "${search?.value.trim()}".`}
          </Typography>
        ) : null}
        {search?.loading || search?.loadingMore ? <ActivityIndicator style={styles.spinner} color={colors.ink} /> : null}
        {search?.hasMore && !search.loadingMore ? (
          <OutlinePillButton label="Show more" onPress={search.onLoadMore} style={styles.more} />
        ) : null}

        <Typography variation="caption" style={styles.note}>
          {atMax
            ? "That's the maximum of five. Untag one to swap it."
            : "A reel with only an in-review item waits for that item to be approved before it shows in the feeds."}
        </Typography>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  list: { paddingBottom: spacing.sm },
  search: { marginBottom: spacing.sm },
  empty: { color: colors.inkSoft, paddingVertical: spacing.md, textAlign: "center" },
  spinner: { paddingVertical: spacing.md },
  more: { alignSelf: "center", marginTop: spacing.md },
  note: { color: colors.inkFaint, paddingTop: 10, lineHeight: 16 },
});

import { OutlinePillButton } from "@/components/_atomic/molecules";
import { InfoBox } from "@/components/atoms/InfoBox";
import { TagItemRow } from "@/components/reel-create/TagItemRow";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { SearchInput } from "@/components/ui/SearchInput";
import { Textarea } from "@/components/ui/TextareaInput";
import { Typography } from "@/components/ui/Typography";
import { colors, spacing } from "@/constants/tokens";
import { MAX_OFFERED_LISTINGS, MESSAGE_MAX } from "@/hooks/useBuyerRequestDetail";
import React from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import type { RespondSheetProps } from "./RespondSheet.types";

/**
 * "Make an offer" — offer one to three of your own listings for a request. The
 * picker is the reel tag sheet's (search, paging, in-review listings dimmed);
 * a listing waiting for verification can't be offered because buyers can't see
 * it yet. The note and price are optional, and phone numbers or links in the
 * note are removed by the database — contact stays with Thriftverse.
 */
export function RespondSheet({ form, requestTitle }: RespondSheetProps) {
  const { picker, selectedIds } = form;
  const atMax = selectedIds.length >= MAX_OFFERED_LISTINGS;
  const noMatches = !picker.loading && picker.query.trim() !== "" && picker.listings.length === 0;
  const noListings = !picker.loading && picker.query.trim() === "" && picker.listings.length === 0;

  return (
    <BottomSheet
      visible={form.sheetOpen}
      onClose={form.closeSheet}
      title="Make an offer"
      subtitle={`For “${requestTitle}”. Pick up to ${MAX_OFFERED_LISTINGS}. We check every response before the buyer sees it.`}
      footerInScroll
      footer={
        <Button
          label={selectedIds.length === 0 ? "Pick at least one listing" : `Send ${selectedIds.length === 1 ? "listing" : `${selectedIds.length} listings`}`}
          size="hero"
          disabled={selectedIds.length === 0}
          isLoading={form.sending}
          onPress={form.send}
        />
      }
    >
      <View style={styles.body}>
        {form.error ? <InfoBox type="error" message={form.error} /> : null}

        <SearchInput
          value={picker.query}
          onChangeText={picker.setQuery}
          onClear={() => picker.setQuery("")}
          placeholder="Search your listings"
          returnKeyType="search"
        />

        <View>
          {picker.listings.map((product) => {
            const selected = selectedIds.includes(product.id);
            const offerable = form.isOfferable(product);
            return (
              <TagItemRow
                key={product.id}
                product={product}
                selected={selected}
                blocked={!selected && (atMax || !offerable)}
                showStock
                onPress={() => form.toggle(product.id)}
              />
            );
          })}

          {picker.loading || picker.loadingMore ? <ActivityIndicator style={styles.spinner} color={colors.ink} /> : null}
          {noMatches ? (
            // caption = 12/16
            <Typography variation="caption" style={styles.empty}>
              {`No listings match "${picker.query.trim()}".`}
            </Typography>
          ) : null}
          {noListings ? (
            <Typography variation="caption" style={styles.empty}>
              You have no live listings to offer yet. Add one, then come back.
            </Typography>
          ) : null}
          {picker.hasMore && !picker.loadingMore ? (
            <OutlinePillButton label="Show more" onPress={picker.loadMore} style={styles.more} />
          ) : null}
        </View>

        <Typography variation="caption" style={styles.note}>
          {atMax
            ? `That's the maximum of ${MAX_OFFERED_LISTINGS}. Untick one to swap it.`
            : "Listings in review or out of stock can't be offered."}
        </Typography>

        <Textarea
          label="Note to the buyer (optional)"
          placeholder="Size, condition, delivery, anything that helps"
          value={form.message}
          onChangeText={form.setMessage}
          maxLength={MESSAGE_MAX}
          numberOfLines={3}
        />

        <Input
          label="Your price (optional)"
          placeholder="Leave empty to use the listing price"
          value={form.priceText}
          onChangeText={(text) => form.setPriceText(text.replace(/\D/g, "").slice(0, 8))}
          keyboardType="number-pad"
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing.md, paddingBottom: spacing.sm },
  spinner: { paddingVertical: spacing.md },
  empty: { color: colors.inkSoft, paddingVertical: spacing.md, textAlign: "center" },
  more: { alignSelf: "center", marginTop: spacing.md },
  note: { color: colors.inkFaint, lineHeight: 16 },
});

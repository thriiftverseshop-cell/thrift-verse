import { LineIcon } from "@/components/_atomic/atoms";
import { EmptyState } from "@/components/_atomic/molecules";
import { ReelDetailsStep, TagItemsSheet } from "@/components/reel-create";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, spacing } from "@/constants/tokens";
import { useIsStoreAccount } from "@/hooks/useIsClosetLayout";
import { useTaggableListings } from "@/hooks/useTaggableListings";
import { useTagSelection } from "@/hooks/useTagSelection";
import { Events, track } from "@/lib/analytics/events";
import { fetchListingsByIds, withTaggedFirst } from "@/lib/reel-tagging";
import { fetchReel, updateReel } from "@/lib/reels";
import type { Product } from "@/lib/types/database";
import type { Reel } from "@/lib/types/reels";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StatusBar, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { ReelEditScreenProps } from "./ReelEditScreen.types";

/**
 * Edit a posted reel (Flow 04 O3) — caption and tags only. The video is fixed
 * once posted, so the seller is told that rather than left wondering.
 *
 * Already-tagged items stay selectable even when sold: they keep their taps and
 * draw the Sold card, which is a truer record of the reel than dropping them.
 */
export function ReelEditScreen({ reelId }: ReelEditScreenProps) {
  const router = useRouter();
  const [reel, setReel] = useState<Reel | null>(null);
  /** The reel's tags when it opened — always offered, even sold ones. */
  const [initialTagged, setInitialTagged] = useState<Product[]>([]);
  const [caption, setCaption] = useState("");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  // Stores search and page their catalogue; closets load theirs at once.
  const taggable = useTaggableListings({ searchable: useIsStoreAccount() });
  const pool = withTaggedFirst(initialTagged, taggable.listings);
  const tags = useTagSelection(pool);
  const setSelected = tags.setSelected;
  const selectedIds = tags.selectedIds;

  useEffect(() => {
    let active = true;
    void (async () => {
      const found = await fetchReel(reelId);
      const tagged = found ? await fetchListingsByIds(found.products.map((product) => product.id)) : [];
      if (!active) return;
      if (found) {
        setReel(found);
        setCaption(found.caption);
        setInitialTagged(tagged);
        setSelected(tagged);
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [reelId, setSelected]);

  const save = async () => {
    if (!reel) return;
    setSaving(true);
    try {
      await updateReel(reel.id, { caption: caption.trim(), productIds: selectedIds });
      track(Events.REEL_EDITED);
      router.back();
    } catch {
      // updateReel already logged it; stay on the screen so nothing is lost.
      setSaving(false);
    }
  };

  const selected = tags.selected;
  // While a store searches, what's tagged now stays on top; otherwise the
  // reel's original tags lead, as they always have.
  const listings = taggable.searchable && taggable.query.trim() ? withTaggedFirst(selected, taggable.listings) : pool;

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.header}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Cancel" hitSlop={8}>
          <View style={styles.circle}>
            <LineIcon name="close" size={17} color={colors.ink} strokeWidth={2} />
          </View>
        </Pressable>
        <Typography variation="h4" style={styles.headerTitle}>
          Edit reel
        </Typography>
        <View style={styles.circleSpacer} />
      </View>

      {loading ? (
        <View style={styles.centre}>
          <ActivityIndicator color={colors.ink} />
        </View>
      ) : !reel ? (
        <View style={styles.centre}>
          <EmptyState
            icon="eye-off"
            title="This reel isn't available"
            description="It may have been deleted."
          />
        </View>
      ) : (
        <ReelDetailsStep
          editing
          coverUri={reel.thumbnailUrl}
          durationMs={reel.durationMs}
          caption={caption}
          onCaption={setCaption}
          selected={selected}
          onOpenTagSheet={() => setSheetOpen(true)}
          onUntag={tags.toggle}
          onSubmit={save}
          submitLabel={saving ? "Saving…" : "Save changes"}
          canSubmit={!saving && selectedIds.length > 0}
        />
      )}

      <TagItemsSheet
        visible={sheetOpen}
        listings={listings}
        selectedIds={selectedIds}
        onToggle={tags.toggle}
        search={
          taggable.searchable
            ? {
                value: taggable.query,
                onChange: taggable.setQuery,
                loading: taggable.searching,
                hasMore: taggable.hasMore,
                loadingMore: taggable.loadingMore,
                onLoadMore: taggable.loadMore,
              }
            : null
        }
        onClose={() => setSheetOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: spacing.gutter,
    paddingTop: 8,
  },
  circle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.canvas,
    alignItems: "center",
    justifyContent: "center",
  },
  circleSpacer: { width: 40 },
  headerTitle: { flex: 1, textAlign: "center", fontFamily: fonts.extrabold, color: colors.ink },
  centre: { flex: 1, justifyContent: "center" },
});

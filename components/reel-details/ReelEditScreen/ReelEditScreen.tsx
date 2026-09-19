import { LineIcon } from "@/components/_atomic/atoms";
import { EmptyState } from "@/components/_atomic/molecules";
import { ReelDetailsStep, TagItemsSheet } from "@/components/reel-create";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, spacing } from "@/constants/tokens";
import { useAuth } from "@/contexts/AuthContext";
import { getProductsByStoreId } from "@/lib/database-helpers";
import { isTaggable } from "@/lib/listing-status";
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
  const { user } = useAuth();
  const [reel, setReel] = useState<Reel | null>(null);
  const [listings, setListings] = useState<Product[]>([]);
  const [caption, setCaption] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void (async () => {
      const [found, result] = await Promise.all([
        fetchReel(reelId),
        user?.id ? getProductsByStoreId({ storeId: user.id, limit: 200 }) : Promise.resolve(null),
      ]);
      if (!active) return;
      if (found) {
        setReel(found);
        setCaption(found.caption);
        setSelectedIds(found.products.map((product) => product.id));
      }
      // Its own tagged items are always offered, even sold ones, alongside
      // whatever else is taggable today.
      const taggable = (result?.data ?? []).filter(isTaggable);
      const tagged = (found?.products ?? [])
        .map((product) => (result?.data ?? []).find((item) => item.id === product.id))
        .filter((item): item is Product => Boolean(item));
      const merged = [...tagged, ...taggable.filter((item) => !tagged.some((t) => t.id === item.id))];
      setListings(merged);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [reelId, user?.id]);

  const toggle = (productId: string) =>
    setSelectedIds((current) =>
      current.includes(productId)
        ? current.filter((id) => id !== productId)
        : current.length >= 5
          ? current
          : [...current, productId]
    );

  const save = async () => {
    if (!reel) return;
    setSaving(true);
    try {
      await updateReel(reel.id, { caption: caption.trim(), productIds: selectedIds });
      router.back();
    } catch {
      // updateReel already logged it; stay on the screen so nothing is lost.
      setSaving(false);
    }
  };

  const selected = listings.filter((product) => selectedIds.includes(product.id));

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
          onUntag={toggle}
          onSubmit={save}
          submitLabel={saving ? "Saving…" : "Save changes"}
          canSubmit={!saving && selectedIds.length > 0}
        />
      )}

      <TagItemsSheet
        visible={sheetOpen}
        listings={listings}
        selectedIds={selectedIds}
        onToggle={toggle}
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

import { BackTopBar, EmptyState, NoticeCard } from "@/components/_atomic/molecules";
import { ProductGridSection } from "@/components/buyer-home/ProductGridSection";
import { AuthPromptModal } from "@/components/guest/AuthPromptModal";
import { Button } from "@/components/ui/Button";
import { colors, spacing } from "@/constants/tokens";
import { useCampaignOfferProducts, useCampaignPage, useCategoryNames } from "@/hooks/useCampaignPage";
import { SAVE_AUTH_PROMPT, useSavedProducts } from "@/hooks/useSavedProducts";
import { showsGiveaway, type CampaignPage } from "@/lib/campaign-page";
import type { ProductWithStore } from "@/lib/types/database";
import { useRouter } from "expo-router";
import React from "react";
import { ActivityIndicator, RefreshControl, ScrollView, StatusBar, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CampaignEventHeader } from "../CampaignEventHeader";
import { CampaignScreen } from "../CampaignScreen";
import type { CampaignPageScreenProps } from "./CampaignPageScreen.types";

/** "Products on offer": the listings the campaign's live offers cover. */
function ProductsOnOffer({ page }: { page: CampaignPage }) {
  const router = useRouter();
  const { products, loading } = useCampaignOfferProducts(page);
  const hearts = useSavedProducts();
  if (page.offers.length === 0) return null;
  return (
    // The grid pads itself to the screen gutter; the page already does.
    <View style={styles.bleed}>
      <ProductGridSection
        title="Products on offer"
        products={products}
        loading={loading}
        onPressProduct={(product: ProductWithStore) => router.push(`/product/${product.id}` as never)}
        isSaved={hearts.isSaved}
        onToggleSave={hearts.toggleSave}
      />
      <AuthPromptModal
        visible={hearts.savePromptOpen}
        title={SAVE_AUTH_PROMPT.title}
        description={SAVE_AUTH_PROMPT.description}
        onClose={hearts.closeSavePrompt}
      />
    </View>
  );
}

/**
 * /campaign/<slug> (073). A campaign is an event: poster, summary, countdown,
 * the mechanics switched on inside it and the products its offers cover.
 * With a giveaway, the existing giveaway screen (form / entered / rejected /
 * closed) runs unchanged below that header. A server without 073 shows the
 * giveaway alone, as before.
 */
export function CampaignPageScreen({ slug, source, onBack }: CampaignPageScreenProps) {
  const { page, status, refreshing, refresh } = useCampaignPage(slug);
  const names = useCategoryNames();

  if (status === "unsupported") {
    return <CampaignScreen slug={slug} source={source} onBack={onBack} />;
  }

  if (page && showsGiveaway(page)) {
    return (
      <CampaignScreen
        slug={slug}
        source={source}
        onBack={onBack}
        header={<CampaignEventHeader page={page} names={names} />}
        footer={<ProductsOnOffer page={page} />}
      />
    );
  }

  const body = () => {
    if (!page) {
      if (status === "loading") {
        return (
          <View style={styles.center}>
            <ActivityIndicator color={colors.ink} />
          </View>
        );
      }
      return (
        <View style={styles.center}>
          <EmptyState
            icon={status === "not_found" ? "flag" : "refresh"}
            title={status === "not_found" ? "This campaign isn't available" : "Couldn't load the campaign"}
            description={
              status === "not_found"
                ? "It may have ended or the link is wrong."
                : status === "offline"
                  ? "You're offline. Check your connection and try again."
                  : "Something went wrong. Please try again."
            }
          />
          {status !== "not_found" ? (
            <Button label="Try again" variant="secondary" size="compact" onPress={refresh} />
          ) : null}
        </View>
      );
    }

    return (
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.ink} />}
        showsVerticalScrollIndicator={false}
      >
        <CampaignEventHeader page={page} names={names} />
        {page.ended ? (
          <NoticeCard tone="neutral" title="This campaign has ended" lines={["Thanks for shopping with us. Keep an eye on Home for the next one."]} />
        ) : page.comingSoon ? (
          <NoticeCard tone="info" title="Coming soon" lines={["Offers and extras start when the campaign opens. Check back then."]} />
        ) : null}
        <ProductsOnOffer page={page} />
      </ScrollView>
    );
  };

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar barStyle="dark-content" />
      <BackTopBar title={page?.name ?? ""} onBack={onBack} />
      {body()}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  content: {
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  bleed: { marginHorizontal: -spacing.gutter },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md, padding: spacing.lg },
});

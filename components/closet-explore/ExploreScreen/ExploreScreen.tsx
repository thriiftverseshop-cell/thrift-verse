import { CircleIconButton, UnderlineTabs } from "@/components/_atomic/molecules";
import { RequestTabLink } from "@/components/buyer-requests/RequestTabLink";
import { AuthPromptModal } from "@/components/guest/AuthPromptModal";
import { CLOSET_TAB_BAR_HEIGHT } from "@/components/navigation/ClosetTabBar";
import { SearchInput } from "@/components/ui/SearchInput";
import { colors, spacing } from "@/constants/tokens";
import { useAuth } from "@/contexts/AuthContext";
import { EXPLORE_TABS, useExploreState } from "@/hooks/useExploreState";
import { FOLLOW_AUTH_PROMPT } from "@/hooks/useFollows";
import { SAVE_AUTH_PROMPT, useSavedProducts } from "@/hooks/useSavedProducts";
import { useShoppingPreferences } from "@/hooks/useShoppingPreferences";
import type { ExploreStore, ProductSearch } from "@/lib/explore-search";
import { useRouter } from "expo-router";
import React, { useMemo } from "react";
import { StatusBar, StyleSheet, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { AllResults } from "../AllResults";
import { DiscoveryView } from "../DiscoveryView";
import { FiltersSheet } from "../FiltersSheet";
import { ProductResults } from "../ProductResults";
import { ReelResults } from "../ReelResults";
import { StoreResults } from "../StoreResults";
import type { ExploreScreenProps } from "./ExploreScreen.types";

/**
 * Closet Explore (Flow 01 B1–B3). Before a search: category chips and the
 * discovery mosaic, with reels mixed in. Once something is typed: All /
 * Products / Stores / Reels tabs, a "Can't find it?" bar under them, and the
 * Filters sheet over Products. State
 * lives in useExploreState. Store accounts in Seller view get the same screen
 * pushed at /browse, with `onBack`.
 */
export function ExploreScreen({ initialCategory, initialPicks, onBack, initialTab, autoFocus }: ExploreScreenProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const size = useShoppingPreferences().preferences.clothingSize;
  const explore = useExploreState(initialCategory, initialTab, initialPicks);
  const hearts = useSavedProducts();
  // Pushed (onBack) there's no floating tab bar to clear.
  const bottomPadding = (onBack ? 0 : CLOSET_TAB_BAR_HEIGHT) + insets.bottom + 24;

  const search: ProductSearch = useMemo(
    () => ({ query: explore.query, category: null, filters: explore.filters }),
    [explore.query, explore.filters],
  );
  const store = {
    isFollowing: explore.isFollowing,
    onToggleFollow: explore.toggleFollow,
    onPressStore: (target: ExploreStore) => router.push(`/store/${target.id}` as never),
    bottomPadding,
  };

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar barStyle="dark-content" />
      <View style={[styles.searchWrap, onBack && styles.searchRow]}>
        {onBack ? <CircleIconButton icon="chevron-left" onPress={onBack} accessibilityLabel="Go back" /> : null}
        <SearchInput
          value={explore.text}
          onChangeText={explore.setText}
          onClear={explore.clearText}
          placeholder="Search thrift…"
          returnKeyType="search"
          autoFocus={autoFocus}
          containerStyle={[styles.search, onBack && styles.searchFlex, explore.text.length > 0 && styles.searchActive]}
        />
      </View>

      {explore.isSearching ? (
        <>
          <UnderlineTabs tabs={EXPLORE_TABS} value={explore.tab} onChange={explore.setTab} />
          <RequestTabLink source="app_explore" query={explore.query} />
          {explore.tab === "all" ? (
            <AllResults
              {...store}
              search={search}
              size={size}
              viewerId={user?.id}
              isSaved={hearts.isSaved}
              onToggleSave={hearts.toggleSave}
              onSeeAll={explore.setTab}
            />
          ) : explore.tab === "products" ? (
            <ProductResults
              search={search}
              isSaved={hearts.isSaved}
              onToggleSave={hearts.toggleSave}
              size={size}
              isSearchSaved={explore.isSearchSaved}
              onToggleSaveSearch={explore.toggleSaveSearch}
              onOpenFilters={explore.openFilters}
              bottomPadding={bottomPadding}
            />
          ) : explore.tab === "stores" ? (
            <StoreResults {...store} query={explore.query} viewerId={user?.id} />
          ) : (
            <ReelResults query={explore.query} onSeeProducts={() => explore.setTab("products")} />
          )}
        </>
      ) : (
        <DiscoveryView
          category={explore.category}
          onSelectCategory={explore.setCategory}
          department={explore.filters.department}
          onSelectDepartment={(department) => explore.setFilters({ ...explore.filters, department })}
          picks={explore.picks}
          onChangePicks={explore.setPicks}
          isSaved={hearts.isSaved}
          onToggleSave={hearts.toggleSave}
          bottomPadding={bottomPadding}
        />
      )}

      {explore.filtersOpen ? (
        <FiltersSheet search={search} size={size} onApply={explore.setFilters} onClose={explore.closeFilters} />
      ) : null}

      <AuthPromptModal
        visible={hearts.savePromptOpen}
        {...SAVE_AUTH_PROMPT}
        returnTo="/(tabs)/explore"
        onClose={hearts.closeSavePrompt}
      />

      <AuthPromptModal
        visible={explore.followPromptOpen}
        {...FOLLOW_AUTH_PROMPT}
        returnTo="/(tabs)/explore"
        onClose={explore.closeFollowPrompt}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Flow 01 sits on white; the rest of the app uses canvas.
  screen: { flex: 1, backgroundColor: colors.white },
  searchWrap: { paddingTop: 8, paddingHorizontal: spacing.gutter },
  searchRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  searchFlex: { flex: 1 },
  search: { backgroundColor: colors.white, borderColor: colors.lineStrong },
  searchActive: { borderColor: colors.ink },
});

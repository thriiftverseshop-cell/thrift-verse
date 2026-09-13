import { ExploreTabsView } from "@/components/explore";
import { TabScreenLayout } from "@/components/layouts/TabScreenLayout";
import { CLOSET_TAB_BAR_HEIGHT } from "@/components/navigation/ClosetTabBar";
import { colors } from "@/constants/tokens";
import { useLocalSearchParams } from "expo-router";
import React from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/** Explore as a bottom tab — closet accounts only (store accounts use app/browse.tsx). */
export default function ExploreScreen() {
  const insets = useSafeAreaInsets();
  // Set by useOpenExplore on each open from Home; tapping the tab keeps it.
  const { openedAt } = useLocalSearchParams<{ openedAt?: string }>();

  return (
    <TabScreenLayout
      title="Explore"
      headerVariant="light"
      scrollable={false}
      backgroundColor={colors.canvas}
      tabBarPadding={CLOSET_TAB_BAR_HEIGHT + insets.bottom + 24}
    >
      <ExploreTabsView key={openedAt ?? "tab"} />
    </TabScreenLayout>
  );
}

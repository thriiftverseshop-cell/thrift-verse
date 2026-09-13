import { ExploreNotificationButton, ExploreTabsView } from "@/components/explore";
import { ScreenLayout } from "@/components/layouts";
import { colors } from "@/constants/tokens";
import React from "react";

/**
 * Marketplace Explore as a pushed stack screen, with a back button. Store
 * accounts have no Explore tab, so their search/browse entry points open this
 * (see hooks/useOpenExplore.ts). It lives at /browse because /explore belongs
 * to the Closet tab in app/(tabs)/explore.tsx.
 */
export default function BrowseScreen() {
  return (
    <ScreenLayout
      title="Explore"
      headerBackgroundColor={colors.canvas}
      backgroundColor={colors.canvas}
      contentBackgroundColor={colors.canvas}
      scrollable={false}
      rightComponent={<ExploreNotificationButton />}
    >
      <ExploreTabsView />
    </ScreenLayout>
  );
}

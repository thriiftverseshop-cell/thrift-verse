import { LineIcon } from "@/components/_atomic/atoms";
import CompassIcon from "@/components/icons/CompassIcon";
import HomeOutlineIcon from "@/components/icons/HomeOutlineIcon";
import ProfileOutlineIcon from "@/components/icons/ProfileOutlineIcon";
import ReelsIcon from "@/components/icons/ReelsIcon";
import { ClosetTabBar } from "@/components/navigation/ClosetTabBar";
import { StoreTabBar } from "@/components/navigation/StoreTabBar";
import { ReelPickerSheets } from "@/components/reel-create";
import { CreateSheet } from "@/components/store-create";
import { TabSceneFade } from "@/components/navigation/TabSceneFade";
import { colors } from "@/constants/tokens";
import { useIsClosetLayout } from "@/hooks/useIsClosetLayout";
import { useReelPicker } from "@/hooks/useReelPicker";
import { FeatureFlags, useFeatureFlag } from "@/lib/feature-flags";
import {
  barlessRoutes,
  CLOSET_ONLY_ROUTES,
  SHARED_ROUTES,
  STORE_ONLY_ROUTES,
  tabOrder,
  type TabRoute,
} from "@/lib/tab-routes";
import {
  createMaterialTopTabNavigator,
  type MaterialTopTabBarProps,
} from "expo-router/js-top-tabs";
import { useRouter, withLayoutContext } from "expo-router";
import React, { useState } from "react";
import type { ColorValue } from "react-native";

const { Navigator } = createMaterialTopTabNavigator();

const SwipeTabs = withLayoutContext(Navigator);

// ─── Tab config ───────────────────────────────────────────────────────────────
type TabIconProps = { focused: boolean; color: ColorValue; size?: number };

interface TabDef {
  title: string;
  icon: (props: TabIconProps) => React.ReactElement;
}

// Outline icons use the Flow 01 mock's stroke weights: 1.8 idle, 2 on the pill.
const closetStroke = (focused: boolean) => (focused ? 2 : 1.8);

/**
 * Every tab either bar can show. Which ones appear, and in what order, comes
 * from lib/tab-routes: the closet bar shows Home · Explore · Reels · Profile,
 * the store bar Home · Shop · + · Orders · Profile.
 */
const TAB_DEFS: Record<TabRoute, TabDef> = {
  home: {
    title: "Home",
    icon: ({ focused, color, size }) => (
      <HomeOutlineIcon size={size} color={color as string} strokeWidth={closetStroke(focused)} />
    ),
  },
  explore: {
    title: "Explore",
    icon: ({ focused, color, size }) => (
      <CompassIcon size={size} color={color as string} strokeWidth={closetStroke(focused)} />
    ),
  },
  reels: {
    title: "Reels",
    icon: ({ focused, color, size }) => (
      <ReelsIcon size={size} color={color as string} strokeWidth={closetStroke(focused)} />
    ),
  },
  profile: {
    title: "Profile",
    icon: ({ focused, color, size }) => (
      <ProfileOutlineIcon size={size} color={color as string} strokeWidth={closetStroke(focused)} />
    ),
  },
  shop: {
    title: "Shop",
    icon: ({ focused, color, size }) => (
      <LineIcon name="tag" size={size} color={color as string} strokeWidth={closetStroke(focused)} />
    ),
  },
  orders: {
    title: "Orders",
    icon: ({ focused, color, size }) => (
      <LineIcon name="bag" size={size} color={color as string} strokeWidth={closetStroke(focused)} />
    ),
  },
  product: {
    title: "Add item",
    // The store bar draws this white on amber, so the glyph carries the mock's
    // heavier 2.4 stroke.
    icon: ({ color, size }) => <LineIcon name="plus" size={size} color={color as string} strokeWidth={2.4} />,
  },
  earnings: {
    title: "Earnings",
    icon: ({ focused, color, size }) => (
      <LineIcon name="wallet" size={size} color={color as string} strokeWidth={closetStroke(focused)} />
    ),
  },
};

/**
 * The store bar plus what its "+" opens: a sheet offering the listing form or
 * a reel, and the gallery answers a reel start can raise. They live here, with
 * the bar, so the sheet opens over whatever tab the seller is on.
 */
function StoreBar({ createEnabled, ...props }: { createEnabled: boolean } & Record<string, any>) {
  const router = useRouter();
  const picker = useReelPicker();
  const [createOpen, setCreateOpen] = useState(false);

  return (
    <>
      <StoreTabBar {...(props as any)} onActionPress={createEnabled ? () => setCreateOpen(true) : undefined} />
      <CreateSheet
        visible={createOpen}
        onClose={() => setCreateOpen(false)}
        onListProduct={() => {
          setCreateOpen(false);
          router.navigate("/(tabs)/product" as never);
        }}
        onPostReel={() => {
          setCreateOpen(false);
          void picker.pick();
        }}
      />
      <ReelPickerSheets
        permissionDenied={picker.permissionDenied}
        onDismissPermission={picker.dismissPermission}
        rejection={picker.rejection}
        rejectedDurationMs={picker.rejectedDurationMs}
        onDismissRejection={picker.dismissRejection}
        noItems={picker.noItems}
        onDismissNoItems={picker.dismissNoItems}
        onPickAgain={picker.pick}
      />
    </>
  );
}

export default function TabLayout() {
  // Account type plus, for stores, the Buyer/Seller view — see the hook.
  const isClosetLayout = useIsClosetLayout();
  const reelsEnabled = useFeatureFlag(FeatureFlags.REELS);
  const order = tabOrder(isClosetLayout);
  const hiddenOn = barlessRoutes(isClosetLayout);
  // With reels on, the store's "+" opens the Create sheet (list a product or
  // post a reel) instead of going straight to the listing form.
  const createSheet = !isClosetLayout && reelsEnabled;

  const renderScreen = (name: TabRoute) => {
    const def = TAB_DEFS[name];
    return (
      <SwipeTabs.Screen
        key={name}
        name={name}
        options={
          order.includes(name)
            ? {
                title: def.title,
                tabBarIcon: def.icon,
                ...(name === "product" && createSheet
                  ? { tabBarAccessibilityLabel: "Create — list a product or post a reel" }
                  : {}),
              }
            : { href: null }
        }
      />
    );
  };

  return (
    <SwipeTabs
      tabBar={(props: MaterialTopTabBarProps) =>
        isClosetLayout ? (
          <ClosetTabBar {...(props as any)} order={order} hiddenOn={hiddenOn} />
        ) : (
          <StoreBar {...(props as any)} order={order} hiddenOn={hiddenOn} createEnabled={createSheet} />
        )
      }
      // Back from a full-screen tab route (List an item, Earnings) returns to
      // the tab it was opened from.
      backBehavior="history"
      // Both layouts change tabs with a fade: no sideways swipe to fight the
      // horizontal rails and chip rows inside the screens.
      screenOptions={{
        swipeEnabled: false,
        animationEnabled: false,
        lazy: true,
        sceneStyle: { backgroundColor: colors.canvas },
      }}
      screenLayout={({
        navigation,
        children,
      }: {
        navigation: React.ComponentProps<typeof TabSceneFade>["navigation"];
        children: React.ReactNode;
      }) => (
        <TabSceneFade navigation={navigation} enabled>
          {children}
        </TabSceneFade>
      )}
    >
      {SHARED_ROUTES.map(renderScreen)}
      <SwipeTabs.Protected guard={isClosetLayout}>
        {CLOSET_ONLY_ROUTES.map(renderScreen)}
      </SwipeTabs.Protected>
      <SwipeTabs.Protected guard={!isClosetLayout}>
        {STORE_ONLY_ROUTES.map(renderScreen)}
      </SwipeTabs.Protected>
    </SwipeTabs>
  );
}

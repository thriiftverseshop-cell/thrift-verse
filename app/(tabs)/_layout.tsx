import BagIcon from "@/components/icons/BagIcon";
import CashIcon from "@/components/icons/CashIcon";
import CompassIcon from "@/components/icons/CompassIcon";
import HomeIcon from "@/components/icons/HomeIcon";
import HomeOutlineIcon from "@/components/icons/HomeOutlineIcon";
import PlusIcon from "@/components/icons/PlusIcon";
import ProfileOutlineIcon from "@/components/icons/ProfileOutlineIcon";
import ReelsIcon from "@/components/icons/ReelsIcon";
import { UserIcon } from "@/components/icons/UserIcon";
import { ClosetTabBar } from "@/components/navigation/ClosetTabBar";
import { FloatingTabBar } from "@/components/navigation/FloatingTabBar";
import { TabSceneFade } from "@/components/navigation/TabSceneFade";
import { colors } from "@/constants/tokens";
import { useIsClosetLayout } from "@/hooks/useIsClosetLayout";
import {
  createMaterialTopTabNavigator,
  type MaterialTopTabBarProps,
} from "expo-router/js-top-tabs";
import { withLayoutContext } from "expo-router";
import React from "react";
import type { ColorValue } from "react-native";

const { Navigator } = createMaterialTopTabNavigator();

const SwipeTabs = withLayoutContext(Navigator);

// ─── Tab config ───────────────────────────────────────────────────────────────
type TabRoute =
  | "home"
  | "explore"
  | "reels"
  | "profile"
  | "orders"
  | "product"
  | "earnings";

type TabIconProps = { focused: boolean; color: ColorValue; size?: number };

interface BottomTab {
  name: TabRoute;
  title: string;
  icon: (props: TabIconProps) => React.ReactElement;
}

// Outline icons use the Flow 01 mock's stroke weights: 1.8 idle, 2 on the pill.
const closetStroke = (focused: boolean) => (focused ? 2 : 1.8);

/** Closet layout (closet accounts, guests, stores in Buyer view) — Flow 01. Array order = left-to-right on the bar. */
const CLOSET_TABS: BottomTab[] = [
  {
    name: "home",
    title: "Home",
    icon: ({ focused, color, size }) => (
      <HomeOutlineIcon
        size={size}
        color={color as string}
        strokeWidth={closetStroke(focused)}
      />
    ),
  },
  {
    name: "explore",
    title: "Explore",
    icon: ({ focused, color, size }) => (
      <CompassIcon
        size={size}
        color={color as string}
        strokeWidth={closetStroke(focused)}
      />
    ),
  },
  {
    name: "reels",
    title: "Reels",
    icon: ({ focused, color, size }) => (
      <ReelsIcon
        size={size}
        color={color as string}
        strokeWidth={closetStroke(focused)}
      />
    ),
  },
  {
    name: "profile",
    title: "Profile",
    icon: ({ focused, color, size }) => (
      <ProfileOutlineIcon
        size={size}
        color={color as string}
        strokeWidth={closetStroke(focused)}
      />
    ),
  },
];

const STORE_TABS: BottomTab[] = [
  {
    name: "home",
    title: "Home",
    icon: ({ color, size }) => (
      <HomeIcon width={size} height={size} color={color as string} />
    ),
  },
  {
    name: "orders",
    title: "Orders",
    icon: ({ color, size }) => (
      <BagIcon width={size} height={size} color={color as string} />
    ),
  },
  {
    name: "product",
    title: "Add",
    icon: ({ color, size }) => (
      <PlusIcon width={size} height={size} color={color as string} />
    ),
  },
  {
    name: "earnings",
    title: "Cash",
    icon: ({ color, size }) => (
      <CashIcon width={size} height={size} color={color as string} />
    ),
  },
  {
    name: "profile",
    title: "Profile",
    icon: ({ color, size }) => (
      <UserIcon width={size} height={size} color={color as string} />
    ),
  },
];

const STORE_ROUTES: TabRoute[] = STORE_TABS.map((tab) => tab.name);

const CLOSET_ONLY_ROUTES: TabRoute[] = CLOSET_TABS.map(
  (tab) => tab.name,
).filter((name) => !STORE_ROUTES.includes(name));

const CLOSET_TAB_ORDER = CLOSET_TABS.map((tab) => tab.name);

/** Store tabs a closet layout opens as full screens (own back button, no bar). */
const CLOSET_BARLESS_ROUTES: TabRoute[] = ["product", "earnings"];

export default function TabLayout() {
  // Account type plus, for stores, the Buyer/Seller view — see the hook.
  const isClosetLayout = useIsClosetLayout();
  const tabs = isClosetLayout ? CLOSET_TABS : STORE_TABS;

  const renderScreen = (name: TabRoute) => {
    const tab = tabs.find((t) => t.name === name);
    return (
      <SwipeTabs.Screen
        key={name}
        name={name}
        options={
          tab ? { title: tab.title, tabBarIcon: tab.icon } : { href: null }
        }
      />
    );
  };

  return (
    <SwipeTabs
      tabBar={(props: MaterialTopTabBarProps) =>
        isClosetLayout ? (
          <ClosetTabBar
            {...(props as any)}
            order={CLOSET_TAB_ORDER}
            hiddenOn={CLOSET_BARLESS_ROUTES}
          />
        ) : (
          <FloatingTabBar {...(props as any)} />
        )
      }
      // Closet: back from a barless route returns to the tab it was opened from.
      backBehavior={isClosetLayout ? "history" : "firstRoute"}
      screenOptions={{
        swipeEnabled: !isClosetLayout,
        animationEnabled: !isClosetLayout,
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
        <TabSceneFade navigation={navigation} enabled={isClosetLayout}>
          {children}
        </TabSceneFade>
      )}
    >
      {STORE_ROUTES.map(renderScreen)}
      <SwipeTabs.Protected guard={isClosetLayout}>
        {CLOSET_ONLY_ROUTES.map(renderScreen)}
      </SwipeTabs.Protected>
    </SwipeTabs>
  );
}

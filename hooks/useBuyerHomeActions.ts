import { useAuth } from "@/contexts/AuthContext";
import { useOpenExplore } from "@/hooks/useOpenExplore";
import { usePosterPress } from "@/hooks/usePosterPress";
import { useProfileCompletion } from "@/hooks/useProfileCompletion";
import { holdHomeOverlay, releaseHomeOverlay } from "@/lib/home-overlay";
import { ordersBadgeHref, type HomeReel, type OrdersBadge } from "@/lib/home-feed";
import type { ShoppingPicks } from "@/lib/shopping-preferences";
import type { ProductWithStore } from "@/lib/types/database";
import { useRouter } from "expo-router";
import { useCallback, useState } from "react";

export interface HomeAuthPrompt {
  title: string;
  description: string;
  returnTo: string;
}

const PROMPTS = {
  coins: {
    title: "Sign in to earn coins",
    description: "Sign in to collect coins on every order and spend them on your next find.",
    returnTo: "/(tabs)/home",
  },
  orders: {
    title: "Sign in to see your orders",
    description: "Track what you've bought and when it arrives.",
    returnTo: "/my-orders",
  },
  notifications: {
    title: "Sign in for updates",
    description: "Order updates and notifications show up here once you're signed in.",
    returnTo: "/notifications",
  },
} satisfies Record<string, HomeAuthPrompt>;

/**
 * Where each buyer Home control goes. Signed-out viewers get a sign-in prompt
 * (authPrompt) instead of account-only screens.
 */
export function useBuyerHomeActions() {
  const router = useRouter();
  const { user } = useAuth();
  const openExplore = useOpenExplore();
  const [authPrompt, setAuthPrompt] = useState<HomeAuthPrompt | null>(null);
  const [picksSheet, setPicksSheet] = useState<"first" | "edit" | null>(null);
  // Stable, so the ask-once timer in useAskShoppingPicks isn't reset by every render.
  const askPicks = useCallback(() => setPicksSheet("first"), []);
  const { completion, openEditProfile } = useProfileCompletion();
  const posterPress = usePosterPress("app_home");

  const requireAccount = (prompt: HomeAuthPrompt, href: string) => {
    if (!user) {
      setAuthPrompt(prompt);
      return;
    }
    router.push(href as never);
  };

  return {
    /** Tap handler for a home carousel poster; null when it goes nowhere. */
    posterPress,
    authPrompt,
    closeAuthPrompt: () => setAuthPrompt(null),
    openExplore,
    openProduct: (product: ProductWithStore) => router.push(`/product/${product.id}` as never),
    /** Reels tab ("Watch & shop"). */
    openReels: () => router.push("/(tabs)/reels" as never),
    /**
     * A reel card opens the reel itself, scoped to the same For You list the
     * rail was built from. It goes to the player rather than the Reels tab so
     * it works for store accounts too, whose tab bar has no Reels tab.
     */
    openReel: (reel: HomeReel) => router.push(`/reel/${reel.id}?source=for_you` as never),
    /** The picks sheet — "edit" from the section label, "first" for the once-after-sign-in ask. */
    picksSheet,
    openPicks: () => {
      holdHomeOverlay();
      setPicksSheet("edit");
    },
    askPicks,
    /** Releases the Home overlay hold taken by openPicks or useAskShoppingPicks. */
    closePicks: () => {
      setPicksSheet(null);
      releaseHomeOverlay();
    },
    /** "Picked for you › See all": Explore filtered to their picks, or unfiltered without any. */
    seeAllPicks: (picks: ShoppingPicks | null) => openExplore(undefined, picks ?? undefined),
    openCoins: () => requireAccount(PROMPTS.coins, "/thriftcoin/buy"),
    /** My Orders — Buying and Selling (Flow 01 G/G2); Selling first when a sale is waiting to be sent. */
    openOrders: (badge?: OrdersBadge) => requireAccount(PROMPTS.orders, badge ? ordersBadgeHref(badge) : "/my-orders"),
    openNotifications: () => requireAccount(PROMPTS.notifications, "/notifications"),
    /**
     * Avatar: Edit profile while the profile is unfinished, the Profile tab
     * once it's done. Undefined for guests — their avatar isn't a button.
     */
    openAvatar: completion
      ? completion.isComplete
        ? () => router.push("/(tabs)/profile" as never)
        : openEditProfile
      : undefined,
  };
}

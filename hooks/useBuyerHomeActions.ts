import { useAuth } from "@/contexts/AuthContext";
import { useIsStoreAccount } from "@/hooks/useIsClosetLayout";
import { useOpenExplore } from "@/hooks/useOpenExplore";
import { useSwitchHomeMode } from "@/hooks/useSwitchHomeMode";
import type { HomeReel } from "@/lib/home-feed";
import type { ProductWithStore } from "@/lib/types/database";
import { useRouter } from "expo-router";
import { useState } from "react";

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
  const [sizeSheetOpen, setSizeSheetOpen] = useState(false);
  const isStoreAccount = useIsStoreAccount();
  const switchHomeMode = useSwitchHomeMode();
  const [viewSheetOpen, setViewSheetOpen] = useState(false);

  const requireAccount = (prompt: HomeAuthPrompt, href: string) => {
    if (!user) {
      setAuthPrompt(prompt);
      return;
    }
    router.push(href as never);
  };

  return {
    authPrompt,
    closeAuthPrompt: () => setAuthPrompt(null),
    openExplore,
    openProduct: (product: ProductWithStore) => router.push(`/product/${product.id}` as never),
    /** Reels tab ("Watch & shop"). */
    openReels: () => router.push("/(tabs)/reels" as never),
    /** A reel card opens its tagged listing; the Reels tab if it has none. */
    openReel: (reel: HomeReel) =>
      router.push((reel.productId ? `/product/${reel.productId}` : "/(tabs)/reels") as never),
    sizeSheetOpen,
    openSizeSheet: () => setSizeSheetOpen(true),
    closeSizeSheet: () => setSizeSheetOpen(false),
    /** Buyer/Seller switch — only store accounts have a Seller view. */
    canSwitchView: isStoreAccount,
    viewSheetOpen,
    openViewSheet: () => setViewSheetOpen(true),
    closeViewSheet: () => setViewSheetOpen(false),
    switchHomeMode,
    openCoins: () => requireAccount(PROMPTS.coins, "/thriftcoin/buy"),
    /** My Orders — Buying and Selling (Flow 01 G/G2). */
    openOrders: () => requireAccount(PROMPTS.orders, "/my-orders"),
    openNotifications: () => requireAccount(PROMPTS.notifications, "/notifications"),
  };
}

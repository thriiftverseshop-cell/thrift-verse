import { ChevronRightIcon } from "@/components/icons";
import { Typography } from "@/components/ui/Typography";
import { colors } from "@/constants/tokens";
import { useIsStoreAccount } from "@/hooks/useIsClosetLayout";
import type { VerificationStatus } from "@/lib/types/database";
import { useAppSelector } from "@/store/hooks";
import { useRouter, useSegments } from "expo-router";
import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import {
  SafeAreaInsetsContext,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

/**
 * Buyers only see a store's listings once it is verified
 * (profiles.listing_visible, migration 050). An unverified store can still list
 * everything, so this bar sits on top of every screen until it's verified —
 * otherwise a store would list for weeks wondering why nothing sells.
 */

interface Notice {
  message: string;
  action: string | null;
  ground: string;
  border: string;
  text: string;
}

const NOTICES: Record<VerificationStatus, Notice> = {
  unverified: {
    message: "Your products are hidden from buyers until your store is verified.",
    action: "Verify",
    ground: colors.tanWash,
    border: colors.tanLine,
    text: colors.ink,
  },
  pending: {
    message: "Verification under review. Your products go live once approved.",
    action: null,
    ground: colors.warningSurface,
    border: colors.warningBorder,
    text: colors.warningText,
  },
  rejected: {
    message: "Verification needs changes. Your products are hidden from buyers.",
    action: "Fix",
    ground: colors.errorSurface,
    border: colors.errorBorder,
    text: colors.errorText,
  },
  // Approved but is_verified still false — only an admin can fix that, so
  // the store is told plainly rather than sent to a form it already passed.
  approved: {
    message: "Your products are hidden from buyers until your store is verified.",
    action: null,
    ground: colors.tanWash,
    border: colors.tanLine,
    text: colors.ink,
  },
};

/**
 * Where the bar never shows: signup and the store-setup flow (they're about
 * getting verified already), the verify screen itself, the launch screen, the
 * full-screen reel player, and the modal routes, which draw edge to edge in
 * their own window where the frame's inset hand-off doesn't reach.
 */
function isQuietRoute(segments: string[]): boolean {
  const [first, second, third] = segments;
  if (!first) return true;
  if (first === "(auth)" || first === "open-store") return true;
  if (first === "settings" && second === "verify-store") return true;
  if (first === "modal") return true;
  if (first === "checkout" && second === "esewa-payment") return true;
  if (first === "thriftcoin" && second === "buy") return true;
  if (first === "reel" && (second === "new" || (second === "[id]" && !third))) return true;
  if (first === "reel" && second === "[id]" && third === "index") return true;
  return false;
}

/** The notice for the signed-in store, or null when it has nothing to say here. */
export function useStoreVerificationNotice(): Notice | null {
  const isStore = useIsStoreAccount();
  const profile = useAppSelector((state) => state.profile.profile);
  const segments = useSegments() as string[];

  if (!isStore || !profile || profile.is_verified) return null;
  // Not confirmed yet: the launch gate owns this account until it answers.
  if (!profile.store_confirmed_at) return null;
  if (isQuietRoute(segments)) return null;
  return NOTICES[profile.verification_status] ?? NOTICES.unverified;
}

/**
 * Wraps the root navigator. While the bar shows it takes the status-bar inset
 * itself, and hands the screens below an inset of 0 at the top so their own
 * safe-area headers don't pad twice. Same tree either way, so toggling the bar
 * never remounts the navigator.
 */
export function StoreVerificationFrame({
  children,
}: {
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const notice = useStoreVerificationNotice();
  const router = useRouter();

  const childInsets = useMemo(
    () => (notice ? { ...insets, top: 0 } : insets),
    [notice, insets],
  );

  return (
    <View style={styles.frame}>
      {notice ? (
        <Pressable
          onPress={() => router.push("/settings/verify-store")}
          accessibilityRole="button"
          accessibilityLabel={notice.message}
          accessibilityHint="Opens store verification"
          style={[
            styles.bar,
            {
              paddingTop: insets.top + 8,
              backgroundColor: notice.ground,
              borderBottomColor: notice.border,
            },
          ]}
          testID="store-verification-banner"
        >
          <Typography
            variation="body-sm"
            style={[styles.message, { color: notice.text }]}
            numberOfLines={2}
          >
            {notice.message}
          </Typography>
          {notice.action ? (
            <View style={styles.action}>
              <Typography
                variation="body-sm"
                className="font-sans-bold"
                style={{ color: colors.caramel }}
              >
                {notice.action}
              </Typography>
              <ChevronRightIcon width={6} height={9} color={colors.caramel} />
            </View>
          ) : null}
        </Pressable>
      ) : null}
      <SafeAreaInsetsContext.Provider value={childInsets}>
        <View style={styles.frame}>{children}</View>
      </SafeAreaInsetsContext.Provider>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    flex: 1,
  },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  message: {
    flex: 1,
  },
  action: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
});

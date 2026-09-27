import { ChevronRightIcon } from "@/components/icons";
import { Typography } from "@/components/ui/Typography";
import { alpha, colors } from "@/constants/tokens";
import { useIsStoreAccount } from "@/hooks/useIsClosetLayout";
import type { VerificationStatus } from "@/lib/types/database";
import { useAppSelector } from "@/store/hooks";
import { useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import {
  SafeAreaProvider,
  useSafeAreaFrame,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { VerificationIcon } from "../VerificationIcon";

/**
 * Buyers only see a store's listings once it is verified
 * (profiles.listing_visible, migration 050). An unverified store can still list
 * everything, so this bar sits on top of every screen until it's verified —
 * otherwise a store would list for weeks wondering why nothing sells.
 */

interface Notice {
  status: VerificationStatus;
  title: string;
  message: string;
  /** The pill on the right; every state opens the Verification screen. */
  action: string;
  ground: string;
  text: string;
}

const NOTICES: Record<VerificationStatus, Omit<Notice, "status">> = {
  // Never sent, or started the form and left: nothing is with us yet.
  unverified: {
    title: "Finish verifying your store",
    message: "Your products stay hidden from buyers until you do.",
    action: "Verify",
    ground: colors.tanWash,
    text: colors.ink,
  },
  pending: {
    title: "Verification under review",
    message: "Your products go live once approved.",
    action: "View",
    ground: colors.warningFill,
    text: colors.warningText,
  },
  rejected: {
    title: "Verification needs changes",
    message: "Your products are hidden. See what to fix and resubmit.",
    action: "Fix",
    ground: colors.errorFill,
    text: colors.errorText,
  },
  // Approved but is_verified still false — only an admin can fix that, so
  // the store is told plainly rather than sent to a form it already passed.
  approved: {
    title: "Almost there",
    message: "Your products are hidden from buyers until your store is verified.",
    action: "View",
    ground: colors.tanWash,
    text: colors.ink,
  },
};

/** The bar's rounded bottom edge. The screen's white shows in the corners. */
const RADIUS = 24;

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
  const status = NOTICES[profile.verification_status] ? profile.verification_status : "unverified";
  return { status, ...NOTICES[status] };
}

/**
 * Wraps the root navigator. While the bar shows it draws under the status bar
 * itself, and the screens below sit inside a second SafeAreaProvider. That
 * provider measures its own position, so every screen — useSafeAreaInsets and
 * the native SafeAreaView alike — sees a top inset of 0 under the bar and the
 * full inset without it. Same tree either way, so toggling the bar never
 * remounts the navigator.
 */
export function StoreVerificationFrame({
  children,
}: {
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const frame = useSafeAreaFrame();
  const notice = useStoreVerificationNotice();
  const router = useRouter();

  // Only read on the inner provider's first render, before it has measured
  // itself — without it the screens would pad for the status bar for a frame.
  const initialMetrics = useMemo(
    () => ({ frame, insets: notice ? { ...insets, top: 0 } : insets }),
    [frame, insets, notice],
  );

  return (
    <View style={styles.frame}>
      {notice ? (
        <>
          {/* Every ground is a light wash, so the clock and battery stay dark. */}
          <StatusBar style="dark" />
          {/* Styling lives on the inner View: NativeWind wraps Pressable and
              drops a style={({ pressed }) => …} function. */}
          <Pressable
            onPress={() => router.push("/settings/verify-store")}
            accessibilityRole="button"
            accessibilityLabel={`${notice.title}. ${notice.message}`}
            accessibilityHint="Opens store verification"
            testID="store-verification-banner"
          >
            {({ pressed }) => (
              <View
                style={[
                  styles.bar,
                  {
                    paddingTop: insets.top + 6,
                    backgroundColor: notice.ground,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <VerificationIcon status={notice.status} size={40} />
                <View style={styles.copy}>
                  <Typography
                    variation="label"
                    style={{ color: notice.text }}
                    numberOfLines={1}
                  >
                    {notice.title}
                  </Typography>
                  <Typography
                    variation="caption"
                    style={{ color: alpha(notice.text, 0.78) }}
                    numberOfLines={2}
                  >
                    {notice.message}
                  </Typography>
                </View>
                <View style={styles.action}>
                  <Typography variation="label" style={{ color: colors.white }}>
                    {notice.action}
                  </Typography>
                  <ChevronRightIcon width={6} height={9} color={colors.white} />
                </View>
              </View>
            )}
          </Pressable>
        </>
      ) : null}
      <SafeAreaProvider initialMetrics={initialMetrics} style={styles.frame}>
        {children}
      </SafeAreaProvider>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    flex: 1,
    backgroundColor: colors.white,
  },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomLeftRadius: RADIUS,
    borderBottomRightRadius: RADIUS,
  },
  copy: {
    flex: 1,
    gap: 1,
  },
  action: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: colors.ink,
  },
});

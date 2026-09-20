import ReelsIconGlyph from "@/components/icons/ReelsIcon";
import { ReelsFeedScreen } from "@/components/reel-feed";
import { StudioPill } from "@/components/reel-studio";
import { Typography } from "@/components/ui/Typography";
import { alpha, colors } from "@/constants/tokens";
import { useIsClosetLayout } from "@/hooks/useIsClosetLayout";
import { FeatureFlags, useFeatureFlag } from "@/lib/feature-flags";
import { reelFeedCopy } from "@/lib/reel-copy";
import { LinearGradient } from "expo-linear-gradient";
import { useIsFocused, useLocalSearchParams, useRouter } from "expo-router";
import React from "react";
import { StatusBar, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

/**
 * The Reels tab (Flow 04). Store accounts in Seller view get the same feed
 * with their own wording and a way into the Reel studio. With the `reels`
 * flag off it stays the Flow 01 placeholder — the feature can ship dark and
 * switch on once the reels migrations have been applied.
 */
export default function ReelsScreen() {
  const reelsEnabled = useFeatureFlag(FeatureFlags.REELS);
  const isClosetLayout = useIsClosetLayout();
  const router = useRouter();
  // A tap on a reel elsewhere in the app lands here, on that reel, and keeps
  // scrolling into the endless feed from there.
  const { startId } = useLocalSearchParams<{ startId?: string }>();
  // Tab screens stay mounted, and the last-mounted <StatusBar> wins — render
  // the light style only while focused so it doesn't stick on the light tabs.
  const isFocused = useIsFocused();

  if (reelsEnabled) {
    return (
      <ReelsFeedScreen
        startId={startId}
        copy={reelFeedCopy(isClosetLayout)}
        headerRight={isClosetLayout ? undefined : <StudioPill onPress={() => router.push("/reel/studio" as never)} />}
      />
    );
  }

  return (
    <View style={styles.screen}>
      {isFocused && <StatusBar barStyle="light-content" />}
      <LinearGradient
        colors={[colors.inkLift, colors.inkDeep, colors.ink]}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.8, y: 1 }}
        style={styles.fill}
      >
        <SafeAreaView style={styles.centre}>
          <View style={styles.disc}>
            <ReelsIconGlyph width={28} height={28} color={colors.white} />
          </View>
          <Typography variation="h3" style={styles.title}>
            Reels are coming soon
          </Typography>
          <Typography variation="body-sm" style={styles.body}>
            Watch closets show off finds and tap straight through to buy.
          </Typography>
        </SafeAreaView>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.ink },
  fill: { flex: 1 },
  centre: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14 },
  disc: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: alpha(colors.white, 0.12),
  },
  title: { color: colors.white },
  body: { color: alpha(colors.white, 0.6), textAlign: "center", maxWidth: 260 },
});

import ReelsIconGlyph from "@/components/icons/ReelsIcon";
import { ReelsFeedScreen } from "@/components/reel-feed";
import { Typography } from "@/components/ui/Typography";
import { alpha, colors } from "@/constants/tokens";
import { FeatureFlags, useFeatureFlag } from "@/lib/feature-flags";
import { LinearGradient } from "expo-linear-gradient";
import { useIsFocused, useLocalSearchParams } from "expo-router";
import React from "react";
import { StatusBar, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

/**
 * The Reels tab (Flow 04). With the `reels` flag off it stays the Flow 01
 * placeholder — the feature can ship dark and switch on once
 * supabase/migrations/044_reels.sql has been applied.
 */
export default function ReelsScreen() {
  const reelsEnabled = useFeatureFlag(FeatureFlags.REELS);
  // A tap on a reel elsewhere in the app lands here, on that reel, and keeps
  // scrolling into the endless feed from there.
  const { startId } = useLocalSearchParams<{ startId?: string }>();
  // Tab screens stay mounted, and the last-mounted <StatusBar> wins — render
  // the light style only while focused so it doesn't stick on the light tabs.
  const isFocused = useIsFocused();

  if (reelsEnabled) return <ReelsFeedScreen startId={startId} />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.ink }}>
      {isFocused && <StatusBar barStyle="light-content" />}
      <LinearGradient
        colors={["#3A3A45", "#23232C", "#15151B"]}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.8, y: 1 }}
        style={{ flex: 1 }}
      >
        <SafeAreaView
          style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 14 }}
        >
          <View
            style={{
              width: 64,
              height: 64,
              borderRadius: 32,
              backgroundColor: alpha(colors.white, 0.12),
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <ReelsIconGlyph width={28} height={28} color={colors.white} />
          </View>
          <Typography variation="h3" style={{ color: colors.white }}>
            Reels are coming soon
          </Typography>
          <Typography
            variation="body-sm"
            style={{ color: alpha(colors.white, 0.6), textAlign: "center", maxWidth: 260 }}
          >
            Watch closets show off finds and tap straight through to buy.
          </Typography>
        </SafeAreaView>
      </LinearGradient>
    </View>
  );
}

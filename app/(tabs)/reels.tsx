import ReelsIconGlyph from "@/components/icons/ReelsIcon";
import { Typography } from "@/components/ui/Typography";
import { LinearGradient } from "expo-linear-gradient";
import { useIsFocused } from "expo-router";
import React from "react";
import { StatusBar, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { alpha, colors } from "@/constants/tokens";

/**
 * Full-bleed placeholder for the Reels tab (Flow 01 note 4). The bottom-tab
 * chrome + switch animation is what this pass builds — the vertical video
 * feed, product card and comments are a follow-up.
 */
export default function ReelsScreen() {
  // Tab screens stay mounted, and the last-mounted <StatusBar> wins — render
  // the light style only while focused so it doesn't stick on the light tabs.
  const isFocused = useIsFocused();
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

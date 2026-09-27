import { Typography } from "@/components/ui/Typography";
import { colors, fonts, radius } from "@/constants/tokens";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { FollowButtonProps } from "./FollowButton.types";

const HEIGHT = 36;

/**
 * Compact Follow (ink) / Following (outlined) toggle for store rows.
 * Styling lives on the inner View: NativeWind drops a Pressable style function.
 */
export function FollowButton({ following, followsYou = false, onPress, name }: FollowButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityState={{ selected: following }}
      accessibilityLabel={following ? `Unfollow ${name}` : followsYou ? `Follow ${name} back` : `Follow ${name}`}
    >
      {({ pressed }) => (
        <View style={[styles.button, following ? styles.following : styles.follow, pressed && styles.pressed]}>
          {/* label = 13/18 */}
          <Typography variation="label" style={[styles.text, following && styles.textFollowing]}>
            {following ? "Following" : followsYou ? "Follow back" : "Follow"}
          </Typography>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    height: HEIGHT,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  follow: {
    backgroundColor: colors.ink,
  },
  following: {
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
  },
  pressed: {
    opacity: 0.8,
  },
  text: {
    fontFamily: fonts.bold,
    color: colors.white,
  },
  textFollowing: {
    color: colors.ink,
  },
});

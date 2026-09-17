import { Typography } from "@/components/ui/Typography";
import { colors, fonts } from "@/constants/tokens";
import { Image } from "expo-image";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { ProfileAvatarProps } from "./ProfileAvatar.types";

const RING = 1.5;
const RIM = 3;

/**
 * Round profile photo with a white rim inside a hairline ring. Without a
 * photo it shows the name's first letter on tan.
 */
export function ProfileAvatar({ uri, name, size = 88 }: ProfileAvatarProps) {
  const initial = name.trim().charAt(0).toUpperCase() || "?";
  const photoSize = size - (RING + RIM) * 2;

  return (
    <View
      style={[styles.ring, { width: size, height: size, borderRadius: size / 2 }]}
      accessibilityRole="image"
      accessibilityLabel={`${name}'s profile photo`}
    >
      <View style={[styles.rim, { borderRadius: size / 2 }]}>
        <View style={[styles.photo, { width: photoSize, height: photoSize, borderRadius: photoSize / 2 }]}>
          {uri ? (
            <Image source={{ uri }} style={styles.fill} contentFit="cover" transition={150} />
          ) : (
            <View style={[styles.fill, styles.fallback]}>
              <Typography variation="h1" style={[styles.initial, { fontSize: size * 0.36, lineHeight: size * 0.44 }]}>
                {initial}
              </Typography>
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { padding: RING, backgroundColor: colors.lineStrong },
  rim: { flex: 1, padding: RIM, backgroundColor: colors.white },
  photo: { overflow: "hidden", backgroundColor: colors.canvasSunk },
  fill: { width: "100%", height: "100%" },
  fallback: { alignItems: "center", justifyContent: "center", backgroundColor: colors.tanWash },
  initial: { fontFamily: fonts.extrabold, color: colors.caramel },
});

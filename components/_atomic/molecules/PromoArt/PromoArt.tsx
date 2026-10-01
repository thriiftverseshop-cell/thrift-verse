import { CoinBadge } from "@/components/_atomic/atoms";
import { alpha, colors } from "@/constants/tokens";
import { Image } from "expo-image";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { PromoArtProps } from "./PromoArt.types";

const RAISED = `0 5px 14px ${alpha(colors.ink, 0.35)}`;

/** Decorative right-hand art for a PromoTicket: dashed ring, sparks, and photos or coins. */
export function PromoArt({ variant, imageUris = [] }: PromoArtProps) {
  return (
    <View style={styles.art} pointerEvents="none">
      <View style={styles.ring} />
      {variant === "polaroids" ? (
        <>
          <Polaroid uri={imageUris[0]} style={styles.polaroidBack} />
          <Polaroid uri={imageUris[1]} style={styles.polaroidFront} />
        </>
      ) : (
        <>
          <CoinBadge size={38} style={[styles.coin, styles.coinBack]} />
          <CoinBadge size={38} style={[styles.coin, styles.coinMiddle]} />
          <CoinBadge size={38} style={[styles.coin, styles.coinFront]} />
        </>
      )}
      <View style={[styles.spark, styles.sparkTop]} />
      <View style={[styles.spark, styles.sparkBottom]} />
    </View>
  );
}

function Polaroid({ uri, style }: { uri?: string; style: object }) {
  return (
    <View style={[styles.polaroid, style]}>
      <View style={styles.polaroidFrame}>
        {uri ? <Image source={{ uri }} style={styles.photo} contentFit="cover" /> : null}
      </View>
    </View>
  );
}

// Mock art × ~1.2 (74×76 block, 38×46 frames, 68 ring).
const styles = StyleSheet.create({
  art: { width: 90, height: 92, marginRight: 6 },
  ring: {
    position: "absolute",
    right: -5,
    top: 5,
    width: 82,
    height: 82,
    borderRadius: 41,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: alpha(colors.amber, 0.6),
  },
  polaroid: { position: "absolute", width: 46, height: 56, borderRadius: 11, boxShadow: RAISED },
  polaroidFrame: {
    flex: 1,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: alpha(colors.white, 0.85),
    backgroundColor: colors.tanWash,
    overflow: "hidden",
  },
  photo: { width: "100%", height: "100%" },
  polaroidBack: { right: 34, top: 10, transform: [{ rotate: "-8deg" }], zIndex: 2 },
  polaroidFront: { right: 5, top: 29, transform: [{ rotate: "7deg" }] },
  coin: { position: "absolute", borderWidth: 2, borderColor: alpha(colors.white, 0.85), boxShadow: RAISED },
  coinBack: { right: 36, top: 10 },
  coinMiddle: { right: 7, top: 24 },
  coinFront: { right: 31, top: 46 },
  spark: { position: "absolute", borderRadius: 3, backgroundColor: colors.amber },
  sparkTop: { width: 6, height: 6, right: 2, top: 2 },
  sparkBottom: { width: 5, height: 5, left: 0, bottom: 5, opacity: 0.6 },
});

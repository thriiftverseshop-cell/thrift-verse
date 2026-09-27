import { Typography } from "@/components/ui/Typography";
import { alpha, colors, fonts, radius, shadows, spacing } from "@/constants/tokens";
import { formatRupees } from "@/lib/format-currency";
import { soldLine, type SellerNoun } from "@/lib/reel-copy";
import { getProductImageUrl } from "@/lib/storage-helpers";
import type { ReelProduct } from "@/lib/types/reels";
import { Image } from "expo-image";
import React from "react";
import { Dimensions, Pressable, ScrollView, StyleSheet, View } from "react-native";
import type { ReelProductStripProps } from "./ReelProductStrip.types";

// Full width, with the same 14pt margin as the comment row below it. The rail
// sits above the card, not beside it, so nothing needs to be left clear.
const SIDE = 14;
const CARD_WIDTH = Dimensions.get("window").width - SIDE * 2;

/**
 * The white card that makes a reel a shop rather than a video (Flow 04 V1).
 *
 * Two or more items become a swipeable strip with the next card peeking, which
 * is the only honest way to say "there's more here" without a label. A sold
 * item flips to "Sold · someone was faster" and offers similar finds instead of
 * a dead product page — the page won't load a sold listing for anyone but its
 * owner, and the disappointment is worth catching (Flow 04, note 11).
 */
export function ReelProductStrip({ products, noun, onOpen, onSeeSimilar }: ReelProductStripProps) {
  if (products.length === 0) return null;

  return (
    <View pointerEvents="box-none">
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={CARD_WIDTH + 8}
        decelerationRate="fast"
        contentContainerStyle={styles.strip}
      >
        {products.map((product) => (
          <Card
            key={product.id}
            product={product}
            noun={noun}
            onPress={() =>
              product.availability === "available" ? onOpen(product) : onSeeSimilar(product)
            }
          />
        ))}
      </ScrollView>

      {products.length > 1 ? (
        <View style={styles.counter}>
          <Typography variation="caption" style={styles.counterText}>
            1 of {products.length}
          </Typography>
        </View>
      ) : null}
    </View>
  );
}

function Card({ product, noun, onPress }: { product: ReelProduct; noun: SellerNoun; onPress: () => void }) {
  const sold = product.availability === "sold";
  const unavailable = product.availability === "unavailable" || product.availability === "in_review";
  const action = sold || unavailable ? "See similar" : "View";

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={
        sold ? `${product.title}, sold. See similar` : `${product.title}, ${formatRupees(product.price)}. View`
      }
    >
      {({ pressed }) => (
        <View style={[styles.card, pressed && styles.pressed]}>
          <Image
            source={{ uri: product.coverImage ? getProductImageUrl(product.coverImage) : undefined }}
            style={[styles.thumb, (sold || unavailable) && styles.thumbSold]}
            contentFit="cover"
            transition={150}
          />
          <View style={styles.text}>
            <Typography variation="body-xs" style={styles.title} numberOfLines={1}>
              {product.title}
            </Typography>
            {sold ? (
              <Typography variation="caption" style={styles.soldLine}>
                {soldLine(noun)}
              </Typography>
            ) : unavailable ? (
              <Typography variation="caption" style={styles.soldLine}>
                Not available right now
              </Typography>
            ) : (
              <Typography variation="body-xs" style={styles.price}>
                {formatRupees(product.price)}
                {product.condition ? (
                  <Typography variation="caption" style={styles.condition}>
                    {` · ${product.condition}`}
                  </Typography>
                ) : null}
              </Typography>
            )}
          </View>
          <View style={[styles.action, (sold || unavailable) && styles.actionQuiet]}>
            <Typography
              variation="caption"
              style={[styles.actionText, (sold || unavailable) && styles.actionTextQuiet]}
            >
              {action}
            </Typography>
          </View>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  strip: { gap: 8, paddingHorizontal: SIDE },
  card: {
    width: CARD_WIDTH,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: colors.white,
    borderRadius: radius.img,
    padding: 9,
    boxShadow: shadows.L2,
  },
  pressed: { opacity: 0.9 },
  thumb: { width: 46, height: 46, borderRadius: 11, backgroundColor: colors.canvasSunk },
  thumbSold: { opacity: 0.55 },
  text: { flex: 1, minWidth: 0 },
  title: { fontFamily: fonts.semibold, color: colors.ink },
  price: { fontFamily: fonts.extrabold, color: colors.ink },
  condition: { color: colors.inkFaint, fontFamily: fonts.medium },
  soldLine: { color: colors.inkFaint, fontFamily: fonts.bold },
  action: {
    height: 32,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  actionQuiet: {
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: alpha(colors.caramel, 0.35),
  },
  actionText: { color: colors.white, fontFamily: fonts.bold },
  actionTextQuiet: { color: colors.caramel },
  counter: {
    position: "absolute",
    right: SIDE + 8,
    top: -22,
    backgroundColor: alpha(colors.ink, 0.45),
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  counterText: { color: colors.white, fontFamily: fonts.extrabold },
});

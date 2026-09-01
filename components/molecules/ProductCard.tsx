import { AddPhotoIcon, ArrowUpRightIcon } from "@/components/icons";
import { Typography } from "@/components/ui/Typography";
import {
  formatProductPrice,
  getDiscountPercent,
  getOriginalPrice,
} from "@/lib/product-price";
import { getProductImageUrl } from "@/lib/storage-helpers";
import { ProductWithStore } from "@/lib/types/database";
import { useRouter } from "expo-router";
import { Image } from "expo-image";
import React from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { alpha, colors } from "@/constants/tokens";

interface ProductCardProps {
  product: ProductWithStore;
  variant?: "elevated" | "grid";
  aspectRatio?: number;
  onPress?: () => void;
}

function ProductCardBase({
  product,
  variant = "grid",
  aspectRatio = 4 / 5,
  onPress,
}: ProductCardProps) {
  const router = useRouter();
  const imageUrl = product.cover_image
    ? getProductImageUrl(product.cover_image)
    : null;
  const isSoldOut = product.availability_count === 0;
  const currency = product.store?.currency ?? "NPR";
  const storeHandle = product.store?.store_username;

  // Seller-declared original price (structured `details` field) — only present
  // when it is higher than what the item is listed at.
  const originalPrice = getOriginalPrice(product.details, product.price);
  const discountPercent = originalPrice
    ? getDiscountPercent(originalPrice, product.price)
    : 0;

  const handlePress = () => {
    if (onPress) return onPress();
    router.push(`/product/${product.id}` as any);
  };

  if (variant === "elevated") {
    return (
      <TouchableOpacity
        onPress={handlePress}
        activeOpacity={0.9}
        style={{
          opacity: isSoldOut ? 0.75 : 1,
          borderRadius: 16,
          backgroundColor: colors.white,
          shadowColor: colors.ink,
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.08,
          shadowRadius: 6,
          elevation: 3,
          marginBottom: 12,
        }}
      >
        {/* Image */}
        <View
          className="w-full overflow-hidden rounded-t-2xl"
          style={{ height: 180, opacity: isSoldOut ? 0.5 : 1 }}
        >
          {imageUrl ? (
            <Image
              source={{ uri: imageUrl }}
              // Reset view content on list recycling so a previous product's
              // image never lingers/stacks behind the new one.
              recyclingKey={imageUrl}
              style={{ width: "100%", height: "100%" }}
              contentFit="cover"
              cachePolicy="memory-disk"
              transition={150}
            />
          ) : (
            <View className="flex-1 items-center justify-center bg-gray-100">
              <AddPhotoIcon width={40} height={40} color={colors.lineStrong} />
            </View>
          )}
          {isSoldOut && (
            <View className="absolute inset-0 bg-ink/30 items-center justify-center">
              <View className="bg-red-600 px-3 py-1 rounded-md">
                <Typography
                  variation="caption"
                  style={{ color: colors.white, fontWeight: "700" }}
                >
                  Sold Out
                </Typography>
              </View>
            </View>
          )}
        </View>

        {/* Info */}
        <View className="px-3 py-3">
          <Typography
            variation="body-sm"
            numberOfLines={1}
            style={{
              color: isSoldOut ? colors.inkFaint : colors.ink,
              fontWeight: "600",
              marginBottom: 6,
            }}
          >
            {product.title}
          </Typography>
          <View className="flex-row justify-between items-center">
            {/* flex-1 so the prices wrap instead of pushing the arrow off-card */}
            <View style={[styles.priceBlock, { flex: 1, marginRight: 6 }]}>
              {/* Original price, struck through, before the live price */}
              {originalPrice !== null && (
                <Typography
                  variation="caption"
                  style={[
                    styles.originalPrice,
                    isSoldOut && { color: colors.lineStrong },
                  ]}
                >
                  {formatProductPrice(originalPrice, currency)}
                </Typography>
              )}

              <Typography
                variation="body"
                style={{
                  color: isSoldOut ? colors.inkFaint : colors.error,
                  fontWeight: "700",
                }}
              >
                {formatProductPrice(product.price, currency)}
              </Typography>

              {discountPercent > 0 && !isSoldOut && (
                <View style={styles.discountBadge}>
                  <Typography variation="caption" style={styles.discountText}>
                    -{discountPercent}%
                  </Typography>
                </View>
              )}
            </View>
            <View className="w-8 h-8 rounded-full bg-gray-100 items-center justify-center">
              <ArrowUpRightIcon
                width={16}
                height={16}
                color={isSoldOut ? colors.inkFaint : colors.ink}
              />
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  // grid variant — styled with explicit inline styles (no NativeWind) so the
  // image is guaranteed to clip and reset, never stacking recycled images.
  return (
    <TouchableOpacity
      onPress={handlePress}
      activeOpacity={0.9}
      style={styles.gridRoot}
    >
      {/* Image */}
      <View style={[styles.gridImageWrap, { aspectRatio }]}>
        {imageUrl ? (
          <Image
            source={{ uri: imageUrl }}
            // recyclingKey resets the view when this cell is reused for a
            // different product, so a previous image can never linger behind.
            recyclingKey={imageUrl}
            style={styles.gridImage}
            contentFit="cover"
            cachePolicy="memory-disk"
          />
        ) : (
          <View style={styles.gridPlaceholder}>
            <AddPhotoIcon width={36} height={36} color={colors.lineStrong} />
          </View>
        )}
        {isSoldOut && (
          <View style={styles.soldOutOverlay}>
            <View style={styles.soldOutBadge}>
              <Typography
                variation="caption"
                style={{ color: colors.white, fontWeight: "700" }}
              >
                Sold Out
              </Typography>
            </View>
          </View>
        )}
      </View>

      {/* Info */}
      <View style={styles.gridInfo}>
        <Typography
          variation="body-sm"
          numberOfLines={1}
          style={{ color: colors.ink, fontWeight: "700" }}
        >
          {product.title}
        </Typography>
        {storeHandle && (
          <Typography
            variation="body-xs"
            style={{ color: colors.amber, fontWeight: "600" }}
          >
            @{storeHandle}
          </Typography>
        )}
        <View style={[styles.priceBlock, { marginTop: 2 }]}>
          {/* Original price, struck through, before the live price */}
          {originalPrice !== null && (
            <Typography
              variation="caption"
              style={[styles.originalPrice, isSoldOut && { color: colors.lineStrong }]}
            >
              {formatProductPrice(originalPrice, currency)}
            </Typography>
          )}

          <Typography
            variation="body"
            numberOfLines={1}
            style={{
              color: isSoldOut ? colors.inkFaint : colors.ink,
              fontWeight: "800",
            }}
          >
            {formatProductPrice(product.price, currency)}
          </Typography>

          {discountPercent > 0 && !isSoldOut && (
            <View style={styles.discountBadge}>
              <Typography variation="caption" style={styles.discountText}>
                -{discountPercent}%
              </Typography>
            </View>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  gridRoot: {
    flex: 1,
  },
  gridImageWrap: {
    width: "100%",
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: colors.line,
  },
  gridImage: {
    width: "100%",
    height: "100%",
  },
  gridPlaceholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  soldOutOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: alpha(colors.ink, 0.3),
    alignItems: "center",
    justifyContent: "center",
  },
  soldOutBadge: {
    backgroundColor: colors.error,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 6,
  },
  gridInfo: {
    paddingTop: 8,
    paddingHorizontal: 2,
  },
  // Prices wrap rather than squeeze: on narrow cards the struck-through
  // original drops onto its own line above the live price.
  priceBlock: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "baseline",
    columnGap: 6,
    rowGap: 2,
  },
  originalPrice: {
    fontSize: 11,
    lineHeight: 16,
    color: colors.inkFaint,
    fontWeight: "500",
    textDecorationLine: "line-through",
  },
  discountBadge: {
    backgroundColor: colors.errorFill,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 999,
  },
  discountText: {
    fontSize: 9,
    lineHeight: 14,
    color: colors.error,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
});

const ProductCard = React.memo(ProductCardBase);

export default ProductCard;

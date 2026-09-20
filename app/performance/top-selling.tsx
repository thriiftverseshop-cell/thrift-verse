import { CustomHeader } from "@/components/navigation/CustomHeader";
import { TopSellingItem } from "@/components/performance/TopSellingItems";
import { Typography } from "@/components/ui/Typography";
import { Stack, useLocalSearchParams } from "expo-router";
import React, { useMemo } from "react";
import { Image, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ChartBarFillIcon, CubeBoxIcon, FlameFillIcon } from "@/components/icons";
import { alpha, colors } from "@/constants/tokens";

// Gold / silver / bronze must stay distinguishable from each other AND from
// the plain badge every rank below them gets.
const rankColors: Record<number, { bg: string; text: string }> = {
  0: { bg: colors.warningFill, text: colors.warningText }, // gold
  1: { bg: colors.canvasSunk, text: colors.ink }, // silver
  2: { bg: colors.tanWash, text: colors.caramel }, // bronze
};
const DEFAULT_RANK = { bg: colors.line, text: colors.inkSoft };

const ItemRow = ({
  item,
  index,
}: {
  item: TopSellingItem;
  index: number;
}) => {
  const rankStyle = rankColors[index] ?? DEFAULT_RANK;

  return (
    <View className="flex-row items-center gap-3 py-3 border-b border-brand-beige/30 last:border-b-0">
      {/* Rank */}
      <View
        style={{ backgroundColor: rankStyle.bg }}
        className="w-7 h-7 rounded-full items-center justify-center flex-shrink-0"
      >
        <Typography
          variation="label"
          style={{ fontSize: 11, fontWeight: "700", color: rankStyle.text }}
        >
          #{index + 1}
        </Typography>
      </View>

      {/* Thumbnail */}
      {item.coverImage ? (
        <Image
          source={{ uri: item.coverImage }}
          resizeMode="cover"
          style={{ width: 44, height: 44, borderRadius: 10, flexShrink: 0 }}
        />
      ) : (
        <View
          className="items-center justify-center bg-brand-beige/30"
          style={{ width: 44, height: 44, borderRadius: 10, flexShrink: 0 }}
        >
          <CubeBoxIcon width={20} height={20} color={colors.ink} style={{ opacity: 0.25 }} />
        </View>
      )}

      {/* Title */}
      <Typography
        variation="label"
        className="flex-1 text-xs font-sans-semibold text-brand-espresso"
        numberOfLines={2}
      >
        {item.title}
      </Typography>

      {/* Order count */}
      <View className="items-end flex-shrink-0">
        <Typography
          variation="h5"
          className="text-sm font-bold text-brand-espresso"
        >
          {item.totalQuantity}
        </Typography>
        <Typography
          variation="caption"
          className="text-xs text-brand-espresso/40"
        >
          {item.totalQuantity === 1 ? "order" : "orders"}
        </Typography>
      </View>
    </View>
  );
};

export default function TopSellingScreen() {
  const { items: itemsParam } = useLocalSearchParams<{ items: string }>();

  const items = useMemo<TopSellingItem[]>(() => {
    if (!itemsParam) return [];
    try {
      return JSON.parse(itemsParam);
    } catch {
      return [];
    }
  }, [itemsParam]);

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: colors.canvas }}
      edges={["top"]}
    >
      <Stack.Screen options={{ headerShown: false }} />
      <CustomHeader title="All Selling Items" showBackButton />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 16, paddingBottom: 48 }}
      >
        {/* Summary pill */}
        <View className="flex-row items-center gap-2 mb-4">
          <View className="w-6 h-6 bg-orange-100 rounded-lg items-center justify-center">
            <FlameFillIcon width={14} height={14} color={colors.warning} />
          </View>
          <Typography
            variation="body-sm"
            className="text-xs text-brand-espresso/60"
          >
            {items.length} {items.length === 1 ? "product" : "products"} sorted
            by orders
          </Typography>
        </View>

        {/* List card */}
        <View className="bg-white rounded-xl border border-brand-beige/40 shadow-sm px-4 pt-1 pb-1">
          {items.map((item, index) => (
            <ItemRow key={item.id} item={item} index={index} />
          ))}

          {items.length === 0 && (
            <View className="py-12 items-center gap-3">
              <ChartBarFillIcon width={32} height={32} color={alpha(colors.ink, 0.2)} />
              <Typography
                variation="body-sm"
                className="text-sm text-brand-espresso/40 text-center"
              >
                No items to display
              </Typography>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

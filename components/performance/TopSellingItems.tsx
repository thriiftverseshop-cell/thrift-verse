import { Typography } from "@/components/ui/Typography";
import { useRouter } from "expo-router";
import React from "react";
import { Image, Pressable, View } from "react-native";
import { ChevronRightIcon, CubeBoxIcon } from "@/components/icons";
import { alpha, colors } from "@/constants/tokens";

const SECONDARY = colors.amber;

export interface TopSellingItem {
  id: string;
  title: string;
  totalQuantity: number;
  totalEarnings: number;
  coverImage?: string;
}

interface TopSellingItemsProps {
  items: TopSellingItem[];
  currencySymbol?: string;
  previewCount?: number;
}

// Gold / silver / bronze — must stay distinguishable from each other.
const RANK_COLORS: Record<number, { bg: string; text: string }> = {
  0: { bg: colors.warningFill, text: colors.warningText }, // gold
  1: { bg: colors.canvasSunk, text: colors.ink }, // silver
  2: { bg: colors.tanWash, text: colors.caramel }, // bronze
};
const DEFAULT_RANK_COLOR = { bg: colors.line, text: colors.inkSoft };

export function TopSellingItems({
  items,
  currencySymbol = "Rs. ",
  previewCount = 5,
}: TopSellingItemsProps) {
  const router = useRouter();

  const sorted = [...items].sort((a, b) => b.totalQuantity - a.totalQuantity);
  const preview = sorted.slice(0, previewCount);
  const hasMore = sorted.length > previewCount;
  const maxQty = Math.max(...sorted.map((i) => i.totalQuantity), 1);

  return (
    <View>
      {/* Section label — matches DailyPerformanceList */}
      <Typography
        variation="caption"
        style={{
          fontSize: 11,
          fontWeight: "700",
          color: alpha(colors.ink, 0.4),
          textTransform: "uppercase",
          letterSpacing: 1.2,
          marginBottom: 10,
          paddingHorizontal: 2,
        }}
      >
        Top Selling Items
      </Typography>

      {sorted.length === 0 ? (
        /* ── Empty state ── */
        <View
          style={{
            backgroundColor: colors.white,
            borderRadius: 16,
            paddingVertical: 36,
            paddingHorizontal: 24,
            alignItems: "center",
            borderWidth: 1,
            borderColor: alpha(colors.ink, 0.05),
            shadowColor: colors.ink,
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.04,
            shadowRadius: 8,
            elevation: 2,
          }}
        >
          <View
            style={{
              width: 52,
              height: 52,
              borderRadius: 14,
              backgroundColor: `${SECONDARY}18`,
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 12,
            }}
          >
            <CubeBoxIcon width={24} height={24} color={SECONDARY} />
          </View>
          <Typography
            variation="body"
            style={{
              fontSize: 14,
              fontWeight: "600",
              color: colors.ink,
              textAlign: "center",
              marginBottom: 4,
            }}
          >
            No completed sales yet
          </Typography>
          <Typography
            variation="caption"
            style={{
              fontSize: 12,
              color: alpha(colors.ink, 0.45),
              textAlign: "center",
              lineHeight: 18,
            }}
          >
            Products will appear here once{"\n"}an order is marked completed
          </Typography>
        </View>
      ) : (
        <>
          {/* Card */}
          <View
            style={{
              backgroundColor: colors.white,
              borderRadius: 16,
              overflow: "hidden",
              shadowColor: colors.ink,
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.05,
              shadowRadius: 8,
              elevation: 2,
              borderWidth: 1,
              borderColor: alpha(colors.ink, 0.05),
            }}
          >
            {preview.map((item, index) => {
              const rank = RANK_COLORS[index] ?? DEFAULT_RANK_COLOR;
              const barWidth = (item.totalQuantity / maxQty) * 100;
              const isTop = index === 0;

              return (
                <View key={item.id}>
                  <View style={{ paddingHorizontal: 16, paddingVertical: 14 }}>
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 10,
                        marginBottom: 10,
                      }}
                    >
                      {/* Rank badge */}
                      <View
                        style={{
                          width: 26,
                          height: 26,
                          borderRadius: 13,
                          backgroundColor: rank.bg,
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        <Typography
                          variation="label"
                          style={{
                            fontSize: 10,
                            fontWeight: "700",
                            color: rank.text,
                          }}
                        >
                          #{index + 1}
                        </Typography>
                      </View>

                      {/* Thumbnail */}
                      {item.coverImage ? (
                        <Image
                          source={{ uri: item.coverImage }}
                          resizeMode="cover"
                          style={{
                            width: 42,
                            height: 42,
                            borderRadius: 10,
                            flexShrink: 0,
                          }}
                        />
                      ) : (
                        <View
                          style={{
                            width: 42,
                            height: 42,
                            borderRadius: 10,
                            backgroundColor: `${SECONDARY}18`,
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0,
                          }}
                        >
                          <CubeBoxIcon width={18} height={18} color={SECONDARY} style={{ opacity: 0.7 }} />
                        </View>
                      )}

                      {/* Title */}
                      <Typography
                        variation="body"
                        numberOfLines={2}
                        style={{
                          flex: 1,
                          fontSize: 14,
                          fontWeight: "600",
                          color: isTop ? colors.ink : alpha(colors.ink, 0.75),
                        }}
                      >
                        {item.title}
                      </Typography>

                      {/* Right: order count + earnings */}
                      <View style={{ alignItems: "flex-end", flexShrink: 0 }}>
                        <Typography
                          variation="body"
                          style={{
                            fontSize: 14,
                            fontWeight: "700",
                            color: isTop ? SECONDARY : colors.ink,
                          }}
                        >
                          {item.totalQuantity}{" "}
                          <Typography
                            variation="caption"
                            style={{
                              fontSize: 11,
                              fontWeight: "400",
                              color: alpha(colors.ink, 0.4),
                            }}
                          >
                            {item.totalQuantity === 1 ? "order" : "orders"}
                          </Typography>
                        </Typography>
                        <Typography
                          variation="caption"
                          style={{
                            fontSize: 12,
                            fontWeight: "600",
                            color: colors.success,
                            marginTop: 2,
                          }}
                        >
                          {currencySymbol}
                          {item.totalEarnings.toLocaleString("en-IN")}
                        </Typography>
                      </View>
                    </View>

                    {/* Progress bar */}
                    <View
                      style={{
                        height: 4,
                        backgroundColor: alpha(colors.ink, 0.06),
                        borderRadius: 4,
                        overflow: "hidden",
                      }}
                    >
                      <View
                        style={{
                          height: "100%",
                          width: `${barWidth}%`,
                          backgroundColor: isTop ? SECONDARY : `${SECONDARY}55`,
                          borderRadius: 4,
                        }}
                      />
                    </View>
                  </View>

                  {index < preview.length - 1 && (
                    <View
                      style={{
                        height: 1,
                        backgroundColor: alpha(colors.ink, 0.06),
                        marginHorizontal: 16,
                      }}
                    />
                  )}
                </View>
              );
            })}
          </View>

          {/* View All button */}
          {hasMore && (
            <Pressable
              onPress={() =>
                router.push({
                  pathname: "/performance/top-selling",
                  params: { items: JSON.stringify(sorted) },
                })
              }
              style={({ pressed }) => ({
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                marginTop: 8,
                paddingVertical: 13,
                backgroundColor: colors.white,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: alpha(colors.ink, 0.08),
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <Typography
                variation="body"
                style={{ fontSize: 14, fontWeight: "600", color: SECONDARY }}
              >
                View All {sorted.length} Items
              </Typography>
              <ChevronRightIcon width={13} height={13} color={SECONDARY} />
            </Pressable>
          )}
        </>
      )}
    </View>
  );
}

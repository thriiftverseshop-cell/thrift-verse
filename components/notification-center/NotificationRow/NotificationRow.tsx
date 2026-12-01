import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { alpha, colors, fonts, iconSizes, radius, spacing } from "@/constants/tokens";
import {
  notificationAge,
  notificationAmount,
  notificationLook,
  notificationProduct,
  type NotificationTone,
} from "@/lib/notification-feed";
import { getProductImageUrl } from "@/lib/storage-helpers";
import { Image } from "expo-image";
import React, { useRef } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Swipeable, {
  type SwipeableMethods,
} from "react-native-gesture-handler/ReanimatedSwipeable";
import Animated, {
  Extrapolation,
  interpolate,
  type SharedValue,
  useAnimatedStyle,
} from "react-native-reanimated";
import type { NotificationRowProps } from "./NotificationRow.types";

const DISC = 44;
const BADGE = 20;
const DELETE_WIDTH = 92;

const TONE: Record<NotificationTone, { disc: string; icon: string }> = {
  neutral: { disc: colors.canvasSunk, icon: colors.inkSoft },
  good: { disc: colors.successFill, icon: colors.successText },
  bad: { disc: colors.errorFill, icon: colors.error },
  money: { disc: alpha(colors.amber, 0.18), icon: colors.caramel },
};

/**
 * One notification (Flow 01): a toned disc for what happened — or, when it's
 * about a listing (offers), the listing's photo with that disc as a badge and
 * its name under the title — the line itself, and how long ago. Unread sits on the canvas wash with an amber dot; read
 * drops back to white and softer type. Swipe left to delete, long-press for
 * the rest.
 */
export function NotificationRow({ item, onPress, onLongPress, onDelete, onSwipeOpen }: NotificationRowProps) {
  const swipeRef = useRef<SwipeableMethods>(null);
  const look = notificationLook(item.type);
  const tone = TONE[look.tone];
  const amount = notificationAmount(item);
  const product = notificationProduct(item);
  const unread = !item.is_read;

  const deleteAction = (_progress: SharedValue<number>, drag: SharedValue<number>) => (
    <DeleteAction
      drag={drag}
      onPress={() => {
        swipeRef.current?.close();
        onDelete(item.id);
      }}
    />
  );

  return (
    <Swipeable
      ref={swipeRef}
      renderRightActions={deleteAction}
      rightThreshold={80}
      friction={2}
      overshootRight={false}
      onSwipeableOpen={() => {
        if (swipeRef.current) onSwipeOpen(swipeRef.current);
      }}
    >
      <Pressable
        onPress={() => {
          swipeRef.current?.close();
          onPress(item);
        }}
        onLongPress={() => onLongPress(item)}
        delayLongPress={400}
        accessibilityRole="button"
        accessibilityLabel={`${unread ? "Unread. " : ""}${item.title}. ${item.body}. ${notificationAge(item)} ago`}
      >
        {({ pressed }) => (
          <View style={[styles.row, unread && styles.rowUnread, pressed && styles.pressed]}>
            {product?.image ? (
              // The listing's photo, with what happened as a small badge on it.
              <View style={styles.thumbWrap}>
                <Image source={{ uri: getProductImageUrl(product.image) }} style={styles.thumb} contentFit="cover" />
                <View style={[styles.badge, { backgroundColor: tone.disc }]}>
                  <LineIcon name={look.icon} size={12} color={tone.icon} strokeWidth={2.2} />
                </View>
              </View>
            ) : (
              <View style={[styles.disc, { backgroundColor: tone.disc }]}>
                <LineIcon name={look.icon} size={iconSizes.md} color={tone.icon} strokeWidth={1.8} />
              </View>
            )}

            <View style={styles.text}>
              <View style={styles.titleRow}>
                {/* label = 13/18 · caption = 12/16 */}
                <Typography
                  variation="label"
                  style={[styles.title, unread ? styles.titleUnread : styles.titleRead]}
                  numberOfLines={2}
                >
                  {item.title}
                </Typography>
                <Typography variation="caption" style={styles.age}>
                  {notificationAge(item)}
                </Typography>
                {unread ? <View style={styles.dot} /> : null}
              </View>

              {product ? (
                <Typography variation="caption" style={styles.product} numberOfLines={1}>
                  {product.title}
                </Typography>
              ) : null}

              <Typography variation="caption" style={styles.body} numberOfLines={2}>
                {item.body}
              </Typography>

              {amount ? (
                <View style={styles.amount}>
                  <Typography variation="caption" style={styles.amountText}>
                    {amount}
                  </Typography>
                </View>
              ) : null}
            </View>
          </View>
        )}
      </Pressable>
    </Swipeable>
  );
}

function DeleteAction({ drag, onPress }: { drag: SharedValue<number>; onPress: () => void }) {
  // The panel stays pinned to the edge as the row slides off it.
  const pinned = useAnimatedStyle(() => ({
    transform: [
      {
        translateX: interpolate(drag.value, [-DELETE_WIDTH, 0], [0, DELETE_WIDTH], Extrapolation.CLAMP),
      },
    ],
  }));
  return (
    <Animated.View style={pinned}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel="Delete notification"
        style={styles.delete}
      >
        <LineIcon name="trash" size={iconSizes.md} color={colors.white} strokeWidth={1.8} />
        <Typography variation="caption" style={styles.deleteLabel}>
          Delete
        </Typography>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: spacing.gutter,
    paddingVertical: 14,
    backgroundColor: colors.white,
  },
  rowUnread: { backgroundColor: colors.canvas },
  pressed: { backgroundColor: colors.canvasSunk },
  disc: { width: DISC, height: DISC, borderRadius: DISC / 2, alignItems: "center", justifyContent: "center" },
  thumbWrap: { width: DISC, height: DISC },
  thumb: { width: DISC, height: DISC, borderRadius: 12, backgroundColor: colors.canvasSunk },
  badge: {
    position: "absolute",
    right: -4,
    bottom: -4,
    width: BADGE,
    height: BADGE,
    borderRadius: BADGE / 2,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: colors.white,
  },
  product: { fontFamily: fonts.bold, color: colors.ink },
  text: { flex: 1, minWidth: 0, gap: 2 },
  titleRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  title: { flex: 1 },
  titleUnread: { fontFamily: fonts.extrabold, color: colors.ink },
  titleRead: { fontFamily: fonts.semibold, color: colors.inkSoft },
  age: { color: colors.inkFaint, marginTop: 1 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.amber, marginTop: 5 },
  body: { color: colors.inkFaint, lineHeight: 17 },
  amount: {
    alignSelf: "flex-start",
    marginTop: 6,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
  },
  amountText: { fontFamily: fonts.extrabold, color: colors.caramel, fontVariant: ["tabular-nums"] },
  delete: {
    width: DELETE_WIDTH,
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    backgroundColor: colors.error,
  },
  deleteLabel: { color: colors.white, fontFamily: fonts.bold },
});

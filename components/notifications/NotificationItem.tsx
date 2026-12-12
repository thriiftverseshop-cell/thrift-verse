import {
  BagIcon,
  BellFillIcon,
  CashIcon,
  CheckmarkSealFillIcon,
  CreditCardFillIcon,
  RefundIcon,
  SearchIcon,
  WarningFillIcon,
  XCircleFillIcon,
  TrashIcon,
  UserIcon,
} from "@/components/icons";
import { Typography } from "@/components/ui/Typography";
import { AppNotification, NotificationType } from "@/lib/types/database";
import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
import React, { useRef } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import Swipeable, {
  type SwipeableMethods,
} from "react-native-gesture-handler/ReanimatedSwipeable";
import Animated, {
  Extrapolation,
  interpolate,
  type SharedValue,
  useAnimatedStyle,
} from "react-native-reanimated";
import { colors } from "@/constants/tokens";

dayjs.extend(relativeTime);

const ICON_MAP: Record<
  NotificationType,
  { color: string; bg: string; icon: React.ReactNode }
> = {
  new_order: {
    color: colors.success,
    bg: colors.successFill,
    icon: <BagIcon width={20} height={20} color={colors.success} />,
  },
  order_cancelled: {
    color: colors.error,
    bg: colors.errorFill,
    icon: <XCircleFillIcon width={20} height={20} color={colors.error} />,
  },
  order_refunded: {
    color: colors.refund,
    bg: colors.refundFill,
    icon: <RefundIcon width={20} height={20} color={colors.refund} />,
  },
  refund_requested: {
    color: colors.warning,
    bg: colors.warningFill,
    icon: <RefundIcon width={20} height={20} color={colors.warning} />,
  },
  product_approved: {
    color: colors.successText,
    bg: colors.successFill,
    icon: <CheckmarkSealFillIcon width={20} height={20} color={colors.successText} />,
  },
  product_rejected: {
    color: colors.error,
    bg: colors.errorFill,
    icon: <WarningFillIcon width={20} height={20} color={colors.error} />,
  },
  product_comment_added: {
    color: colors.inkSoft,
    bg: colors.canvasSunk,
    icon: <BellFillIcon width={20} height={20} color={colors.inkSoft} />,
  },
  reel_live: {
    color: colors.success,
    bg: colors.successFill,
    icon: <CheckmarkSealFillIcon width={20} height={20} color={colors.success} />,
  },
  reel_removed: {
    color: colors.error,
    bg: colors.errorFill,
    icon: <XCircleFillIcon width={20} height={20} color={colors.error} />,
  },
  // A question on your reel reads like a product comment — same voice, same weight.
  reel_comment_added: {
    color: colors.inkSoft,
    bg: colors.canvasSunk,
    icon: <BellFillIcon width={20} height={20} color={colors.inkSoft} />,
  },
  new_follower: {
    color: colors.success,
    bg: colors.successFill,
    icon: <UserIcon width={20} height={20} color={colors.success} />,
  },
  payment_approved: {
    color: colors.info,
    bg: colors.infoFill,
    icon: <CreditCardFillIcon width={20} height={20} color={colors.info} />,
  },
  payment_rejected: {
    color: colors.error,
    bg: colors.errorFill,
    icon: <XCircleFillIcon width={20} height={20} color={colors.error} />,
  },
  payment_released: {
    color: colors.success,
    bg: colors.successFill,
    icon: <CashIcon width={20} height={20} color={colors.success} />,
  },
  store_verification_approved: {
    color: colors.successText,
    bg: colors.successFill,
    icon: <CheckmarkSealFillIcon width={20} height={20} color={colors.successText} />,
  },
  store_verification_rejected: {
    color: colors.error,
    bg: colors.errorFill,
    icon: <WarningFillIcon width={20} height={20} color={colors.error} />,
  },
  influencer_approved: {
    color: colors.successText,
    bg: colors.successFill,
    icon: <CheckmarkSealFillIcon width={20} height={20} color={colors.successText} />,
  },
  influencer_rejected: {
    color: colors.error,
    bg: colors.errorFill,
    icon: <WarningFillIcon width={20} height={20} color={colors.error} />,
  },
  influencer_revoked: {
    color: colors.error,
    bg: colors.errorFill,
    icon: <WarningFillIcon width={20} height={20} color={colors.error} />,
  },
  admin_announcement: {
    color: colors.inkSoft,
    bg: colors.canvasSunk,
    icon: <BellFillIcon width={20} height={20} color={colors.inkSoft} />,
  },
  // Make an offer.
  price_offer_received: {
    color: colors.info,
    bg: colors.infoFill,
    icon: <BellFillIcon width={20} height={20} color={colors.info} />,
  },
  price_offer_countered: {
    color: colors.info,
    bg: colors.infoFill,
    icon: <BellFillIcon width={20} height={20} color={colors.info} />,
  },
  price_offer_accepted: {
    color: colors.successText,
    bg: colors.successFill,
    icon: <CheckmarkSealFillIcon width={20} height={20} color={colors.successText} />,
  },
  price_offer_rejected: {
    color: colors.error,
    bg: colors.errorFill,
    icon: <XCircleFillIcon width={20} height={20} color={colors.error} />,
  },
  price_offer_expired: {
    color: colors.inkSoft,
    bg: colors.canvasSunk,
    icon: <BellFillIcon width={20} height={20} color={colors.inkSoft} />,
  },
  price_offer_closed: {
    color: colors.inkSoft,
    bg: colors.canvasSunk,
    icon: <BellFillIcon width={20} height={20} color={colors.inkSoft} />,
  },
  price_offer_purchased: {
    color: colors.success,
    bg: colors.successFill,
    icon: <BagIcon width={20} height={20} color={colors.success} />,
  },
  buyer_request: {
    color: colors.success,
    bg: colors.successFill,
    icon: <SearchIcon width={20} height={20} color={colors.success} />,
  },
};

const DEFAULT_ICON = {
  color: colors.inkSoft,
  bg: colors.canvasSunk,
  icon: <BellFillIcon width={20} height={20} color={colors.inkSoft} />,
};

interface Props {
  item: AppNotification;
  onPress: (item: AppNotification) => void;
  onDelete: (id: string) => void;
  onLongPress: (item: AppNotification) => void;
  onSwipeOpen: (ref: SwipeableMethods) => void;
}

function DeleteAction({
  drag,
  onPress,
}: {
  drag: SharedValue<number>;
  onPress: () => void;
}) {
  const pinned = useAnimatedStyle(() => ({
    transform: [
      { translateX: interpolate(drag.value, [-96, 0], [0, 96], Extrapolation.CLAMP) },
    ],
  }));

  return (
    <Animated.View style={pinned}>
      <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.85}
        className="w-28 h-full items-center justify-center gap-1"
        style={{ backgroundColor: colors.error }}
      >
        <TrashIcon width={20} height={20} color={colors.white} />
        <Text style={{ color: colors.white, fontSize: 12, fontWeight: "600" }}>
          Delete
        </Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

export function NotificationItem({
  item,
  onPress,
  onDelete,
  onLongPress,
  onSwipeOpen,
}: Props) {
  const swipeableRef = useRef<SwipeableMethods>(null);
  const iconConfig = ICON_MAP[item.type as NotificationType] ?? DEFAULT_ICON;
  const timeAgo = dayjs(item.created_at).fromNow();
  const amount = item.data?.amount
    ? `Rs.${Number(item.data.amount).toLocaleString()}`
    : null;

  const handleDelete = () => {
    swipeableRef.current?.close();
    onDelete(item.id);
  };

  const renderDeleteAction = (
    _progress: SharedValue<number>,
    drag: SharedValue<number>,
  ) => <DeleteAction drag={drag} onPress={handleDelete} />;

  return (
    <Swipeable
      ref={swipeableRef}
      renderRightActions={renderDeleteAction}
      rightThreshold={80}
      friction={2}
      overshootRight={false}
      onSwipeableOpen={() => {
        if (swipeableRef.current) onSwipeOpen(swipeableRef.current);
      }}
    >
      <TouchableOpacity
        onPress={() => {
          if (swipeableRef.current) swipeableRef.current.close();
          onPress(item);
        }}
        onLongPress={() => onLongPress(item)}
        delayLongPress={400}
        activeOpacity={0.7}
        className="flex-row px-4 py-4"
        style={{
          backgroundColor: item.is_read ? colors.white : colors.warningSurface,
        }}
      >
        {/* Icon bubble + unread dot */}
        <View className="relative mr-3">
          <View
            className="w-11 h-11 rounded-full items-center justify-center"
            style={{ backgroundColor: iconConfig.bg }}
          >
            {iconConfig.icon}
          </View>
          {!item.is_read && (
            <View
              className="absolute top-0 right-0 w-2.5 h-2.5 rounded-full"
              style={{
                backgroundColor: colors.info,
                borderWidth: 1.5,
                borderColor: colors.warningSurface,
              }}
            />
          )}
        </View>

        {/* Text content */}
        <View className="flex-1">
          <View className="flex-row items-start justify-between">
            <Typography
              variation="body-sm"
              style={{
                color: item.is_read ? colors.inkSoft : colors.ink,
                flex: 1,
                marginRight: 8,
                fontWeight: "600",
              }}
              numberOfLines={2}
            >
              {item.title}
            </Typography>
            <Typography
              variation="caption"
              style={{ color: colors.inkFaint, fontSize: 11 }}
            >
              {timeAgo}
            </Typography>
          </View>

          <Typography
            variation="body-sm"
            style={{
              color: item.is_read ? colors.inkFaint : colors.inkSoft,
              marginTop: 2,
            }}
            numberOfLines={2}
          >
            {item.body}
          </Typography>

          {amount && (
            <View className="flex-row mt-2">
              <View
                className="px-2 py-0.5 rounded-md"
                style={{
                  backgroundColor: item.is_read ? colors.canvasSunk : colors.warningFill,
                }}
              >
                <Typography
                  variation="caption"
                  style={{
                    color: item.is_read ? colors.inkSoft : colors.warningText,
                    fontWeight: "700",
                  }}
                >
                  {amount}
                </Typography>
              </View>
            </View>
          )}
        </View>
      </TouchableOpacity>
    </Swipeable>
  );
}

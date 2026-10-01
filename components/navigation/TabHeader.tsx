import {
  BackIcon,
  GearIcon,
  NotificationIcon,
  SearchIcon,
} from "@/components/icons";
import { Typography } from "@/components/ui/Typography";
import { LOGOS } from "@/constants/logos";
import { useOpenExplore } from "@/hooks/useOpenExplore";
import { useTabBack } from "@/hooks/useTabBack";
import { useAppSelector } from "@/store/hooks";
import { useRouter } from "expo-router";
import React from "react";
import {
  Image,
  StatusBar,
  TouchableOpacity,
  View,
  ViewStyle,
} from "react-native";
import { alpha, colors } from "@/constants/tokens";

export type TabHeaderVariant = "dark" | "light";

interface TabHeaderProps {
  title?: string;
  showBackButton?: boolean;
  onBack?: () => void;
  rightComponent?: React.ReactNode;
  showDefaultIcons?: boolean;
  showTextLogo?: boolean;
  variant?: TabHeaderVariant;
}

// ─── Shared style for all icon buttons in the light tab header ───
export const TAB_ICON_BTN_STYLE: ViewStyle = {
  width: 36,
  height: 36,
  alignItems: "center",
  justifyContent: "center",
  backgroundColor: colors.white,
  borderRadius: 10,
  borderWidth: 1,
  borderColor: alpha(colors.ink, 0.06),
  shadowColor: colors.ink,
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.05,
  shadowRadius: 6,
  elevation: 2,
};

// ─── Shared unread badge ───
function UnreadBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <View
      style={{
        position: "absolute",
        top: 5,
        right: 5,
        minWidth: 16,
        height: 16,
        borderRadius: 8,
        backgroundColor: colors.error,
        borderWidth: 1.5,
        borderColor: colors.white,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 3,
      }}
    >
      <Typography
        variation="body-xs"
        style={{ color: colors.white, fontSize: 9, lineHeight: 12 }}
      >
        {count > 99 ? "99+" : count}
      </Typography>
    </View>
  );
}

// ─── Light variant ─── cream header: [back] title + notification + optional right ───
function LightTabHeader({
  title,
  showBackButton,
  onBack,
  rightComponent,
}: Pick<TabHeaderProps, "title" | "showBackButton" | "onBack" | "rightComponent">) {
  const router = useRouter();
  const tabBack = useTabBack();
  const unreadCount = useAppSelector(
    (state) => state.notifications.unreadCount,
  );

  return (
    <View
      style={{
        backgroundColor: colors.canvas,
        paddingHorizontal: 20,
        paddingVertical: 8,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        borderBottomWidth: 1,
        borderBottomColor: alpha(colors.ink, 0.07),
      }}
    >
      <StatusBar barStyle="dark-content" backgroundColor={colors.canvas} />

      {/* Left — optional back + title */}
      <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 12 }}>
        {showBackButton && (
          <TouchableOpacity
            onPress={onBack ?? tabBack}
            activeOpacity={0.8}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={TAB_ICON_BTN_STYLE}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <BackIcon width={20} height={20} color={colors.ink} />
          </TouchableOpacity>
        )}
        <Typography variation="h2"
          numberOfLines={1}
          style={{ flexShrink: 1, fontSize: 20, color: colors.ink, letterSpacing: -0.3 }}
        >
          {title ?? ""}
        </Typography>
      </View>

      {/* Right — notification + optional custom icon(s) */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <TouchableOpacity
          onPress={() => router.push("/notifications" as never)}
          activeOpacity={0.8}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={TAB_ICON_BTN_STYLE}
        >
          <NotificationIcon width={20} height={20} fill={colors.ink} />
          <UnreadBadge count={unreadCount} />
        </TouchableOpacity>

        {rightComponent}
      </View>
    </View>
  );
}

// ─── Dark variant ─── espresso header (home screen) ───
function DarkTabHeader({
  title,
  showBackButton,
  onBack,
  rightComponent,
  showDefaultIcons,
  showTextLogo,
}: Omit<TabHeaderProps, "variant">) {
  const router = useRouter();
  const openExplore = useOpenExplore();
  const unreadCount = useAppSelector(
    (state) => state.notifications.unreadCount,
  );

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else {
      router.back();
    }
  };

  return (
    <View className="px-4 pb-4" style={{ backgroundColor: colors.ink }}>
      <StatusBar barStyle="light-content" backgroundColor={colors.ink} />
      <View className="flex-row items-center justify-between h-10">
        {/* Left */}
        <View className="flex-row items-center">
          {showBackButton ? (
            <>
              <TouchableOpacity
                onPress={handleBack}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                activeOpacity={0.7}
              >
                <BackIcon width={22} height={22} color={colors.white} />
              </TouchableOpacity>
              {title && (
                <Typography variation="h2" style={{ fontSize: 18, color: colors.white }}>
                  {title}
                </Typography>
              )}
            </>
          ) : showTextLogo ? (
            <Image
              source={LOGOS.text}
              style={{ width: 120, height: 32 }}
              resizeMode="contain"
            />
          ) : (
            <View className="flex-row items-center">
              <Image
                source={LOGOS.icon}
                style={{ width: 32, height: 32 }}
                resizeMode="contain"
              />
              <Typography variation="h2"
                style={{ fontSize: 20, color: colors.white, marginLeft: 10 }}
              >
                {title || "Thriftverse"}
              </Typography>
            </View>
          )}
        </View>

        {/* Right */}
        <View className="flex-row items-center" style={{ gap: 16 }}>
          {rightComponent ? (
            rightComponent
          ) : showDefaultIcons ? (
            <>
              <TouchableOpacity
                onPress={() => openExplore()}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                activeOpacity={0.7}
              >
                <SearchIcon width={24} height={24} color={colors.white} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => router.push("/notifications" as never)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                activeOpacity={0.7}
              >
                <View>
                  <NotificationIcon width={24} height={24} color={colors.white} />
                  {unreadCount > 0 && (
                    <View
                      style={{
                        position: "absolute",
                        top: -6,
                        right: -8,
                        minWidth: 18,
                        height: 18,
                        borderRadius: 9,
                        backgroundColor: colors.error,
                        alignItems: "center",
                        justifyContent: "center",
                        paddingHorizontal: 4,
                      }}
                    >
                      <Typography
                        variation="body-xs"
                        style={{
                          color: colors.white,
                          fontSize: 10,
                          lineHeight: 14,
                        }}
                      >
                        {unreadCount > 99 ? "99+" : unreadCount}
                      </Typography>
                    </View>
                  )}
                </View>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => router.push("/settings")}
                className="rounded-full items-center justify-center"
              >
                <GearIcon width={24} height={24} color={colors.white} />
              </TouchableOpacity>
            </>
          ) : null}
        </View>
      </View>
    </View>
  );
}

// ─── Public component ───
export function TabHeader({
  variant = "dark",
  title,
  showBackButton,
  onBack,
  rightComponent,
  showDefaultIcons = true,
  showTextLogo = false,
}: TabHeaderProps) {
  if (variant === "light") {
    return (
      <LightTabHeader
        title={title}
        showBackButton={showBackButton}
        onBack={onBack}
        rightComponent={rightComponent}
      />
    );
  }

  return (
    <DarkTabHeader
      title={title}
      showBackButton={showBackButton}
      onBack={onBack}
      rightComponent={rightComponent}
      showDefaultIcons={showDefaultIcons}
      showTextLogo={showTextLogo}
    />
  );
}

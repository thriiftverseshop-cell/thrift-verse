import { BottomTabBarProps } from "expo-router/js-tabs";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import React from "react";
import { Animated, Platform, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { alpha, colors } from "@/constants/tokens";

const CENTER_TAB_INDEX = 2;
const BAR_HEIGHT = 72;

/** Bar height above the safe-area inset — screens docking an action clear this. */
export const FLOATING_TAB_BAR_HEIGHT = BAR_HEIGHT;
const CENTER_BUTTON_SIZE = 52;
const CENTER_BUTTON_OVERFLOW = CENTER_BUTTON_SIZE * 0.1;

type AnimatedPosition = Animated.AnimatedInterpolation<number>;

function getProgress(
  position: AnimatedPosition | undefined,
  stateIndex: number,
  isFocused: boolean,
): AnimatedPosition | number {
  if (!position) return isFocused ? 1 : 0;
  return position.interpolate({
    inputRange: [stateIndex - 1, stateIndex, stateIndex + 1],
    outputRange: [0, 1, 0],
    extrapolate: "clamp",
  });
}

function CenterTabButton({
  isFocused,
  options,
  onPress,
  onLongPress,
  stateIndex,
  position,
}: {
  isFocused: boolean;
  options: any;
  onPress: () => void;
  onLongPress: () => void;
  stateIndex: number;
  position?: AnimatedPosition;
}) {
  const progress = getProgress(position, stateIndex, isFocused);
  const inverseProgress =
    typeof progress === "number"
      ? 1 - progress
      : Animated.subtract(1, progress);

  return (
    <TouchableOpacity
      onPress={onPress}
      onLongPress={onLongPress}
      activeOpacity={0.8}
      style={{
        position: "absolute",
        top: -CENTER_BUTTON_OVERFLOW,
        alignSelf: "center",
        zIndex: 10,
      }}
    >
      <View
        style={{
          width: CENTER_BUTTON_SIZE + 8,
          height: CENTER_BUTTON_SIZE + 8,
          borderRadius: (CENTER_BUTTON_SIZE + 8) / 2,
          backgroundColor: colors.white,
          alignItems: "center",
          justifyContent: "center",
          shadowColor: colors.ink,
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.2,
          shadowRadius: 12,
          elevation: 8,
        }}
      >
        {/* Golden circle — fades out as this tab becomes active */}
        <Animated.View
          style={{
            position: "absolute",
            width: CENTER_BUTTON_SIZE,
            height: CENTER_BUTTON_SIZE,
            borderRadius: CENTER_BUTTON_SIZE / 2,
            backgroundColor: colors.amber,
            opacity: inverseProgress,
          }}
        />
        {/* Espresso circle — fades in as this tab becomes active */}
        <Animated.View
          style={{
            position: "absolute",
            width: CENTER_BUTTON_SIZE,
            height: CENTER_BUTTON_SIZE,
            borderRadius: CENTER_BUTTON_SIZE / 2,
            backgroundColor: colors.ink,
            opacity: progress,
          }}
        />
        <View style={{ zIndex: 1 }}>
          {options.tabBarIcon?.({
            focused: isFocused,
            color: colors.white,
            size: 24,
          })}
        </View>
      </View>
    </TouchableOpacity>
  );
}

function TabButton({
  isFocused,
  options,
  onPress,
  onLongPress,
  stateIndex,
  position,
}: {
  isFocused: boolean;
  options: any;
  onPress: () => void;
  onLongPress: () => void;
  stateIndex: number;
  position?: AnimatedPosition;
}) {
  const progress = getProgress(position, stateIndex, isFocused);
  const inverseProgress =
    typeof progress === "number"
      ? 1 - progress
      : Animated.subtract(1, progress);

  return (
    <TouchableOpacity
      onPress={onPress}
      onLongPress={onLongPress}
      style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
      activeOpacity={0.7}
    >
      <View
        style={{
          width: 52,
          height: 52,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {/* Animated dark background — slides in with the swipe */}
        <Animated.View
          style={{
            position: "absolute",
            width: 52,
            height: 52,
            borderRadius: 26,
            backgroundColor: colors.ink,
            opacity: progress,
          }}
        />

        {/* Inactive icon (dark color) — fades out as tab activates */}
        <Animated.View
          style={{ position: "absolute", opacity: inverseProgress }}
        >
          {options.tabBarIcon?.({ focused: false, color: colors.inkSoft, size: 18 })}
        </Animated.View>

        {/* Active icon (white color) — fades in as tab activates */}
        <Animated.View style={{ position: "absolute", opacity: progress }}>
          {options.tabBarIcon?.({ focused: true, color: colors.white, size: 18 })}
        </Animated.View>
      </View>
    </TouchableOpacity>
  );
}

export function FloatingTabBar({
  state,
  descriptors,
  navigation,
  position,
}: BottomTabBarProps & { position?: AnimatedPosition }) {
  const insets = useSafeAreaInsets();

  const visibleItems = state.routes
    .map((route, stateIndex) => ({ route, stateIndex }))
    .filter(
      ({ route }) => (descriptors[route.key].options as any).href !== null,
    );

  const buildHandlers = (route: any, stateIndex: number) => {
    const isFocused = state.index === stateIndex;
    const onPress = () => {
      if (Platform.OS === "ios") {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
      const event = navigation.emit({
        type: "tabPress",
        target: route.key,
        canPreventDefault: true,
      });
      if (!isFocused && !event.defaultPrevented) {
        navigation.navigate(route.name);
      }
    };
    const onLongPress = () => {
      navigation.emit({ type: "tabLongPress", target: route.key });
    };
    return { isFocused, onPress, onLongPress };
  };

  const centerItem = visibleItems[CENTER_TAB_INDEX];
  const leftItems = visibleItems.slice(0, CENTER_TAB_INDEX);
  const rightItems = visibleItems.slice(CENTER_TAB_INDEX + 1);

  const renderCenterButton = () => {
    if (!centerItem) return null;
    const { route, stateIndex } = centerItem;
    const { options } = descriptors[route.key];
    const { isFocused, onPress, onLongPress } = buildHandlers(
      route,
      stateIndex,
    );
    return (
      <CenterTabButton
        key={route.key}
        isFocused={isFocused}
        options={options}
        onPress={onPress}
        onLongPress={onLongPress}
        stateIndex={stateIndex}
        position={position}
      />
    );
  };

  const renderTabButton = ({
    route,
    stateIndex,
  }: {
    route: any;
    stateIndex: number;
  }) => {
    const { options } = descriptors[route.key];
    const { isFocused, onPress, onLongPress } = buildHandlers(
      route,
      stateIndex,
    );
    return (
      <TabButton
        key={route.key}
        isFocused={isFocused}
        options={options}
        onPress={onPress}
        onLongPress={onLongPress}
        stateIndex={stateIndex}
        position={position}
      />
    );
  };

  // Android: flat full-width bar attached to the system navigation.
  // The white background extends behind the system nav (edge-to-edge),
  // so the tab bar and system nav read as one continuous surface.
  if (Platform.OS === "android") {
    return (
      <View
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          backgroundColor: colors.white,
          paddingBottom: insets.bottom,
          borderTopColor: alpha(colors.ink, 0.06),
          shadowColor: colors.ink,
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.06,
          shadowRadius: 8,
          elevation: 12,
          zIndex: 50,
        }}
      >
        {renderCenterButton()}
        <View
          style={{
            height: BAR_HEIGHT,
            flexDirection: "row",
            backgroundColor: colors.white,
          }}
        >
          {leftItems.map(renderTabButton)}
          <View style={{ flex: 1 }} />
          {rightItems.map(renderTabButton)}
        </View>
      </View>
    );
  }

  // iOS: floating translucent pill with the elevated center button.
  return (
    <View
      style={{
        position: "absolute",
        bottom: 0,
        left: 0,
        right: 0,
        alignItems: "center",
        paddingBottom: insets.bottom,
        zIndex: 50,
      }}
    >
      <View
        style={{
          width: "96%",
          maxWidth: 380,
          paddingTop: CENTER_BUTTON_OVERFLOW,
        }}
      >
        {renderCenterButton()}
        <BlurView
          intensity={55}
          tint="light"
          style={{
            height: BAR_HEIGHT,
            borderRadius: BAR_HEIGHT / 2,
            overflow: "hidden",
            borderWidth: 1,
            borderColor: alpha(colors.white, 0.4),
            shadowColor: colors.ink,
            shadowOffset: { width: 0, height: 8 },
            shadowOpacity: 0.1,
            shadowRadius: 30,
            elevation: 10,
          }}
        >
          <View
            style={{
              flex: 1,
              flexDirection: "row",
              backgroundColor: alpha(colors.white, 0.25),
            }}
          >
            {leftItems.map(renderTabButton)}
            <View style={{ flex: 1 }} />
            {rightItems.map(renderTabButton)}
          </View>
        </BlurView>
      </View>
    </View>
  );
}

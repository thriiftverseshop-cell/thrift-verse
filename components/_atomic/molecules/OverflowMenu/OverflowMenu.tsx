import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, iconSizes, radius, shadows, spacing } from "@/constants/tokens";
import React, { useRef, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewInstance,
} from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { CircleIconButton } from "../CircleIconButton";
import type { OverflowMenuItem, OverflowMenuProps } from "./OverflowMenu.types";

const GAP = 8; // between the trigger and the menu
const MENU_WIDTH = 216;

/**
 * Three-dot button that drops a small menu under itself, right-aligned to the
 * trigger. Danger items sit last under a hairline, in red.
 *
 * The chosen action runs once the menu has closed: iOS can't present another
 * modal (a delete confirm) while this one is still dismissing.
 */
export function OverflowMenu({ items, size, variant = "canvas", accessibilityLabel = "More options" }: OverflowMenuProps) {
  const { width: screenWidth } = useWindowDimensions();
  const triggerRef = useRef<ViewInstance>(null);
  const pending = useRef<(() => void) | null>(null);
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState({ top: 0, right: 0 });

  const show = () => {
    triggerRef.current?.measureInWindow((x, y, w, h) => {
      setAnchor({ top: y + h + GAP, right: Math.max(spacing.md, screenWidth - (x + w)) });
      setOpen(true);
    });
  };

  const runPending = () => {
    const action = pending.current;
    pending.current = null;
    action?.();
  };

  const choose = (item: OverflowMenuItem) => {
    pending.current = item.onPress;
    setOpen(false);
    // Modal's onDismiss only fires on iOS.
    if (Platform.OS !== "ios") runPending();
  };

  const regular = items.filter((item) => item.tone !== "danger");
  const danger = items.filter((item) => item.tone === "danger");

  return (
    <>
      <View ref={triggerRef} collapsable={false}>
        <CircleIconButton icon="more" variant={variant} size={size} onPress={show} accessibilityLabel={accessibilityLabel} />
      </View>

      <Modal visible={open} transparent statusBarTranslucent animationType="none" onRequestClose={() => setOpen(false)} onDismiss={runPending}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} accessibilityLabel="Close menu" />
        <Animated.View entering={FadeIn.duration(140)} style={[styles.menu, anchor]} accessibilityRole="menu">
          {regular.map((item) => (
            <MenuRow key={item.label} item={item} onPress={() => choose(item)} />
          ))}
          {danger.length > 0 && regular.length > 0 ? <View style={styles.divider} /> : null}
          {danger.map((item) => (
            <MenuRow key={item.label} item={item} onPress={() => choose(item)} />
          ))}
        </Animated.View>
      </Modal>
    </>
  );
}

function MenuRow({ item, onPress }: { item: OverflowMenuItem; onPress: () => void }) {
  const danger = item.tone === "danger";
  const tint = danger ? colors.error : colors.ink;

  return (
    <Pressable onPress={onPress} accessibilityRole="menuitem" accessibilityLabel={item.label}>
      {({ pressed }) => (
        <View style={[styles.row, pressed && (danger ? styles.pressedDanger : styles.pressed)]}>
          <LineIcon name={item.icon} size={iconSizes.md} color={tint} />
          {/* h5 = 15/21 semibold */}
          <Typography variation="h5" style={[styles.label, { color: tint }]} numberOfLines={1}>
            {item.label}
          </Typography>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  menu: {
    position: "absolute",
    width: MENU_WIDTH,
    paddingVertical: 6,
    borderRadius: radius.card,
    backgroundColor: colors.white,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    boxShadow: shadows.L2,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 48,
    paddingHorizontal: 16,
  },
  pressed: { backgroundColor: colors.canvas },
  pressedDanger: { backgroundColor: colors.errorSurface },
  label: { flex: 1 },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: 6, marginHorizontal: 16, backgroundColor: colors.line },
});

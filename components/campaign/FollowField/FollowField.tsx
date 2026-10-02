import { LineIcon } from "@/components/_atomic/atoms";
import { OutlinePillButton } from "@/components/_atomic/molecules";
import { Input } from "@/components/ui/Input/Input";
import { Typography } from "@/components/ui/Typography";
import { colors } from "@/constants/tokens";
import { platformSpec, toProfileUrl } from "@/lib/campaigns";
import * as Clipboard from "expo-clipboard";
import React from "react";
import { Linking, Pressable, StyleSheet, View } from "react-native";
import type { FollowFieldProps } from "./FollowField.types";

/**
 * One channel to follow: a Follow button that opens our profile (in the
 * platform's app when installed), then the entrant's own handle or link.
 * Empty shows Paste — most people copy the link from the app they just left;
 * a valid value shows a tick.
 */
export function FollowField({ platform, ourUrl, value, onChange, onBlur, error }: FollowFieldProps) {
  const spec = platformSpec(platform);
  const valid = toProfileUrl(platform, value) !== null;

  const paste = async () => {
    try {
      const text = (await Clipboard.getStringAsync()).trim();
      if (text) {
        onChange(text);
        onBlur();
      }
    } catch {
      // Clipboard denied — they can still type it.
    }
  };

  const trailing = valid ? (
    <LineIcon name="check" size={18} color={colors.success} strokeWidth={2.2} />
  ) : !value ? (
    <Pressable onPress={paste} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Paste your ${spec.label} link`}>
      {/* label = 13/18 */}
      <Typography variation="label" style={styles.paste}>
        {"Paste"}
      </Typography>
    </Pressable>
  ) : undefined;

  return (
    <View style={styles.field}>
      <View style={styles.head}>
        <Typography variation="h5" style={styles.label}>
          {spec.label}
        </Typography>
        <OutlinePillButton
          label="Follow"
          icon="plus"
          onPress={() => Linking.openURL(ourUrl).catch(() => {})}
        />
      </View>
      <Input
        placeholder={spec.placeholder}
        value={value}
        onChangeText={onChange}
        onBlur={onBlur}
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        variant={error ? "error" : "default"}
        errorMessage={error}
        rightIcon={trailing}
        accessibilityLabel={`Your ${spec.label} profile`}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  label: { color: colors.ink },
  paste: { color: colors.caramel },
});

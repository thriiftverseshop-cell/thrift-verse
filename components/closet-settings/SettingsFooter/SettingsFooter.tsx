import { Typography } from "@/components/ui/Typography";
import { colors, fonts, spacing } from "@/constants/tokens";
import Constants from "expo-constants";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { SettingsFooterProps } from "./SettingsFooter.types";

/** Policy links and the app version under the settings list. */
export function SettingsFooter({ links }: SettingsFooterProps) {
  const version = Constants.expoConfig?.version;

  return (
    <View style={styles.footer}>
      <View style={styles.links}>
        {links.map((link, index) => (
          <React.Fragment key={link.label}>
            {index > 0 ? (
              <Typography variation="caption" style={styles.dot}>
                ·
              </Typography>
            ) : null}
            <Pressable onPress={link.onPress} hitSlop={8} accessibilityRole="link">
              {/* caption = 12/16 */}
              <Typography variation="caption" style={styles.link}>
                {link.label}
              </Typography>
            </Pressable>
          </React.Fragment>
        ))}
      </View>
      <Typography variation="caption" style={styles.version}>
        Thriftverse{version ? ` · v${version}` : ""}
      </Typography>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: { alignItems: "center", gap: 6, paddingTop: spacing.sm },
  links: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 },
  link: { fontFamily: fonts.bold, color: colors.inkSoft },
  dot: { color: colors.inkFaint },
  version: { color: colors.inkFaint },
});

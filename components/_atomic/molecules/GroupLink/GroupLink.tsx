import { Typography } from "@/components/ui/Typography";
import { colors, fonts } from "@/constants/tokens";
import React from "react";
import { Pressable, StyleSheet } from "react-native";
import type { GroupLinkProps } from "./GroupLink.types";

/** The caramel link on the right of a ListGroup label ("All"). */
export function GroupLink({ label, onPress }: GroupLinkProps) {
  return (
    <Pressable onPress={onPress} hitSlop={10} accessibilityRole="link" accessibilityLabel={label}>
      {/* label = 13/18 */}
      <Typography variation="label" style={styles.link}>
        {label}
      </Typography>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: { fontFamily: fonts.bold, color: colors.caramel },
});

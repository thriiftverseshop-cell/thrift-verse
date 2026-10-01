import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, iconSizes, radius } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";

interface Props {
  count: number;
}

/** Seller-only line on their own listing: "3 people saved this". Renders nothing at 0. */
export function ProductSavedBy({ count }: Props) {
  if (count <= 0) return null;

  return (
    <View style={styles.row} accessible accessibilityLabel={`${count} ${count === 1 ? "person" : "people"} saved this`}>
      <LineIcon name="heart" size={iconSizes.sm} color={colors.amber} fill={colors.amber} strokeWidth={2} />
      {/* label = 13/18 */}
      <Typography variation="label" style={styles.text}>
        {count} {count === 1 ? "person" : "people"} saved this
      </Typography>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.tanWash,
  },
  text: { fontFamily: fonts.bold, color: colors.caramel },
});

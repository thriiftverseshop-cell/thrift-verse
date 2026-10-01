import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, iconSizes, radius } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { IconNoteProps } from "./IconNote.types";

/**
 * Quiet canvas strip with an icon and one sentence — "Ships from Rupandehi ·
 * NCM delivery, 2–3 days". Bold spans come in as `parts`.
 */
export function IconNote({ icon, parts, tone = "default" }: IconNoteProps) {
  const success = tone === "success";

  return (
    <View style={[styles.note, success && styles.noteSuccess]}>
      <LineIcon name={icon} size={iconSizes.md} color={success ? colors.success : colors.inkSoft} />
      {/* label = 13/18 */}
      <Typography variation="label" style={[styles.text, success && styles.textSuccess]}>
        {parts.map((part, i) =>
          typeof part === "string" ? (
            part
          ) : (
            <Typography key={i} variation="label" style={success ? styles.boldSuccess : styles.bold}>
              {part.bold}
            </Typography>
          ),
        )}
      </Typography>
    </View>
  );
}

const styles = StyleSheet.create({
  note: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: radius.img,
    backgroundColor: colors.canvas,
  },
  noteSuccess: { backgroundColor: colors.successSurface },
  text: { flex: 1, fontFamily: fonts.medium, color: colors.inkSoft },
  textSuccess: { color: colors.successText },
  bold: { fontFamily: fonts.bold, color: colors.ink },
  boldSuccess: { fontFamily: fonts.bold, color: colors.successText },
});

import { ProfileAvatar } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, radius } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import { OutlinePillButton } from "../OutlinePillButton";
import type { ContactCardProps } from "./ContactCard.types";

/** A person on the order — caps label, avatar, name, details, and ways to reach them. */
export function ContactCard({ label, name, lines, actions = [] }: ContactCardProps) {
  return (
    <View style={styles.card}>
      {/* overline = 11/14 caps */}
      <Typography variation="overline" style={styles.label}>
        {label}
      </Typography>
      <View style={styles.person}>
        <ProfileAvatar name={name} size={48} />
        <View style={styles.copy}>
          {/* h5 = 15/21 · caption = 12/16 */}
          <Typography variation="h5" style={styles.name} numberOfLines={1}>
            {name}
          </Typography>
          {lines.filter(Boolean).map((line) => (
            <Typography key={line} variation="caption" style={styles.line} numberOfLines={1}>
              {line}
            </Typography>
          ))}
        </View>
      </View>
      {actions.length > 0 ? (
        <View style={styles.actions}>
          {actions.map((action) => (
            <OutlinePillButton key={action.label} label={action.label} icon={action.icon} onPress={action.onPress} style={styles.action} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10, paddingHorizontal: 16, paddingVertical: 14, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, backgroundColor: colors.white },
  label: { color: colors.inkFaint },
  person: { flexDirection: "row", alignItems: "center", gap: 12 },
  copy: { flex: 1, gap: 1 },
  name: { fontFamily: fonts.bold, color: colors.ink },
  line: { color: colors.inkSoft },
  actions: { flexDirection: "row", gap: 10 },
  action: { flex: 1 },
});

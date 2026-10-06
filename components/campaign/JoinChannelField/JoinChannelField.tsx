import { OutlinePillButton } from "@/components/_atomic/molecules";
import { Typography } from "@/components/ui/Typography";
import { colors } from "@/constants/tokens";
import React from "react";
import { Linking, StyleSheet, View } from "react-native";
import type { JoinChannelFieldProps } from "./JoinChannelField.types";

/**
 * The WhatsApp channel, required beside the other follows. Channels don't show
 * who follows them, so there's no handle to ask for: tapping Join is the step.
 */
export function JoinChannelField({ url, joined, onJoin, error }: JoinChannelFieldProps) {
  const join = () => {
    onJoin();
    Linking.openURL(url).catch(() => {});
  };

  return (
    <View style={styles.field}>
      <View style={styles.head}>
        <View style={styles.copy}>
          <Typography variation="h5" style={styles.label}>
            {"WhatsApp channel"}
          </Typography>
          {/* caption = 12/16 */}
          <Typography variation="caption" style={styles.hint}>
            {"Winners are announced here"}
          </Typography>
        </View>
        <OutlinePillButton label={joined ? "Joined" : "Join"} icon={joined ? "check" : "plus"} onPress={join} />
      </View>
      {error ? (
        <Typography variation="caption" style={styles.error}>
          {error}
        </Typography>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  copy: { flex: 1 },
  label: { color: colors.ink },
  hint: { color: colors.inkSoft },
  error: { color: colors.error },
});

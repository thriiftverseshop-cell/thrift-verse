import { Typography } from "@/components/ui/Typography";
import { colors, fonts } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { TimelineListProps } from "./TimelineList.types";

const DOT = 12;

/** Vertical list of dated updates, newest first — the newest dot is amber, the rest quiet. */
export function TimelineList({ events }: TimelineListProps) {
  return (
    <View accessibilityRole="list">
      {events.map((event, index) => {
        const latest = index === 0;
        const last = index === events.length - 1;
        return (
          <View key={event.key} style={styles.row} accessible accessibilityLabel={`${event.label}, ${event.time}`}>
            <View style={styles.rail}>
              <View style={[styles.dot, latest && styles.dotLatest]} />
              {last ? null : <View style={styles.line} />}
            </View>
            <View style={[styles.copy, !last && styles.copyGap]}>
              {/* h5 = 15/21 · caption = 12/16 */}
              <Typography variation="h5" style={[styles.label, latest && styles.labelLatest]}>
                {event.label}
              </Typography>
              <Typography variation="caption" style={styles.time}>
                {event.time}
              </Typography>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 12 },
  rail: { width: DOT, alignItems: "center", paddingTop: 5 },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, borderWidth: 2, borderColor: colors.lineStrong, backgroundColor: colors.white },
  dotLatest: { borderColor: colors.amber, backgroundColor: colors.amber },
  line: { flex: 1, width: 2, marginTop: 4, backgroundColor: colors.line },
  copy: { flex: 1, gap: 1 },
  copyGap: { paddingBottom: 16 },
  label: { fontFamily: fonts.semibold, color: colors.inkSoft },
  labelLatest: { fontFamily: fonts.bold, color: colors.ink },
  time: { color: colors.inkFaint },
});

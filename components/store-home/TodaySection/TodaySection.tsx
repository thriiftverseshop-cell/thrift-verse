import { SectionHeader } from "@/components/_atomic/molecules";
import { StatusBadge } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, radius, spacing } from "@/constants/tokens";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { TodaySectionProps } from "./TodaySection.types";

const ACTION = {
  pack: { label: "Pack", tone: "warning" as const },
  pickup: { label: "Drop off", tone: "info" as const },
};

/**
 * The work waiting on the seller, above everything else on Home. Not a repeat
 * of the "to ship" count — this names the specific orders and how long each
 * has been sitting, because the oldest one is what a buyer is about to ask
 * about. Nothing waiting, nothing shown.
 */
export function TodaySection({ tasks, onOpenOrder }: TodaySectionProps) {
  if (tasks.length === 0) return null;

  return (
    <View>
      <SectionHeader title="Today" detail={tasks.length === 1 ? "1 task" : `${tasks.length} tasks`} />
      <View style={styles.group}>
        {tasks.map((task, index) => {
          const action = ACTION[task.action];
          return (
            <Pressable
              key={task.orderId}
              onPress={() => onOpenOrder(task.orderId)}
              accessibilityRole="button"
              accessibilityLabel={`${action.label} ${task.reference} for ${task.buyer}, waiting ${task.waiting}`}
            >
              {({ pressed }) => (
                <View style={[styles.row, index === tasks.length - 1 && styles.rowLast, pressed && styles.pressed]}>
                  <View style={styles.text}>
                    {/* body-sm = 15/21 · caption = 12/16 */}
                    <Typography variation="body-sm" style={styles.title} numberOfLines={1}>
                      {action.label} {task.reference}
                    </Typography>
                    <Typography variation="caption" style={styles.meta} numberOfLines={1}>
                      {task.buyer} · waiting {task.waiting}
                    </Typography>
                  </View>
                  <StatusBadge label={action.label} tone={action.tone} />
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    marginTop: 10,
    marginHorizontal: spacing.gutter,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.img,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  rowLast: { borderBottomWidth: 0 },
  pressed: { backgroundColor: colors.canvas },
  text: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontFamily: fonts.semibold, color: colors.ink },
  meta: { color: colors.inkFaint },
});

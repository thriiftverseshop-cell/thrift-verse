import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { ProgressStepsProps } from "./ProgressSteps.types";

const DOT = 22;

/**
 * Order progress strip — Placed → Packed → Shipped → Delivered. Steps before
 * `current` are ink with a tick, `current` is an amber ring, the rest are
 * hollow. `current` = steps.length means everything is done.
 */
export function ProgressSteps({ steps, current }: ProgressStepsProps) {
  const spoken = current >= steps.length ? `${steps[steps.length - 1]}, complete` : `Step ${current + 1} of ${steps.length}: ${steps[current]}`;

  return (
    <View style={styles.strip} accessible accessibilityRole="progressbar" accessibilityLabel={spoken}>
      {steps.map((step, index) => {
        const done = index < current;
        const now = index === current;
        return (
          <React.Fragment key={step}>
            {index > 0 ? <View style={[styles.connector, index <= current && styles.connectorDone]} /> : null}
            <View style={styles.step}>
              <View style={[styles.dot, done ? styles.dotDone : now ? styles.dotNow : styles.dotTodo]}>
                {done ? <LineIcon name="check" size={12} color={colors.white} strokeWidth={3} /> : null}
              </View>
              {/* overline = 11/14 caps */}
              <Typography variation="overline" style={[styles.label, (done || now) && styles.labelActive]} numberOfLines={1}>
                {step}
              </Typography>
            </View>
          </React.Fragment>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { flexDirection: "row", alignItems: "flex-start" },
  step: { alignItems: "center", gap: 6, width: 72 },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, alignItems: "center", justifyContent: "center" },
  dotDone: { backgroundColor: colors.ink },
  dotNow: { backgroundColor: colors.white, borderWidth: 2.5, borderColor: colors.amber },
  dotTodo: { backgroundColor: colors.white, borderWidth: 1.5, borderColor: colors.lineStrong },
  // Joins dot centres: sits half a dot down, and runs under the step columns' padding.
  connector: { flex: 1, height: 2, marginTop: DOT / 2 - 1, marginHorizontal: -22, backgroundColor: colors.line },
  connectorDone: { backgroundColor: colors.ink },
  // overline is the smallest caps step; tighter tracking keeps "DELIVERED" inside its column.
  label: { color: colors.inkFaint, letterSpacing: 0.2 },
  labelActive: { color: colors.ink },
});

import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, iconSizes, radius } from "@/constants/tokens";
import React, { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn, LinearTransition, useReducedMotion } from "react-native-reanimated";
import type { AccordionListProps } from "./AccordionList.types";

/** Questions that open one at a time to show their answer. */
export function AccordionList({ items }: AccordionListProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  const reduced = useReducedMotion();

  return (
    <View style={styles.list}>
      {items.map((item) => {
        const open = openId === item.id;
        return (
          <Animated.View key={item.id} style={styles.item} layout={reduced ? undefined : LinearTransition.duration(180)}>
            <Pressable
              onPress={() => setOpenId(open ? null : item.id)}
              accessibilityRole="button"
              accessibilityState={{ expanded: open }}
              style={styles.row}
            >
              {/* h5 = 15/21 */}
              <Typography variation="h5" style={styles.question}>
                {item.question}
              </Typography>
              <LineIcon name="chevron-down" size={iconSizes.sm} color={colors.inkFaint} strokeWidth={2} />
            </Pressable>
            {open ? (
              <Animated.View entering={reduced ? undefined : FadeIn.duration(140)} style={styles.answerWrap}>
                {/* body-sm = 15/21 */}
                <Typography variation="body-sm" style={styles.answer}>
                  {item.answer}
                </Typography>
              </Animated.View>
            ) : null}
          </Animated.View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  item: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, backgroundColor: colors.white, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  question: { flex: 1, fontFamily: fonts.bold, color: colors.ink },
  answerWrap: { paddingHorizontal: 16, paddingBottom: 14, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 },
  answer: { color: colors.inkSoft },
});

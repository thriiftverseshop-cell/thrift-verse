import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, radius, spacing } from "@/constants/tokens";
import React, { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { CampaignRulesProps } from "./CampaignRules.types";

/**
 * The admin's rules, the prize detail, and what ThriftCoin is — folded away
 * under the form, so the form stays the first thing an entrant sees.
 */
export function CampaignRules({ campaign, defaultOpen = false }: CampaignRulesProps) {
  const [open, setOpen] = useState(defaultOpen);
  const offersCoins = campaign.activities.includes("thriftcoins");

  return (
    <View style={styles.card}>
      <Pressable
        onPress={() => setOpen((v) => !v)}
        style={styles.head}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
      >
        <Typography variation="h5" style={styles.title}>
          {"Rules & details"}
        </Typography>
        <View style={open ? styles.chevronOpen : undefined}>
          <LineIcon name="chevron-down" size={18} color={colors.inkSoft} />
        </View>
      </Pressable>

      {open ? (
        <View style={styles.body}>
          {campaign.prizeSubline || campaign.resultsLabel ? (
            <View style={styles.block}>
              {/* overline = 11/14 caps */}
              <Typography variation="overline" style={styles.overline}>
                {"Prizes"}
              </Typography>
              {[campaign.prizeHeadline, campaign.prizeSubline, campaign.resultsLabel]
                .filter(Boolean)
                .map((line) => (
                  <Typography key={line} variation="body-sm" style={styles.text}>
                    {line}
                  </Typography>
                ))}
            </View>
          ) : null}

          {campaign.rules.length > 0 ? (
            <View style={styles.block}>
              <Typography variation="overline" style={styles.overline}>
                {"Rules"}
              </Typography>
              {campaign.rules.map((rule) => (
                <View key={rule} style={styles.rule}>
                  <View style={styles.dot} />
                  <Typography variation="body-sm" style={[styles.text, styles.ruleText]}>
                    {rule}
                  </Typography>
                </View>
              ))}
            </View>
          ) : null}

          {offersCoins ? (
            <View style={styles.block}>
              <Typography variation="overline" style={styles.overline}>
                {"What is ThriftCoin?"}
              </Typography>
              <Typography variation="body-sm" style={styles.text}>
                {
                  "Thriftverse's in-app credit. You top it up with eSewa and spend it at checkout like cash. For the campaign you only need to load some — there's nothing to spend. Coins stay in your wallet and can't be withdrawn back to eSewa."
                }
              </Typography>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
  },
  title: { color: colors.ink },
  chevronOpen: { transform: [{ rotate: "180deg" }] },
  body: { paddingHorizontal: spacing.md, paddingBottom: spacing.md, gap: spacing.md },
  block: { gap: 6 },
  overline: { color: colors.inkFaint },
  text: { color: colors.inkSoft },
  rule: { flexDirection: "row", gap: 10 },
  ruleText: { flex: 1 },
  dot: { width: 5, height: 5, borderRadius: 3, marginTop: 8, backgroundColor: colors.amber },
});

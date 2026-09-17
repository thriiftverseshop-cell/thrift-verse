import { FactsTable, OutlinePillButton } from "@/components/_atomic/molecules";
import { Typography } from "@/components/ui/Typography";
import { colors, spacing } from "@/constants/tokens";
import type { PolicyBlock } from "@/lib/policies";
import { useRouter } from "expo-router";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { PolicySectionProps } from "./PolicySection.types";

/** One numbered clause: its heading, then paragraphs, bullets, tables or links. */
export function PolicySection({ section }: PolicySectionProps) {
  const router = useRouter();

  return (
    <View style={styles.section}>
      {/* h5 = 15/21 semibold */}
      <Typography variation="h5" style={styles.title}>
        {section.title}
      </Typography>
      {section.blocks.map((block, index) => (
        <Block key={index} block={block} onLink={(href) => router.push(href as never)} />
      ))}
    </View>
  );
}

function Block({ block, onLink }: { block: PolicyBlock; onLink: (href: string) => void }) {
  if (block.kind === "facts") return <FactsTable facts={block.facts} />;
  if (block.kind === "link") return <OutlinePillButton label={block.label} onPress={() => onLink(block.href)} />;
  if (block.kind === "text")
    return (
      <Typography variation="body-sm" style={styles.body}>
        {block.text}
      </Typography>
    );

  return (
    <View style={styles.bullets}>
      {block.heading ? (
        <Typography variation="label" style={styles.heading}>
          {block.heading}
        </Typography>
      ) : null}
      {block.items.map((item) => (
        <View key={item} style={styles.bullet}>
          <Typography variation="body-sm" style={styles.dot}>
            •
          </Typography>
          <Typography variation="body-sm" style={styles.bulletText}>
            {item}
          </Typography>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm, paddingTop: spacing.sm },
  title: { color: colors.ink },
  // Legal prose reads at a looser line height than the 21 of body-sm.
  body: { color: colors.inkSoft, lineHeight: 23 },
  heading: { color: colors.ink, paddingTop: spacing.xs },
  bullets: { gap: 6 },
  bullet: { flexDirection: "row", gap: spacing.sm },
  dot: { color: colors.inkFaint },
  bulletText: { color: colors.inkSoft, flex: 1, lineHeight: 23 },
});

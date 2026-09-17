import { AccordionList, NoticeCard } from "@/components/_atomic/molecules";
import { Typography } from "@/components/ui/Typography";
import { colors, spacing } from "@/constants/tokens";
import { FAQ_CATEGORIES } from "@/constants/help-content";
import { useLocalSearchParams } from "expo-router";
import React from "react";
import { StyleSheet } from "react-native";
import { SettingsPage } from "../SettingsPage";

/** One help topic and its answers. */
export function FaqCategoryScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const category = FAQ_CATEGORIES.find((c) => c.id === id);

  if (!category) {
    return (
      <SettingsPage title="Help">
        <NoticeCard tone="neutral" title="We couldn't find that topic" lines={["Go back and pick one from Help & support."]} />
      </SettingsPage>
    );
  }

  return (
    <SettingsPage title={category.title}>
      {/* body-sm = 15/21 */}
      <Typography variation="body-sm" style={styles.intro}>
        {category.description}
      </Typography>
      <AccordionList items={category.items.map((item) => ({ id: item.id, question: item.question, answer: item.answer }))} />
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  intro: { color: colors.inkSoft, paddingHorizontal: 6, paddingTop: spacing.xs },
});

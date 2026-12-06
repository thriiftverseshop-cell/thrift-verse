import { AccordionList, ListGroup, ListRow } from "@/components/_atomic/molecules";
import { SettingsFooter } from "@/components/closet-settings";
import { WorkInProgressModal } from "@/components/molecules/WorkInProgressModal";
import { Typography } from "@/components/ui/Typography";
import { colors, spacing } from "@/constants/tokens";
import { FAQ_CATEGORIES, TOP_QUESTIONS } from "@/constants/help-content";
import { Events, track } from "@/lib/analytics/events";
import { SUPPORT_EMAIL, SUPPORT_PHONE } from "@/lib/support";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { Linking, StyleSheet } from "react-native";
import { SettingsPage } from "../SettingsPage";


const SOCIALS = [
  { label: "Instagram", url: "https://www.instagram.com/thriftverse.shop/" },
  { label: "LinkedIn", url: "https://www.linkedin.com/company/thriftverse-shop/" },
  { label: "Facebook", url: "https://www.facebook.com/profile.php?id=61576514767983" },
];

const answerFor = (categoryId: string, questionId: string) =>
  FAQ_CATEGORIES.find((c) => c.id === categoryId)?.items.find((i) => i.id === questionId)?.answer ?? "";

/** Answers first, then the ways to reach a person. */
export function HelpSupportScreen() {
  const router = useRouter();
  const [chatOpen, setChatOpen] = useState(false);
  const open = (url: string) => () => Linking.openURL(url).catch(() => {});

  useEffect(() => {
    track(Events.HELP_OPENED);
  }, []);

  return (
    <SettingsPage title="Help & support">
      {/* body-sm = 15/21 */}
      <Typography variation="body-sm" style={styles.intro}>
        Most answers are here. If yours isn&apos;t, we&apos;re a message away.
      </Typography>

      <ListGroup label="Browse topics">
        {FAQ_CATEGORIES.map((category) => (
          <ListRow
            key={category.id}
            icon="help"
            label={category.title}
            value={`${category.items.length}`}
            onPress={() => router.push({ pathname: "/settings/faq-category", params: { id: category.id } })}
          />
        ))}
      </ListGroup>

      <Typography variation="overline" style={styles.sectionLabel}>
        Top questions
      </Typography>
      <AccordionList
        items={TOP_QUESTIONS.map((q) => ({ id: q.id, question: q.question, answer: answerFor(q.categoryId, q.questionId) }))}
      />

      <ListGroup label="Talk to us">
        {SUPPORT_EMAIL ? <ListRow icon="mail" label="Email us" value={SUPPORT_EMAIL} onPress={open(`mailto:${SUPPORT_EMAIL}`)} /> : null}
        {SUPPORT_PHONE ? <ListRow icon="call" label="Call us" value={SUPPORT_PHONE} onPress={open(`tel:${SUPPORT_PHONE}`)} /> : null}
        <ListRow icon="chevron-right" label="Live chat" value="Coming soon" onPress={() => setChatOpen(true)} />
        <ListRow icon="flag" label="Report a problem" onPress={() => router.push("/settings/report-issue")} />
      </ListGroup>

      <ListGroup label="Follow the community">
        {SOCIALS.map((social) => (
          <ListRow key={social.label} icon="share" label={social.label} onPress={open(social.url)} />
        ))}
      </ListGroup>

      <SettingsFooter links={[]} />

      <WorkInProgressModal visible={chatOpen} featureName="Live chat support" onClose={() => setChatOpen(false)} />
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  intro: { color: colors.inkSoft, paddingHorizontal: 6, paddingTop: spacing.xs },
  sectionLabel: { color: colors.inkFaint, paddingHorizontal: spacing.gutter + 4, marginTop: spacing.sm },
});

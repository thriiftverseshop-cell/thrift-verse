import { ContactCard } from "@/components/_atomic/molecules";
import { SettingsPage } from "@/components/settings-screens/SettingsPage";
import { Typography } from "@/components/ui/Typography";
import { SUPPORT_EMAIL } from "@/lib/support";
import { colors, spacing } from "@/constants/tokens";
import React from "react";
import { Linking, StyleSheet, View } from "react-native";
import { PolicySection } from "../PolicySection";
import type { PolicyPageProps } from "./PolicyPage.types";

/** Every policy renders through here: same chrome, same type, same contact card. */
export function PolicyPage({ doc }: PolicyPageProps) {
  return (
    <SettingsPage title={doc.title}>
      <View style={styles.intro}>
        {/* body-sm = 15/21 */}
        <Typography variation="body-sm" style={styles.lead}>
          {doc.intro}
        </Typography>
        <Typography variation="overline" style={styles.updated}>
          {doc.updated}
        </Typography>
      </View>

      {doc.sections.map((section) => (
        <PolicySection key={section.title} section={section} />
      ))}

      <Typography variation="body-sm" style={styles.contactLead}>
        {doc.contactLead}
      </Typography>
      <ContactCard
        label="Thriftverse"
        name="Support"
        lines={[SUPPORT_EMAIL]}
        actions={[{ label: "Email", icon: "mail", onPress: () => Linking.openURL(`mailto:${SUPPORT_EMAIL}`) }]}
      />
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  intro: { gap: spacing.sm, paddingBottom: spacing.xs },
  lead: { color: colors.ink, lineHeight: 23 },
  updated: { color: colors.inkFaint },
  contactLead: { color: colors.inkSoft, paddingTop: spacing.sm },
});

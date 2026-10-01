import { ListGroup, ListRow, NoticeCard } from "@/components/_atomic/molecules";
import { DeleteModal } from "@/components/data-privacy/DeleteModal";
import { Typography } from "@/components/ui/Typography";
import { colors, spacing } from "@/constants/tokens";
import { useDataPrivacy } from "@/hooks/useDataPrivacy";
import { useIsClosetLayout } from "@/hooks/useIsClosetLayout";
import { useRouter } from "expo-router";
import React from "react";
import { StyleSheet } from "react-native";
import { DataSummarySheet } from "../DataSummarySheet";
import { SettingsPage } from "../SettingsPage";

/** What we hold about you, how to get a copy of it, and how to delete the lot. */
export function DataPrivacyScreen() {
  const router = useRouter();
  const isClosetLayout = useIsClosetLayout();
  const privacy = useDataPrivacy();

  return (
    <SettingsPage title="Data & privacy">
      <NoticeCard
        tone="neutral"
        title="Your data, your call"
        lines={["See what we hold, ask for a copy by email, or delete your account and everything in it."]}
      />

      <ListGroup label="Your data">
        <ListRow icon="user" label="View data summary" onPress={privacy.openSummary} />
        <ListRow icon="mail" label="Request a data export" value="By email" onPress={privacy.requestExport} />
      </ListGroup>

      <ListGroup label="Danger zone">
        <ListRow icon="logout" label="Delete account" tone="danger" onPress={privacy.openDelete} />
      </ListGroup>
      {/* caption = 12/16 */}
      <Typography variation="caption" style={styles.note}>
        Deleting removes your listings, profile and saved details for good. You can&apos;t delete while an order is still
        on its way — finish those first.
      </Typography>

      <DataSummarySheet visible={privacy.summaryOpen} summary={privacy.summary} onClose={privacy.closeSummary} />
      <DeleteModal
        visible={privacy.deleteOpen}
        deleteInfo={privacy.deleteInfo}
        deleteLoading={privacy.deleting}
        onConfirm={privacy.confirmDelete}
        onClose={privacy.closeDelete}
        onViewOrders={() => {
          privacy.closeDelete();
          router.push((isClosetLayout ? "/my-orders" : "/(tabs)/orders?filter=all") as never);
        }}
      />
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  note: { color: colors.inkFaint, paddingHorizontal: 6, paddingBottom: spacing.sm },
});

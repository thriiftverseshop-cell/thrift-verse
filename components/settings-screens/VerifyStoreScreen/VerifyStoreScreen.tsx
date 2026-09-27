import { ActionDock, CheckList, NoticeCard } from "@/components/_atomic/molecules";
import { Typography } from "@/components/ui/Typography";
import { colors, spacing } from "@/constants/tokens";
import { getProfileImageUrl } from "@/lib/storage-helpers";
import type { Profile, VerificationStatus } from "@/lib/types/database";
import { useAppSelector } from "@/store/hooks";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import { SettingsPage } from "../SettingsPage";
import { SubmittedDocuments } from "../SubmittedDocuments";
import { VerificationHero } from "../VerificationHero";
import { VerificationSheet } from "../VerificationSheet";
import { documentsLocked, formatDay, idTypeLabel, maskPan } from "./verificationModels";

/**
 * Verification: the tick on your closet or store. A status hero up top, then
 * what was sent — documents stay editable until approval, then lock and
 * changes go through support. Before anything is sent it's the pitch and the
 * checklist, with the form one tap away.
 */
export function VerifyStoreScreen() {
  const router = useRouter();
  const profile = useAppSelector((s) => s.profile.profile) as Profile | null;
  const [sheetOpen, setSheetOpen] = useState(false);

  const sellerType = profile?.seller_type ?? "";
  const canVerify = sellerType === "store" || sellerType === "closet";
  const isStore = sellerType === "store";

  if (!profile || !canVerify) {
    return (
      <SettingsPage title="Verification">
        <NoticeCard
          tone="neutral"
          title="Verification isn't open yet"
          lines={["Finish setting up your account, then come back to request the tick."]}
        />
      </SettingsPage>
    );
  }

  const status: VerificationStatus = profile.verification_status ?? "unverified";
  const sentSomething = status !== "unverified";
  const locked = documentsLocked(status);
  const resolve = (path: string | null) => (path ? getProfileImageUrl(path) || null : null);

  const documents = [
    { label: isStore ? "Owner ID" : "Government ID", uri: resolve(profile.owner_id_image) },
    ...(isStore ? [{ label: "PAN document", uri: resolve(profile.pan_doc_image) }] : []),
  ];
  const facts = [
    { label: "ID type", value: idTypeLabel(profile.owner_id_type) },
    { label: "PAN", value: isStore ? maskPan(profile.pan_number) : null },
    { label: "Sent", value: formatDay(profile.verification_submitted_at) },
  ].filter((fact): fact is { label: string; value: string } => !!fact.value);

  const dock =
    status === "approved" ? (
      <ActionDock label="Contact support" onPress={() => router.push("/settings/help-support")} />
    ) : status === "rejected" ? (
      <ActionDock label="Fix & resubmit" onPress={() => setSheetOpen(true)} />
    ) : status === "unverified" ? (
      <ActionDock label="Start verification" onPress={() => setSheetOpen(true)} />
    ) : undefined;

  return (
    <SettingsPage title="Verification" dock={dock}>
      <VerificationHero
        status={status}
        isStore={isStore}
        submittedAt={profile.verification_submitted_at}
        verifiedAt={profile.verified_at}
        rejectionReason={profile.verification_rejection_reason}
      />

      {sentSomething ? (
        <View style={styles.block}>
          <SubmittedDocuments
            documents={documents}
            facts={facts}
            link={profile.social_media_link}
            locked={locked}
            onEdit={() => setSheetOpen(true)}
          />
        </View>
      ) : (
        <View style={styles.block}>
          {/* overline = 11/14 bold caps, as on ListGroup */}
          <Typography variation="overline" style={styles.label} accessibilityRole="header">
            What you&apos;ll need
          </Typography>
          <CheckList
            items={[
              { label: "A clear profile photo or logo" },
              { label: "An address and a contact number" },
              { label: "At least 5 listings" },
              { label: "A public social media link" },
              { label: isStore ? "PAN number, owner ID and PAN documents" : "A government-issued ID" },
            ]}
          />
        </View>
      )}

      {locked ? (
        <NoticeCard
          tone="neutral"
          title="Documents are locked once verified"
          lines={["To change your ID or PAN details, contact support and we'll update them for you."]}
        />
      ) : (
        <NoticeCard
          tone="info"
          title="Only for checking who you are"
          lines={["Your documents are used to verify your account and are never shown to buyers."]}
        />
      )}

      {locked ? null : (
        <VerificationSheet visible={sheetOpen} onClose={() => setSheetOpen(false)} rejected={status === "rejected"} />
      )}
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  block: { gap: 10, paddingTop: spacing.sm },
  label: { color: colors.inkFaint, paddingHorizontal: spacing.gutter + 4 },
});

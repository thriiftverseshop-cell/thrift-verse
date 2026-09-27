import { ActionDock, CheckList, NoticeCard } from "@/components/_atomic/molecules";
import { Typography } from "@/components/ui/Typography";
import { colors, spacing } from "@/constants/tokens";
import { useAppSelector } from "@/store/hooks";
import React, { useState } from "react";
import { StyleSheet } from "react-native";
import { SettingsPage } from "../SettingsPage";
import { VerificationSheet } from "../VerificationSheet";

/**
 * Verification: the blue tick on your closet or store. Shows where the
 * request stands, what we check, and opens the form when there's one to send.
 */
export function VerifyStoreScreen() {
  const profile = useAppSelector((s) => s.profile.profile) as any;
  const [sheetOpen, setSheetOpen] = useState(false);

  const sellerType = profile?.seller_type ?? "";
  const canVerify = sellerType === "store" || sellerType === "closet";
  const isStore = sellerType === "store";
  const status = profile?.verification_status ?? "unverified";
  const rejected = status === "rejected";

  if (!canVerify) {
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

  if (status === "approved") {
    return (
      <SettingsPage title="Verification">
        <NoticeCard
          tone="success"
          title={isStore ? "Your store is verified" : "You're verified"}
          lines={["Buyers see the tick next to your name in Explore and on every listing."]}
        />
      </SettingsPage>
    );
  }

  if (status === "pending") {
    return (
      <SettingsPage title="Verification">
        <NoticeCard
          tone="warning"
          title="We're reviewing your request"
          lines={[
            isStore
              ? "This usually takes a couple of days. Your products go live for buyers as soon as it's approved."
              : "This usually takes a couple of days. We'll let you know as soon as it's done.",
          ]}
        />
      </SettingsPage>
    );
  }

  return (
    <SettingsPage
      title="Verification"
      dock={<ActionDock label={rejected ? "Review & resubmit" : "Request verification"} onPress={() => setSheetOpen(true)} />}
    >
      {rejected ? (
        <NoticeCard
          tone="error"
          title="Your last request wasn't approved"
          lines={[profile?.verification_rejection_reason || "Check the details below, then send it again."]}
        />
      ) : null}

      {/* body-sm = 15/21 */}
      <Typography variation="body-sm" style={styles.intro}>
        {isStore
          ? "Buyers only see products from verified stores. Verify to put your listings in front of buyers, with the tick beside your name."
          : "Verified closets get the tick beside their name, so buyers know who they're buying from."}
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

      <VerificationSheet visible={sheetOpen} onClose={() => setSheetOpen(false)} rejected={rejected} />
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  intro: { color: colors.inkSoft, paddingHorizontal: 6, paddingTop: spacing.xs },
});

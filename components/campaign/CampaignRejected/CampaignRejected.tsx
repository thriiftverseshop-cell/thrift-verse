import { LineIcon } from "@/components/_atomic/atoms";
import { NoticeCard } from "@/components/_atomic/molecules";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { colors, radius, spacing } from "@/constants/tokens";
import { formatCampaignDate, formatNpr, REJECTION_FIELD_LABELS, type RejectionField } from "@/lib/campaigns";
import React from "react";
import { StyleSheet, View } from "react-native";
import { CampaignRules } from "../CampaignRules";
import type { CampaignRejectedProps } from "./CampaignRejected.types";

/**
 * An admin disqualified the entry (migration 058). Says why in the admin's
 * own words, then what's left: fix and resubmit while entries are open (same
 * code, and a top-up already paid still counts), or a final decision.
 */
export function CampaignRejected({ campaign, entry, onResubmit }: CampaignRejectedProps) {
  const canFix = entry.canResubmit && campaign.isOpen;
  // The answers the admin flagged, in form order, each with its note.
  const flagged = (Object.keys(REJECTION_FIELD_LABELS) as RejectionField[]).flatMap((key) => {
    const note = entry.rejectionFields[key];
    return note ? [[key, note] as const] : [];
  });
  // A flagged top-up isn't promised to "still count".
  const paid = entry.rejectionFields.topup ? null : entry.topup;

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <View style={styles.mark}>
          <LineIcon name="close" size={28} color={colors.errorText} strokeWidth={2.4} />
        </View>
        {/* h1 = 24 */}
        <Typography variation="h1" style={styles.title} accessibilityRole="header">
          {"Your entry wasn't accepted"}
        </Typography>
        <Typography variation="body-sm" style={styles.subtitle}>
          {`${campaign.name} · code ${entry.code}`}
        </Typography>
      </View>

      <NoticeCard
        tone="error"
        title="Reason from our team"
        lines={[entry.rejectionReason || "Your entry didn't pass our checks."]}
      />

      {flagged.length > 0 ? (
        <View style={styles.fields}>
          {/* overline = 11/14 caps */}
          <Typography variation="overline" style={styles.fieldsTitle}>
            {"What to fix"}
          </Typography>
          {flagged.map(([key, note]) => (
            <View key={key} style={styles.field}>
              <View style={styles.fieldDot} />
              <View style={styles.fieldCopy}>
                <Typography variation="h5" style={styles.fieldLabel}>
                  {REJECTION_FIELD_LABELS[key]}
                </Typography>
                <Typography variation="body-sm" style={styles.fieldNote}>
                  {note}
                </Typography>
              </View>
            </View>
          ))}
        </View>
      ) : null}

      {canFix ? (
        <View style={styles.next}>
          <Typography variation="h5" style={styles.nextTitle}>
            {"Fix it and send it again"}
          </Typography>
          <Typography variation="body-sm" style={styles.nextText}>
            {"Sort out the reason above, then resubmit. You keep the same code and we check it again."}
          </Typography>
          {paid ? (
            <View style={styles.paid}>
              <LineIcon name="check" size={16} color={colors.successText} strokeWidth={2.2} />
              {/* label = 13/18 */}
              <Typography variation="label" style={styles.paidText}>
                {`Your ${formatNpr(paid.amountNpr)} top-up from ${formatCampaignDate(paid.createdAt)} still counts — no need to pay again.`}
              </Typography>
            </View>
          ) : null}
        </View>
      ) : (
        <NoticeCard
          tone="neutral"
          title={entry.canResubmit ? "Entries have closed" : "This decision is final"}
          lines={[
            entry.canResubmit
              ? "The campaign isn't taking entries any more, so this one can't be resubmitted."
              : "This entry can't be resubmitted.",
            paid ? "Your ThriftCoin stays in your wallet to spend on Thriftverse." : "",
          ]}
        />
      )}

      {canFix ? <Button label="Fix & resubmit" size="hero" fullWidth onPress={onResubmit} /> : null}

      <CampaignRules campaign={campaign} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  head: { alignItems: "center", gap: 6, paddingTop: spacing.sm, paddingBottom: spacing.sm },
  mark: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.errorSurface,
  },
  title: { marginTop: spacing.md, color: colors.ink, textAlign: "center" },
  subtitle: { color: colors.inkSoft, textAlign: "center" },
  fields: {
    gap: 12,
    padding: spacing.md,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.errorBorder,
    backgroundColor: colors.white,
  },
  fieldsTitle: { color: colors.inkFaint },
  field: { flexDirection: "row", gap: 10 },
  fieldDot: { width: 6, height: 6, borderRadius: 3, marginTop: 8, backgroundColor: colors.error },
  fieldCopy: { flex: 1, gap: 2 },
  fieldLabel: { color: colors.ink },
  fieldNote: { color: colors.inkSoft },
  next: { gap: 6, padding: spacing.md, borderRadius: radius.card, backgroundColor: colors.canvas },
  nextTitle: { color: colors.ink },
  nextText: { color: colors.inkSoft },
  paid: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radius.img,
    borderWidth: 1,
    backgroundColor: colors.successSurface,
    borderColor: colors.successBorder,
  },
  paidText: { flexShrink: 1, color: colors.successText },
});

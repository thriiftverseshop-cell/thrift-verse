import { BottomSheet } from "@/components/ui/BottomSheet";
import { reportSheetPrivacyLine } from "@/lib/reel-copy";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, radius, spacing } from "@/constants/tokens";
import { useAuth } from "@/contexts/AuthContext";
import { reportReel, type ReelReportReason } from "@/lib/reel-comments";
import React, { useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import type { ReelReportSheetProps } from "./ReelReportSheet.types";

/**
 * Reporting a reel (Flow 04 C3, note 19).
 *
 * The reasons are written as accusations a buyer would actually make — "the
 * video isn't the item for sale" beats "misleading content" — and the note
 * stays optional, because requiring an essay stops people reporting at all.
 * The anonymity promise is up front for the same reason.
 */
const REASONS: { value: ReelReportReason; label: string }[] = [
  { value: "not_the_item", label: "The video isn't the item for sale" },
  { value: "counterfeit", label: "Counterfeit sold as genuine" },
  { value: "offensive", label: "Offensive or unsafe" },
  { value: "not_theirs", label: "Someone else's video" },
  { value: "spam", label: "Spam or a scam" },
];

export function ReelReportSheet({
  visible,
  reelId,
  ownerHandle,
  ownerNoun = "closet",
  onClose,
  onSent,
}: ReelReportSheetProps) {
  const { user } = useAuth();
  const [reason, setReason] = useState<ReelReportReason | null>(null);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);

  const send = async () => {
    if (!reelId || !reason || !user?.id) return;
    setSending(true);
    const ok = await reportReel(reelId, user.id, reason, note);
    setSending(false);
    if (ok) {
      setReason(null);
      setNote("");
      onSent();
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Report this reel"
      subtitle={
        ownerHandle
          ? `Only our team sees this. @${ownerHandle} is never told who reported them.`
          : reportSheetPrivacyLine(ownerNoun)
      }
      footerInScroll
      footer={
        <View style={styles.footer}>
          <Button
            label={sending ? "Sending…" : "Send report"}
            disabled={!reason || sending}
            onPress={send}
          />
          <Button label="Cancel" variant="tertiary" onPress={onClose} />
        </View>
      }
    >
      <View style={styles.body} accessibilityRole="radiogroup">
        {REASONS.map((option) => {
          const selected = reason === option.value;
          return (
            <Pressable
              key={option.value}
              onPress={() => setReason(option.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={option.label}
            >
              <View style={[styles.option, selected && styles.optionOn]}>
                <View style={[styles.radio, selected && styles.radioOn]}>
                  {selected ? <View style={styles.radioDot} /> : null}
                </View>
                <Typography variation="body-xs" style={styles.optionLabel}>
                  {option.label}
                </Typography>
              </View>
            </Pressable>
          );
        })}

        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="Anything else we should know? · optional"
          placeholderTextColor={colors.inkFaint}
          style={styles.note}
          maxLength={500}
          multiline
          accessibilityLabel="Extra details, optional"
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: 9, paddingBottom: spacing.sm },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  optionOn: { borderColor: colors.ink },
  radio: {
    width: 19,
    height: 19,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  radioOn: { borderColor: colors.ink },
  radioDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.ink },
  optionLabel: { flex: 1, fontFamily: fonts.semibold, color: colors.ink },
  note: {
    minHeight: 56,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    borderRadius: radius.img,
    paddingHorizontal: 13,
    paddingTop: 10,
    paddingBottom: 10,
    fontFamily: fonts.medium,
    fontSize: 12.5,
    color: colors.ink,
    textAlignVertical: "top",
  },
  footer: { gap: 8 },
});

import { NoticeCard, type NoticeTone } from "@/components/_atomic/molecules";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, radius } from "@/constants/tokens";
import { Image } from "expo-image";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { RefundCaseCardProps } from "./RefundCaseCard.types";

const STATUS: Record<string, { tone: NoticeTone; title: string; buyer: string; seller: string }> = {
  pending: { tone: "warning", title: "Refund requested", buyer: "Our team is reviewing your request.", seller: "Our team is reviewing the buyer's request." },
  approved: { tone: "info", title: "Refund approved", buyer: "Your refund is being processed.", seller: "The refund was approved." },
  rejected: { tone: "error", title: "Refund not approved", buyer: "This request wasn't approved.", seller: "The request wasn't approved — the sale stands." },
};

/** A refund case on the order (migration 032): status, reason, photos and our team's note. */
export function RefundCaseCard({ refund, role }: RefundCaseCardProps) {
  const status = STATUS[refund.status] ?? STATUS.pending;
  const requested = new Date(refund.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" });

  return (
    <NoticeCard
      tone={status.tone}
      title={status.title}
      lines={[`${role === "buyer" ? status.buyer : status.seller} Requested ${requested}.`, refund.reason ? `Reason: ${refund.reason}` : ""]}
    >
      {refund.photos.length > 0 ? (
        <View style={styles.photos}>
          {refund.photos.map((uri) => (
            <Image key={uri} source={{ uri }} style={styles.photo} contentFit="cover" accessibilityLabel="Refund photo" />
          ))}
        </View>
      ) : null}
      {refund.adminNote ? (
        <View style={styles.note}>
          {/* overline = 11/14 caps · body-sm = 15/21 */}
          <Typography variation="overline" style={styles.noteLabel}>
            Note from our team
          </Typography>
          <Typography variation="body-sm" style={styles.noteText}>
            {refund.adminNote}
          </Typography>
        </View>
      ) : null}
    </NoticeCard>
  );
}

const styles = StyleSheet.create({
  photos: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 6 },
  photo: { width: 64, height: 64, borderRadius: 12, backgroundColor: colors.canvasSunk },
  note: { gap: 2, marginTop: 8, padding: 12, borderRadius: radius.img, backgroundColor: colors.white },
  noteLabel: { color: colors.inkFaint },
  noteText: { fontFamily: fonts.medium, color: colors.ink },
});

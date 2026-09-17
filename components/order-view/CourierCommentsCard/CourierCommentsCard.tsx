import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, iconSizes, radius, typeScale } from "@/constants/tokens";
import dayjs from "dayjs";
import React, { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from "react-native";
import type { CourierCommentsCardProps } from "./CourierCommentsCard.types";

/**
 * Seller ↔ NCM messages about this parcel, collapsed until opened: write a
 * note to the courier and read their replies, newest first.
 */
export function CourierCommentsCard({ open, onToggle, comments, loading, submitting, maxLength, onSend }: CourierCommentsCardProps) {
  const [draft, setDraft] = useState("");
  const send = async () => {
    if (await onSend(draft)) setDraft("");
  };

  return (
    <View style={styles.card}>
      <Pressable onPress={onToggle} accessibilityRole="button" accessibilityState={{ expanded: open }} style={styles.header}>
        <LineIcon name="mail" size={iconSizes.md} color={colors.ink} />
        {/* h4 = 16/22 · label = 13/18 */}
        <Typography variation="h4" style={styles.title}>
          Messages with NCM
        </Typography>
        <Typography variation="label" style={styles.count}>
          {open && comments.length > 0 ? `${comments.length}` : open ? "" : "Open"}
        </Typography>
        <LineIcon name="chevron-down" size={iconSizes.sm} color={colors.inkFaint} strokeWidth={2} />
      </Pressable>

      {open ? (
        <View style={styles.body}>
          <View style={styles.composer}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Write to the courier…"
              placeholderTextColor={colors.inkFaint}
              multiline
              maxLength={maxLength}
              style={styles.input}
              accessibilityLabel="Message to NCM"
            />
            <Pressable onPress={send} disabled={submitting || !draft.trim()} hitSlop={8} accessibilityRole="button" accessibilityLabel="Send">
              <View style={[styles.send, (submitting || !draft.trim()) && styles.sendOff]}>
                {submitting ? <ActivityIndicator size="small" color={colors.white} /> : <LineIcon name="send" size={iconSizes.sm} color={colors.white} strokeWidth={2} />}
              </View>
            </Pressable>
          </View>

          {loading ? (
            <ActivityIndicator color={colors.inkFaint} style={styles.loading} />
          ) : comments.length === 0 ? (
            <Typography variation="body-sm" style={styles.empty}>
              No messages yet.
            </Typography>
          ) : (
            comments.map((comment, i) => {
              const courier = comment.addedBy === "NCM Staff";
              return (
                <View key={`${comment.added_time}-${i}`} style={[styles.message, courier ? styles.fromCourier : styles.fromYou]}>
                  <Typography variation="overline" style={styles.author}>
                    {courier ? "NCM" : "You"} · {dayjs(comment.added_time).format("MMM D, h:mm A")}
                  </Typography>
                  <Typography variation="body-sm" style={styles.text}>
                    {comment.comments}
                  </Typography>
                </View>
              );
            })
          )}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, backgroundColor: colors.white, overflow: "hidden" },
  header: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingVertical: 14 },
  title: { flex: 1, fontFamily: fonts.extrabold, color: colors.ink },
  count: { fontFamily: fonts.bold, color: colors.caramel },
  body: { gap: 10, paddingHorizontal: 16, paddingBottom: 14, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 },
  composer: { flexDirection: "row", alignItems: "flex-end", gap: 8, padding: 6, paddingLeft: 14, borderRadius: radius.card, borderWidth: 1.5, borderColor: colors.lineStrong },
  input: { flex: 1, maxHeight: 110, paddingVertical: 8, fontFamily: fonts.medium, fontSize: typeScale["body-sm"].fontSize, color: colors.ink },
  send: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", backgroundColor: colors.ink },
  sendOff: { opacity: 0.35 },
  loading: { paddingVertical: 8 },
  empty: { color: colors.inkFaint },
  message: { gap: 3, padding: 12, borderRadius: radius.img },
  fromCourier: { backgroundColor: colors.infoSurface },
  fromYou: { backgroundColor: colors.canvas },
  author: { color: colors.inkFaint },
  text: { color: colors.ink },
});

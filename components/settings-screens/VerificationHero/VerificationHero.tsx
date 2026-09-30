import { LineIcon, StatusBadge, type LineIconName } from "@/components/_atomic/atoms";
import { ProgressSteps } from "@/components/_atomic/molecules";
import { VerificationIcon, verificationTone } from "@/components/store-verification";
import { Typography } from "@/components/ui/Typography";
import { alpha, colors, radius } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import { verificationHero, verificationSteps } from "../VerifyStoreScreen/verificationModels";
import type { VerificationHeroProps } from "./VerificationHero.types";

const STORE_PERKS: { icon: LineIconName; label: string }[] = [
  { icon: "eye", label: "Your products show up for buyers" },
  { icon: "shield", label: "The verified tick beside your name" },
  { icon: "heart", label: "Buyers trust verified stores first" },
];

const CLOSET_PERKS: { icon: LineIconName; label: string }[] = [
  { icon: "shield", label: "The verified tick beside your name" },
  { icon: "heart", label: "Buyers know who they're buying from" },
];

/**
 * Top of the Verification screen: the status icon, what that status means, and — once something has been sent — where the request
 * is on its way to live. Tinted per status; the dashed rings echo the
 * Confirmed card on the store Home.
 */
export function VerificationHero({
  status,
  isStore,
  submittedAt,
  verifiedAt,
  rejectionReason,
}: VerificationHeroProps) {
  const tone = verificationTone(status);
  const copy = verificationHero({ status, isStore, submittedAt, verifiedAt });
  const progress = verificationSteps(status);
  const perks = status === "unverified" ? (isStore ? STORE_PERKS : CLOSET_PERKS) : null;

  return (
    <View style={[styles.hero, { backgroundColor: tone.wash, borderColor: tone.line }]}>
      <View style={[styles.ring, styles.ringOuter, { borderColor: alpha(tone.accent, 0.28) }]} />
      <View style={[styles.ring, styles.ringInner, { borderColor: alpha(tone.accent, 0.18) }]} />

      <View style={styles.head}>
        <VerificationIcon status={status} size={64} />
        <StatusBadge label={copy.badge} tone={copy.tone} />
      </View>

      <View style={styles.copy}>
        {/* h2 = 20/26 · body-sm = 15/21 */}
        <Typography variation="h2" style={{ color: tone.text }}>
          {copy.title}
        </Typography>
        <Typography variation="body-sm" style={styles.body}>
          {copy.body}
        </Typography>
      </View>

      {status === "rejected" && rejectionReason ? (
        <View style={[styles.note, { borderColor: tone.line }]}>
          <Typography variation="overline" style={{ color: tone.text }}>
            Reviewer&apos;s note
          </Typography>
          <Typography variation="body-sm" style={styles.noteText}>
            {rejectionReason}
          </Typography>
        </View>
      ) : null}

      {progress ? (
        <View style={styles.steps}>
          <ProgressSteps steps={progress.steps} current={progress.current} />
        </View>
      ) : null}

      {perks ? (
        <View style={styles.perks}>
          {perks.map((perk) => (
            <View key={perk.label} style={styles.perk}>
              <View style={styles.perkIcon}>
                <LineIcon name={perk.icon} size={16} color={tone.accent} strokeWidth={2} />
              </View>
              <Typography variation="body-sm" style={styles.perkText}>
                {perk.label}
              </Typography>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    borderWidth: 1,
    borderRadius: radius.card + 6,
    padding: 20,
    gap: 16,
    overflow: "hidden",
  },
  ring: {
    position: "absolute",
    borderWidth: 1.5,
    borderStyle: "dashed",
  },
  ringOuter: { width: 220, height: 220, borderRadius: 110, top: -110, right: -70 },
  ringInner: { width: 140, height: 140, borderRadius: 70, top: -70, right: -30 },
  head: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  copy: { gap: 6 },
  body: { color: colors.inkSoft },
  note: {
    gap: 4,
    padding: 14,
    borderWidth: 1,
    borderRadius: radius.card,
    backgroundColor: alpha(colors.white, 0.8),
  },
  noteText: { color: colors.ink },
  steps: {
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: radius.card,
    backgroundColor: alpha(colors.white, 0.75),
  },
  perks: { gap: 10 },
  perk: { flexDirection: "row", alignItems: "center", gap: 12 },
  perkIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: alpha(colors.white, 0.85),
  },
  perkText: { flex: 1, color: colors.ink },
});

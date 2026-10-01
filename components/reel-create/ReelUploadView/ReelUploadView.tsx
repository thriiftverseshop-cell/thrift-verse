import { LineIcon } from "@/components/_atomic/atoms";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, radius, spacing } from "@/constants/tokens";
import { formatMb } from "@/lib/reel-rules";
import { Image } from "expo-image";
import React from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import type { ReelUploadViewProps } from "./ReelUploadView.types";

const RING_SIZE = 132;
const RING_RADIUS = 62;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

/**
 * Posting progress and the failure that follows it (Flow 04 R7 / R7b).
 *
 * Video uploads on Nepali mobile data are slow enough that a bare spinner
 * reads as broken, so this shows a real percentage, MB out of MB, and which
 * of the four steps is running. When it fails, the copy's whole job is to say
 * nothing was lost — the file and the details are still on the phone.
 */
export function ReelUploadView({
  coverUri,
  sizeBytes,
  step,
  progress,
  failed,
  error,
  onRetry,
  onDiscard,
  onCancel,
}: ReelUploadViewProps) {
  // The video is the bulk of the work; the cover is a rounding error.
  const overall = failed ? progress : step === "cover" ? 0.05 : step === "video" ? 0.05 + progress * 0.9 : 1;
  const percent = Math.round(overall * 100);

  return (
    <View style={styles.wrap}>
      <View style={styles.ring}>
        <Svg width={RING_SIZE} height={RING_SIZE} style={styles.ringSvg}>
          <Circle
            cx={RING_SIZE / 2}
            cy={RING_SIZE / 2}
            r={RING_RADIUS}
            stroke={colors.canvasSunk}
            strokeWidth={6}
            fill="none"
          />
          <Circle
            cx={RING_SIZE / 2}
            cy={RING_SIZE / 2}
            r={RING_RADIUS}
            stroke={failed ? colors.error : colors.amber}
            strokeWidth={6}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={RING_LENGTH}
            strokeDashoffset={RING_LENGTH * (1 - overall)}
          />
        </Svg>
        <Image
          source={{ uri: coverUri }}
          style={[styles.cover, failed && styles.coverFailed]}
          contentFit="cover"
        />
      </View>

      <Typography variation="h3" style={styles.title}>
        {failed ? `Upload stopped at ${percent}%` : "Posting your reel"}
      </Typography>
      <Typography variation="body-xs" style={styles.subtitle}>
        {failed
          ? error ?? "Your connection dropped. The video, cover and details are saved on this phone."
          : `${percent}% · ${formatMb(sizeBytes * overall)} of ${formatMb(sizeBytes)}`}
      </Typography>

      <View style={styles.steps}>
        <Step done label="Video prepared" note="H.264" />
        <Step
          done={step !== "cover"}
          active={step === "cover" && !failed}
          label="Cover uploaded"
          note={step === "cover" ? "…" : "done"}
        />
        <Step
          done={step === "publishing"}
          active={step === "video" && !failed}
          failed={failed && step === "video"}
          label="Uploading video"
          note={`${Math.round(progress * 100)}%`}
        />
        <Step
          done={false}
          active={step === "publishing" && !failed}
          label="Publishing"
          note={failed ? "waiting" : ""}
        />
      </View>

      {failed ? (
        <View style={styles.actions}>
          <Button
            label="Try again"
            onPress={onRetry}
            icon={<LineIcon name="refresh" size={16} color={colors.white} strokeWidth={2} />}
          />
          <Button label="Discard this reel" variant="secondary" onPress={onDiscard} />
        </View>
      ) : (
        <>
          <View style={styles.keep}>
            <LineIcon name="cloud-up" size={15} color={colors.caramel} />
            <Typography variation="caption" style={styles.keepText}>
              Keep Thriftverse open until this finishes — leaving the app stops the upload.
            </Typography>
          </View>
          <View style={styles.cancel}>
            <Button label="Cancel upload" variant="tertiary" onPress={onCancel} />
          </View>
        </>
      )}
    </View>
  );
}

function Step({
  label,
  note,
  done,
  active,
  failed,
}: {
  label: string;
  note?: string;
  done?: boolean;
  active?: boolean;
  failed?: boolean;
}) {
  return (
    <View style={styles.step}>
      <View
        style={[
          styles.dot,
          done && styles.dotDone,
          active && styles.dotActive,
          failed && styles.dotFailed,
        ]}
      >
        {done ? <LineIcon name="check" size={11} color={colors.white} strokeWidth={3} /> : null}
        {failed ? <LineIcon name="close" size={10} color={colors.error} strokeWidth={3} /> : null}
        {active ? <View style={styles.dotPulse} /> : null}
      </View>
      <Typography
        variation="body-xs"
        style={[styles.stepLabel, !done && !active && !failed && styles.stepLabelTodo]}
      >
        {label}
      </Typography>
      {note ? (
        <Typography variation="caption" style={[styles.stepNote, failed && styles.stepNoteFailed]}>
          {note}
        </Typography>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: "center", paddingTop: 34, paddingHorizontal: spacing.gutter },
  ring: { width: RING_SIZE, height: RING_SIZE, alignItems: "center", justifyContent: "center" },
  // Progress rings start at 12 o'clock, not 3.
  ringSvg: { position: "absolute", transform: [{ rotate: "-90deg" }] },
  cover: { width: 74, height: 106, borderRadius: 14, backgroundColor: colors.canvasSunk },
  coverFailed: { opacity: 0.6 },
  title: { fontFamily: fonts.extrabold, color: colors.ink, marginTop: 18, textAlign: "center" },
  subtitle: {
    color: colors.inkSoft,
    textAlign: "center",
    marginTop: 4,
    maxWidth: 300,
    lineHeight: 18,
  },
  steps: {
    alignSelf: "stretch",
    marginTop: 20,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    overflow: "hidden",
  },
  step: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    backgroundColor: colors.white,
  },
  dot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  dotDone: { backgroundColor: colors.ink, borderColor: colors.ink },
  dotActive: { borderColor: colors.amber, borderWidth: 2 },
  dotFailed: { backgroundColor: colors.errorFill, borderColor: colors.errorBorder },
  dotPulse: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.amber },
  stepLabel: { flex: 1, fontFamily: fonts.semibold, color: colors.ink },
  stepLabelTodo: { color: colors.inkFaint },
  stepNote: { color: colors.inkFaint },
  stepNoteFailed: { color: colors.error, fontFamily: fonts.bold },
  keep: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    alignSelf: "stretch",
    marginTop: 12,
    padding: 10,
    borderRadius: 12,
    backgroundColor: colors.tanWash,
  },
  keepText: { flex: 1, color: colors.caramel, fontFamily: fonts.semibold, lineHeight: 16 },
  cancel: { alignSelf: "stretch", marginTop: 10 },
  actions: { alignSelf: "stretch", marginTop: 16, gap: 8 },
});

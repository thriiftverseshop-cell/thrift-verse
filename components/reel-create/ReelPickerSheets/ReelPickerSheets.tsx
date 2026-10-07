import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { REEL_MAX_MB, REEL_MAX_SECONDS, REEL_MIN_SECONDS, formatDuration } from "@/lib/reel-rules";
import type { VideoRejection } from "@/lib/types/reels";
import React from "react";
import { Linking, StyleSheet, View } from "react-native";
import type { ReelPickerSheetsProps } from "./ReelPickerSheets.types";

/** R4's headline changes with the reason the video was refused. */
export function rejectionCopy(rejection: VideoRejection, durationMs: number) {
  switch (rejection) {
    case "too-long":
      return {
        title: `That video is ${formatDuration(durationMs)}`,
        body: `Reels run ${REEL_MIN_SECONDS} to ${REEL_MAX_SECONDS} seconds. Trim it in your Photos app and pick it again, or choose a shorter one.`,
      };
    case "too-short":
      return {
        title: "That video is too short",
        body: `Reels run ${REEL_MIN_SECONDS} to ${REEL_MAX_SECONDS} seconds — long enough to show the item moving.`,
      };
    case "too-large":
      return {
        title: "That file is too big",
        body: `It's over ${REEL_MAX_MB} MB. A shorter clip, or one recorded at a lower quality, will upload fine.`,
      };
    default:
      return {
        title: "We couldn't read that video",
        body: "It may still be downloading from iCloud, or the format isn't supported. Try another one.",
      };
  }
}

/**
 * The answers a pick can get instead of a posting screen (Flow 04 R3b/R4),
 * plus "add an item first" when there's nothing to tag.
 *
 * Rendered by whichever screen owns the "New reel" entry, so the seller is
 * told why on the screen they tapped.
 */
export function ReelPickerSheets({
  permissionDenied,
  onDismissPermission,
  rejection,
  rejectedDurationMs,
  onDismissRejection,
  noItems,
  onDismissNoItems,
  onPickAgain,
}: ReelPickerSheetsProps) {
  const copy = rejection ? rejectionCopy(rejection, rejectedDurationMs) : null;

  return (
    <>
      <BottomSheet
        visible={permissionDenied}
        onClose={onDismissPermission}
        title="Let Thriftverse see your videos"
        subtitle="Photo access is off, so we can't open your gallery. Turn it on in Settings, then pick your video."
      >
        <View style={styles.actions}>
          <Button
            label="Open Settings"
            onPress={() => {
              onDismissPermission();
              void Linking.openSettings();
            }}
          />
          <Button label="Not now" variant="tertiary" onPress={onDismissPermission} />
        </View>
      </BottomSheet>

      <BottomSheet
        visible={Boolean(rejection)}
        onClose={onDismissRejection}
        title={copy?.title ?? ""}
        subtitle={copy?.body}
      >
        <View style={styles.actions}>
          <Button
            label="Pick another video"
            onPress={() => {
              onDismissRejection();
              void onPickAgain();
            }}
          />
          <Button label="Cancel" variant="tertiary" onPress={onDismissRejection} />
        </View>
      </BottomSheet>

      <BottomSheet
        visible={noItems}
        onClose={onDismissNoItems}
        title="Add an item first"
        subtitle="Every reel tags at least one of your items, so buyers can shop it straight from the video. You don't have an item you can tag yet. List one, then post your reel. Sold and rejected items can't be tagged."
      >
        <View style={styles.actions}>
          <Button label="Okay" onPress={onDismissNoItems} />
        </View>
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  actions: { gap: 8, paddingBottom: 8 },
});

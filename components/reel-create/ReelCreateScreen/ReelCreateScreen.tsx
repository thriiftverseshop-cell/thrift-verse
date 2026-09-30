import { LineIcon } from "@/components/_atomic/atoms";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { alpha, colors, fonts, spacing } from "@/constants/tokens";
import { useReelCreate } from "@/hooks/useReelCreate";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, StatusBar, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ReelDetailsStep } from "../ReelDetailsStep";
import { rejectionCopy } from "../ReelPickerSheets";
import { ReelPreviewStep } from "../ReelPreviewStep";
import { ReelUploadView } from "../ReelUploadView";
import { TagItemsSheet } from "../TagItemsSheet";
import type { ReelCreateScreenProps } from "./ReelCreateScreen.types";

/**
 * Posting a reel, from the video the seller already chose (Flow 04 R5–R7c).
 *
 * The gallery opened back on the profile (useReelPicker), so this screen starts
 * on the work it actually has to show — compressing, then the cover and the
 * caption. Nothing here waits on a picker.
 */
export function ReelCreateScreen({ video: picked }: ReelCreateScreenProps) {
  const router = useRouter();
  // Padding from the insets rather than <SafeAreaView>: this screen is a
  // fullScreenModal, which covers the status bar, and the header was landing
  // under the clock.
  const insets = useSafeAreaInsets();
  const create = useReelCreate(picked);
  const [editStep, setEditStep] = useState<1 | 2>(1);
  const [tagSheetOpen, setTagSheetOpen] = useState(false);

  // Posted: land back on Me → Reels, where the new reel is already at the top.
  useEffect(() => {
    if (create.stage === "done") router.back();
  }, [create.stage, router]);

  const cover = create.coverUri ?? "";
  const busy = create.stage === "uploading";
  const onDetails = create.stage === "edit" && editStep === 2;
  // The video owns the dark screens; the form and the upload progress are
  // drawn on white (Flow 04 R6/R7), so the ground has to follow them.
  const lightScreen = onDetails || busy || create.stage === "failed";
  const lateRejection = useMemo(
    () => (create.rejection ? rejectionCopy(create.rejection, create.rejectedDurationMs) : null),
    [create.rejection, create.rejectedDurationMs]
  );

  return (
    <View
      style={[
        styles.screen,
        lightScreen && styles.screenLight,
        { paddingTop: insets.top, paddingBottom: insets.bottom },
      ]}
    >
      <StatusBar
        barStyle={lightScreen ? "dark-content" : "light-content"}
        backgroundColor={lightScreen ? colors.white : colors.ink}
      />

      <View style={styles.header}>
        {busy ? (
          <View style={styles.headerSpacer} />
        ) : (
          <Pressable
            onPress={() => (editStep === 2 ? setEditStep(1) : router.back())}
            accessibilityRole="button"
            accessibilityLabel={editStep === 2 ? "Back to preview" : "Close"}
            hitSlop={8}
          >
            <View style={[styles.circle, lightScreen && styles.circleLight]}>
              <LineIcon
                name={editStep === 2 ? "chevron-left" : "close"}
                size={17}
                color={lightScreen ? colors.ink : colors.white}
                strokeWidth={2}
              />
            </View>
          </Pressable>
        )}
        <Typography variation="h4" style={[styles.headerTitle, lightScreen && styles.headerTitleLight]}>
          {busy || create.stage === "failed" ? "Posting" : editStep === 2 ? "Details" : "New reel"}
        </Typography>
        <Typography variation="overline" style={[styles.headerStep, lightScreen && styles.headerStepLight]}>
          {create.stage === "edit" ? `${editStep} / 2` : ""}
        </Typography>
      </View>

      {create.stage === "preparing" ? (
        <View style={styles.centre}>
          <ActivityIndicator color={colors.amber} size="large" />
          <Typography variation="h3" style={styles.centreTitle}>
            Getting your video ready
          </Typography>
          <Typography variation="body-xs" style={styles.centreBody}>
            Shrinking it so it plays on every phone
            {create.prepareProgress > 0 ? ` · ${Math.round(create.prepareProgress * 100)}%` : ""}
          </Typography>
        </View>
      ) : null}

      {create.stage === "edit" && create.video ? (
        editStep === 1 ? (
          <ReelPreviewStep
            video={create.video}
            coverIndex={create.coverIndex}
            onPickCover={create.setCoverIndex}
            customCover={create.customCover}
            onPickCustomCover={create.setCustomCover}
            onNext={() => setEditStep(2)}
          />
        ) : (
          <ReelDetailsStep
            coverUri={cover}
            durationMs={create.video.durationMs}
            caption={create.caption}
            onCaption={create.setCaption}
            selected={create.selectedListings}
            onOpenTagSheet={() => setTagSheetOpen(true)}
            onUntag={create.toggleItem}
            onSubmit={create.post}
            submitLabel="Post reel"
            canSubmit={create.canPost}
          />
        )
      ) : null}

      {(busy || create.stage === "failed") && create.video ? (
        <ReelUploadView
          coverUri={cover}
          sizeBytes={create.video.sizeBytes}
          step={create.uploadStep}
          progress={create.uploadProgress}
          failed={create.stage === "failed"}
          error={create.error}
          onRetry={create.retry}
          onDiscard={() => router.back()}
          onCancel={() => router.back()}
        />
      ) : null}

      <TagItemsSheet
        visible={tagSheetOpen}
        listings={create.listings}
        selectedIds={create.selectedIds}
        onToggle={create.toggleItem}
        search={create.tagSearch}
        onClose={() => setTagSheetOpen(false)}
      />

      {/* The picker's checks passed but ours didn't — an unreadable or
          oversized file only the compressor could tell us about. */}
      <BottomSheet
        visible={Boolean(create.rejection)}
        onClose={() => {
          create.dismissRejection();
          router.back();
        }}
        title={lateRejection?.title ?? ""}
        subtitle={lateRejection?.body}
      >
        <View style={styles.sheetActions}>
          <Button
            label="Pick another video"
            onPress={() => {
              create.dismissRejection();
              router.back();
            }}
          />
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  // Dark while the video is the subject; white once the form is.
  screen: { flex: 1, backgroundColor: colors.ink },
  screenLight: { backgroundColor: colors.white },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: spacing.gutter,
    paddingTop: 8,
  },
  headerSpacer: { width: 40 },
  circle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: alpha(colors.white, 0.14),
    alignItems: "center",
    justifyContent: "center",
  },
  circleLight: { backgroundColor: colors.canvas },
  headerTitle: { flex: 1, textAlign: "center", fontFamily: fonts.extrabold, color: colors.white },
  headerTitleLight: { color: colors.ink },
  headerStep: { width: 40, textAlign: "right", color: alpha(colors.white, 0.5) },
  headerStepLight: { color: colors.inkFaint },
  centre: { flex: 1, alignItems: "center", justifyContent: "center", gap: 6, paddingHorizontal: 40 },
  centreTitle: { fontFamily: fonts.extrabold, color: colors.white, marginTop: 14 },
  centreBody: { color: alpha(colors.white, 0.72), textAlign: "center" },
  sheetActions: { gap: 8, paddingBottom: 8 },
});

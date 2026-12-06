import { ActionDock, FormSection, NoticeCard, PhotoStrip } from "@/components/_atomic/molecules";
import { RHFSelect, RHFTextarea } from "@/components/forms/ReactHookForm";
import { SuccessModal } from "@/components/molecules/SuccessModal";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, spacing } from "@/constants/tokens";
import { useToast } from "@/contexts/ToastContext";
import { Events, track } from "@/lib/analytics/events";
import { uploadMultipleImages } from "@/lib/upload-helpers";
import { ISSUE_CATEGORIES, type ReportIssueFormData, reportIssueSchema } from "@/lib/validations/report-issue";
import { clearReportIssueError, submitReportIssue } from "@/store/reportIssueSlice";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { yupResolver } from "@hookform/resolvers/yup";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { Alert, Keyboard, StyleSheet } from "react-native";
import { SettingsPage } from "../SettingsPage";

const MAX_SCREENSHOTS = 3;
const CATEGORY_OPTIONS = ISSUE_CATEGORIES.map((c) => ({ label: c.label, value: c.value as string }));

/** Tell us what went wrong, with screenshots if you have them. */
export function ReportIssueScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const toast = useToast();
  const profile = useAppSelector((s) => s.profile.profile);
  const user = useAppSelector((s) => s.auth.user);
  const [screenshots, setScreenshots] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const { control, handleSubmit, reset } = useForm<ReportIssueFormData>({
    resolver: yupResolver(reportIssueSchema),
    mode: "onTouched",
    defaultValues: { category: "", description: "" },
  });

  const addScreenshot = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Photo access needed", "Allow photo access so you can attach screenshots.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: MAX_SCREENSHOTS - screenshots.length,
      quality: 0.8,
    });
    if (!result.canceled) {
      setScreenshots((current) => [...current, ...result.assets.map((a) => a.uri)].slice(0, MAX_SCREENSHOTS));
    }
  };

  const onSubmit = async (data: ReportIssueFormData) => {
    Keyboard.dismiss();
    setSubmitError(null);
    dispatch(clearReportIssueError());
    setSubmitting(true);
    try {
      let urls: string[] = [];
      if (screenshots.length > 0) {
        const uploads = await uploadMultipleImages(screenshots, "issue-reports", "screenshots");
        urls = uploads.filter((r) => r.success && r.url).map((r) => r.url!);
        if (urls.length < screenshots.length) track(Events.UPLOAD_FAILED);
        if (urls.length < screenshots.length) toast.warning("Some screenshots didn't upload — sending your report anyway.");
      }
      await dispatch(
        submitReportIssue({
          user_id: profile?.id ?? "",
          category: data.category,
          description: data.description,
          screenshot_urls: urls,
          user_email: user?.email ?? "",
        }),
      ).unwrap();
      track(Events.REPORT_ISSUE_SUBMITTED);
      reset();
      setScreenshots([]);
      setSent(true);
    } catch (error: unknown) {
      setSubmitError(typeof error === "string" ? error : "Couldn't send your report. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SettingsPage
      title="Report a problem"
      dock={<ActionDock label={submitting ? "Sending…" : "Send report"} onPress={handleSubmit(onSubmit)} loading={submitting} />}
    >
      {/* body-sm = 15/21 */}
      <Typography variation="body-sm" style={styles.intro}>
        Tell us what happened and we&apos;ll look into it. We usually reply within a day or two.
      </Typography>

      <FormSection label="What went wrong">
        <RHFSelect<ReportIssueFormData>
          control={control}
          name="category"
          label="Type of problem"
          placeholder="Choose one"
          modalTitle="Type of problem"
          options={CATEGORY_OPTIONS}
        />
        <RHFTextarea<ReportIssueFormData>
          control={control}
          name="description"
          label="What happened"
          placeholder="What you did, what you expected, and what happened instead…"
          maxLength={1000}
          numberOfLines={6}
          informationMessage="At least 20 characters. The more detail, the faster we can fix it."
          infoMessageType="secondary"
        />
      </FormSection>

      <FormSection label="Screenshots" hint={`Optional — up to ${MAX_SCREENSHOTS}.`}>
        <PhotoStrip
          uris={screenshots}
          max={MAX_SCREENSHOTS}
          onAdd={addScreenshot}
          onRemove={(index) => setScreenshots((current) => current.filter((_, i) => i !== index))}
          disabled={submitting}
        />
      </FormSection>

      {submitError ? <NoticeCard tone="error" title="Couldn't send your report" lines={[submitError]} /> : null}

      <Typography variation="caption" style={styles.legal}>
        Sending a report means you agree to our{" "}
        <Typography variation="caption" style={styles.link} onPress={() => router.push("/policies/terms")} accessibilityRole="link">
          Terms of Service
        </Typography>
        .
      </Typography>

      <SuccessModal
        visible={sent}
        title="Report sent"
        message="Thanks — our team will look into it and get back to you by email."
        onClose={() => {
          setSent(false);
          router.back();
        }}
      />
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  intro: { color: colors.inkSoft, paddingHorizontal: 6, paddingTop: spacing.xs },
  legal: { color: colors.inkFaint, paddingHorizontal: 6, paddingBottom: spacing.sm },
  link: { fontFamily: fonts.bold, color: colors.caramel },
});

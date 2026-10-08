import { PhoneCountryPrefix } from "@/components/atoms/PhoneCountryPrefix";
import { LineIcon, ProfileAvatar } from "@/components/_atomic/atoms";
import { FormSection, ProgressSteps } from "@/components/_atomic/molecules";
import { RHFCheckbox, RHFInput } from "@/components/forms/ReactHookForm";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { colors, radius, spacing } from "@/constants/tokens";
import { useToast } from "@/contexts/ToastContext";
import { clearCampaignDraft, getCampaignDraft, saveCampaignDraft } from "@/lib/campaign-draft";
import {
  CAMPAIGN_MENTION_POSTS,
  campaignErrorMessage,
  isCampaignWhatsappAvailable,
  localMobile,
  normalizeNepaliMobile,
  resubmitCampaignEntry,
  submitCampaignEntry,
  toProfileUrl,
  type CampaignPlatform,
  REJECTION_FIELD_LABELS,
  type RejectionField,
} from "@/lib/campaigns";
import {
  campaignEntrySchema,
  REEL_URL_PATTERN,
  type CampaignEntryForm as FormValues,
} from "@/lib/validations/campaign-entry";
import { yupResolver } from "@hookform/resolvers/yup";
import * as Haptics from "expo-haptics";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Controller, useForm, type FieldErrors, type FieldPath } from "react-hook-form";
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ActivityPicker } from "../ActivityPicker";
import { CampaignRules } from "../CampaignRules";
import { FollowField } from "../FollowField";
import type { CampaignEntryFormProps } from "./CampaignEntryForm.types";

type Section = "details" | "follow" | "activity" | "confirm";

/** The form field (and its section) an admin-flagged answer marks. */
function flagTarget(key: RejectionField): { name: FieldPath<FormValues>; section: Section } {
  switch (key) {
    case "full_name":
      return { name: "fullName", section: "details" };
    case "whatsapp":
      return { name: "whatsapp", section: "details" };
    case "reel_url":
      return { name: "reelUrl", section: "activity" };
    case "topup":
      return { name: "activity", section: "activity" };
    case "mention":
      return { name: "confirmMentioned", section: "confirm" };
    default:
      return { name: `links.${key}`, section: "follow" };
  }
}

/** Which section a field error lives in, for scrolling to the first one. */
function firstErrorSection(errors: FieldErrors<FormValues>): Section | null {
  if (errors.fullName || errors.whatsapp) return "details";
  if (errors.links) return "follow";
  if (errors.activity || errors.reelUrl) return "activity";
  if (errors.confirmExplored || errors.confirmFollowed || errors.confirmMentioned) return "confirm";
  return null;
}

/**
 * The entry form: four steps on one scroll, with a progress bar that ticks as
 * each is done. Everything the account already knows is filled in — the
 * username isn't even a field — and the ThriftCoin activity is checked against
 * the entrant's real top-ups instead of asking for a transaction code.
 */
export function CampaignEntryForm({
  campaign,
  prefill,
  topup,
  topupUnpaid,
  source,
  header,
  refreshing,
  onRefresh,
  onLoadCoins,
  onCheckPayment,
  onEntered,
  fixing = null,
  draftKey = null,
}: CampaignEntryFormProps) {
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollView>(null);
  const sectionY = useRef<Partial<Record<Section, number>>>({});
  const [submitting, setSubmitting] = useState(false);

  // Fixing a rejected entry: the top-up already behind it is the one that
  // counts, so it's never asked for (or paid) again.
  const paidTopup = fixing?.topup ?? topup;
  const unpaid = !paidTopup && topupUnpaid;
  // "Already paid — still counts", unless the admin flagged that top-up.
  const topupKept = !!fixing?.topup && !fixing.rejectionFields.topup;

  const platforms = Object.keys(campaign.requiredPlatforms) as CampaignPlatform[];
  // The WhatsApp channel isn't a form step: it's offered after entering.
  const hasFollow = platforms.length > 0;
  const mentionPostUrl = CAMPAIGN_MENTION_POSTS[campaign.slug];
  const schema = useMemo(() => campaignEntrySchema(campaign), [campaign]);

  const { control, handleSubmit, watch, setError, clearErrors, getValues, setValue, trigger } = useForm<FormValues>({
    resolver: yupResolver(schema as never),
    mode: "onBlur",
    defaultValues: {
      // A fix starts from what they sent; a first entry from their profile.
      fullName: fixing?.fullName ?? prefill.name,
      whatsapp: localMobile(fixing?.whatsappPhone ?? prefill.phone),
      links: fixing
        ? Object.fromEntries(platforms.flatMap((p) => (fixing.socialLinks[p] ? [[p, fixing.socialLinks[p]]] : [])))
        : {
            ...(campaign.requiredPlatforms.instagram && prefill.instagramHandle
              ? { instagram: prefill.instagramHandle }
              : {}),
            ...(campaign.requiredPlatforms.tiktok && prefill.tiktokHandle ? { tiktok: prefill.tiktokHandle } : {}),
          },
      // A single activity needs no choice; a fix keeps the one they picked; a
      // top-up already made or tried opens on the ThriftCoin card, so its paid
      // / not-complete state shows.
      activity:
        campaign.activities.length === 1
          ? campaign.activities[0]
          : fixing && campaign.activities.includes(fixing.activity)
            ? fixing.activity
            : (paidTopup || unpaid) && campaign.activities.includes("thriftcoins")
              ? "thriftcoins"
              : "",
      reelUrl: fixing?.reelUrl ?? "",
      confirmExplored: false,
      confirmFollowed: false,
      confirmMentioned: false,
    },
  });

  const values = watch();

  // Saved as you go (lib/campaign-draft): answers survive leaving the screen,
  // including Android closing the app during the eSewa top-up. Restore first,
  // then arm the autosave, so an empty form can't overwrite the draft it's
  // about to restore. Without a key (no account yet) nothing is kept.
  const [hydrated, setHydrated] = useState(draftKey === null);
  useEffect(() => {
    if (draftKey === null) return;
    let active = true;
    getCampaignDraft(draftKey).then((draft) => {
      if (!active) return;
      if (draft) {
        for (const [key, value] of Object.entries(draft)) {
          // An activity this campaign no longer offers isn't restored.
          if (key === "activity" && !campaign.activities.includes(value as never)) continue;
          if (value !== undefined) setValue(key as keyof FormValues, value as never, { shouldDirty: false });
        }
      }
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, [draftKey, campaign.activities, setValue]);

  // Debounced: watch fires per keystroke. 600ms batches a burst of typing and
  // still keeps a thought cut short by leaving.
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!hydrated || draftKey === null) return;
    const subscription = watch((draft) => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => saveCampaignDraft(draftKey, draft as FormValues), 600);
    });
    return () => {
      subscription.unsubscribe();
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [hydrated, draftKey, watch]);

  // Progress: "You" is done by being signed in; the rest tick as they're filled.
  const detailsDone =
    values.fullName.trim().length >= 2 && normalizeNepaliMobile(values.whatsapp) !== null;
  const followDone = platforms.every((p) => toProfileUrl(p, values.links?.[p] ?? "") !== null);
  const activityDone =
    (values.activity === "reel" && REEL_URL_PATTERN.test(values.reelUrl.trim())) ||
    (values.activity === "thriftcoins" && paidTopup !== null);
  const steps = hasFollow ? ["You", "Details", "Follow", "Activity"] : ["You", "Details", "Activity"];
  const done = hasFollow ? [true, detailsDone, followDone, activityDone] : [true, detailsDone, activityDone];
  const current = done.indexOf(false) === -1 ? steps.length : done.indexOf(false);

  const scrollTo = useCallback((section: Section | null) => {
    const y = section ? sectionY.current[section] : undefined;
    if (y !== undefined) scrollRef.current?.scrollTo({ y: Math.max(0, y - spacing.md), animated: true });
  }, []);

  // Fixing: put each admin note on the answer it's about, once, and scroll to
  // the first. A note clears like any field error once the answer is fixed.
  const flagsShown = useRef(false);
  useEffect(() => {
    // After the draft is restored, so the marks land on the restored answers.
    if (flagsShown.current || !fixing || !hydrated) return;
    flagsShown.current = true;
    const marks = (Object.keys(REJECTION_FIELD_LABELS) as RejectionField[]).flatMap((key) => {
      const note = fixing.rejectionFields[key];
      if (!note) return [];
      // A channel this campaign no longer asks for has no field to mark.
      if (flagTarget(key).section === "follow" && !platforms.includes(key as CampaignPlatform)) return [];
      return [{ ...flagTarget(key), note }];
    });
    for (const mark of marks) setError(mark.name, { type: "admin", message: mark.note });
    // After the sections have laid out.
    if (marks[0]) setTimeout(() => scrollTo(marks[0].section), 400);
  }, [fixing, hydrated, platforms, setError, scrollTo]);

  // A ticked box has nothing left to fix; it isn't re-checked until submit.
  useEffect(() => {
    if (values.confirmMentioned) clearErrors("confirmMentioned");
  }, [values.confirmMentioned, clearErrors]);

  /** Flags a number that has already entered, once it's well-formed. */
  const checkWhatsapp = async (): Promise<boolean> => {
    const typed = getValues("whatsapp");
    const phone = normalizeNepaliMobile(typed);
    if (!phone) return true;
    const available = await isCampaignWhatsappAvailable(campaign.slug, phone);
    // Ignore a slow answer for a number that has since changed.
    if (getValues("whatsapp") !== typed) return true;
    if (!available) {
      setError("whatsapp", { type: "taken", message: campaignErrorMessage("whatsapp_taken") });
    }
    return available;
  };

  const onValid = async (data: FormValues) => {
    if (data.activity === "thriftcoins" && !paidTopup) {
      setError("activity", {
        type: "topup",
        message: unpaid
          ? "Your payment isn't complete — load ThriftCoin to enter."
          : campaignErrorMessage("topup_required"),
      });
      scrollTo("activity");
      return;
    }

    setSubmitting(true);
    try {
      if (!(await checkWhatsapp())) {
        scrollTo("details");
        return;
      }

      const socialLinks: Partial<Record<CampaignPlatform, string>> = {};
      for (const platform of platforms) {
        const url = toProfileUrl(platform, data.links?.[platform] ?? "");
        if (url) socialLinks[platform] = url;
      }

      const activity = data.activity as "thriftcoins" | "reel";
      const reelUrl = activity === "reel" ? data.reelUrl.trim() : null;
      const send = fixing ? resubmitCampaignEntry : submitCampaignEntry;
      const result = await send(campaign.slug, {
        fullName: data.fullName.trim(),
        whatsapp: normalizeNepaliMobile(data.whatsapp)!,
        socialLinks,
        activity,
        reelUrl,
        source,
      });

      if (result.ok) {
        // Sent: nothing left to restore. Stop a pending autosave re-writing it.
        if (draftKey !== null) {
          if (saveTimer.current) clearTimeout(saveTimer.current);
          clearCampaignDraft(draftKey);
        }
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        onEntered({
          code: result.code,
          fullName: data.fullName.trim(),
          whatsappPhone: result.whatsappPhone,
          activity,
          createdAt: fixing?.createdAt ?? new Date().toISOString(),
          status: "entered",
          rejectionReason: null,
          rejectionFields: {},
          canResubmit: false,
          resubmitCount: fixing ? fixing.resubmitCount + 1 : 0,
          reelUrl,
          socialLinks,
          // The server keeps a fixed entry's top-up whichever activity it's under.
          topup: activity === "thriftcoins" ? paidTopup : (fixing?.topup ?? null),
        });
        return;
      }

      // Put the server's answer on the field it's about, where there is one.
      const message = campaignErrorMessage(result.error, result.field);
      switch (result.error) {
        case "whatsapp_taken":
        case "invalid_phone":
          setError("whatsapp", { type: "server", message });
          scrollTo("details");
          break;
        case "invalid_name":
          setError("fullName", { type: "server", message });
          scrollTo("details");
          break;
        case "invalid_link":
          if (result.field) setError(`links.${result.field}`, { type: "server", message });
          scrollTo("follow");
          break;
        case "invalid_reel_url":
          setError("reelUrl", { type: "server", message });
          scrollTo("activity");
          break;
        case "topup_required":
        case "topup_used":
        case "invalid_activity":
          setError("activity", { type: "server", message });
          scrollTo("activity");
          break;
        case "already_entered":
        case "not_rejected":
          // Refetch shows the entered state with their code.
          onRefresh();
          toast.info(message);
          break;
        default:
          toast.error(message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const onInvalid = (errors: FieldErrors<FormValues>) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    scrollTo(firstErrorSection(errors));
  };

  const at = (section: Section) => (e: { nativeEvent: { layout: { y: number } } }) => {
    sectionY.current[section] = e.nativeEvent.layout.y;
  };

  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.ink} />}
      >
        {header}

        <View style={styles.progress}>
          <ProgressSteps steps={steps} current={current} />
        </View>

        <FormSection label="You">
          <View style={styles.identity}>
            <ProfileAvatar uri={prefill.avatarUri} name={prefill.name || prefill.username} size={40} />
            <View style={styles.identityCopy}>
              <Typography variation="h5" style={styles.identityName} numberOfLines={1}>
                {`@${prefill.username}`}
              </Typography>
              <Typography variation="caption" style={styles.identityHint}>
                {"Entering with your Thriftverse account"}
              </Typography>
            </View>
            <LineIcon name="lock" size={16} color={colors.inkFaint} />
          </View>
        </FormSection>

        <View onLayout={at("details")}>
          <FormSection label="Your details" hint="Winners are contacted on WhatsApp — a wrong number means no prize.">
            <RHFInput
              control={control}
              name="fullName"
              label="Full name"
              placeholder="Your full name"
              autoCapitalize="words"
              autoComplete="name"
            />
            <RHFInput
              control={control}
              name="whatsapp"
              label="WhatsApp number"
              placeholder="98XXXXXXXX"
              keyboardType="phone-pad"
              maxLength={10}
              leftIcon={<PhoneCountryPrefix />}
              onEndEditing={async () => {
                if (await trigger("whatsapp")) await checkWhatsapp();
              }}
            />
          </FormSection>
        </View>

        {hasFollow ? (
          <View onLayout={at("follow")}>
            <FormSection
              label="Follow Thriftverse"
              hint="Tap Follow on each, then add your own handle or profile link so we can check it."
            >
              {platforms.map((platform) => (
                <Controller
                  key={platform}
                  control={control}
                  name={`links.${platform}`}
                  render={({ field, fieldState }) => (
                    <FollowField
                      platform={platform}
                      ourUrl={campaign.requiredPlatforms[platform]!}
                      value={field.value ?? ""}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      error={fieldState.error?.message}
                    />
                  )}
                />
              ))}
            </FormSection>
          </View>
        ) : null}

        <View onLayout={at("activity")}>
          <FormSection
            label={campaign.activities.length > 1 ? "Pick one activity" : "Your activity"}
          >
            <Controller
              control={control}
              name="activity"
              render={({ field, fieldState }) => (
                <ActivityPicker
                  activities={campaign.activities}
                  selected={field.value}
                  onSelect={(activity) => {
                    field.onChange(activity);
                    clearErrors(["activity", "reelUrl"]);
                  }}
                  topup={paidTopup}
                  topupKept={topupKept}
                  topupUnpaid={unpaid}
                  onLoadCoins={onLoadCoins}
                  onCheckPayment={onCheckPayment}
                  error={fieldState.error?.message}
                  reelField={
                    <RHFInput
                      control={control}
                      name="reelUrl"
                      placeholder="https://www.instagram.com/reel/…"
                      autoCapitalize="none"
                      autoCorrect={false}
                      keyboardType="url"
                    />
                  }
                />
              )}
            />
          </FormSection>
        </View>

        <View onLayout={at("confirm")} style={styles.confirm}>
          <RHFCheckbox
            control={control}
            name="confirmExplored"
            label="I've explored products, stores and sellers in the app"
          />
          <RHFCheckbox
            control={control}
            name="confirmFollowed"
            label={
              hasFollow
                ? "I've followed Thriftverse on every channel above"
                : "My details above are correct"
            }
          />
          <RHFCheckbox
            control={control}
            name="confirmMentioned"
            label={
              // One Text with the link nested, so the sentence wraps as one line
              // of copy. Tapping the link opens the post; the rest ticks the box.
              <Typography variation="body" className="font-sans-regular text-input-text">
                {"I've mentioned 3 friends on the "}
                {mentionPostUrl ? (
                  <Typography
                    variation="body"
                    className="text-ink font-sans-regular underline"
                    accessibilityRole="link"
                    onPress={() => Linking.openURL(mentionPostUrl).catch(() => {})}
                  >
                    {`${campaign.name} post`}
                  </Typography>
                ) : (
                  `${campaign.name} post`
                )}
              </Typography>
            }
          />
        </View>

        <CampaignRules campaign={campaign} />
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        {/* caption = 12/16 */}
        <Typography variation="caption" style={styles.footnote}>
          {"One entry per person. Details that don't match your accounts are disqualified."}
        </Typography>
        <Button
          label={fixing ? "Resubmit entry" : "Submit & get my code"}
          size="hero"
          fullWidth
          isLoading={submitting}
          disabled={submitting}
          onPress={handleSubmit(onValid, onInvalid)}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: {
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    gap: spacing.lg,
  },
  progress: { marginTop: -spacing.xs },
  identity: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: radius.card,
    backgroundColor: colors.canvas,
  },
  identityCopy: { flex: 1 },
  identityName: { color: colors.ink },
  identityHint: { color: colors.inkSoft },
  confirm: { gap: 12 },
  footer: {
    gap: 10,
    paddingTop: 12,
    paddingHorizontal: spacing.gutter,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
    backgroundColor: colors.white,
  },
  footnote: { color: colors.inkFaint, textAlign: "center" },
});

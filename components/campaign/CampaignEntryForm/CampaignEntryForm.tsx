import { PhoneCountryPrefix } from "@/components/atoms/PhoneCountryPrefix";
import { LineIcon, ProfileAvatar } from "@/components/_atomic/atoms";
import { FormSection, ProgressSteps } from "@/components/_atomic/molecules";
import { RHFCheckbox, RHFInput } from "@/components/forms/ReactHookForm";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { colors, radius, spacing } from "@/constants/tokens";
import { useToast } from "@/contexts/ToastContext";
import { Events, track } from "@/lib/analytics/events";
import { clearCampaignDraft, getCampaignDraft, saveCampaignDraft } from "@/lib/campaign-draft";
import {
  CAMPAIGN_MENTION_POSTS,
  campaignErrorMessage,
  isCampaignWhatsappAvailable,
  localMobile,
  normalizeNepaliMobile,
  platformSpec,
  resubmitCampaignEntry,
  submitCampaignEntry,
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
  type ScrollViewInstance,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ActivityPicker } from "../ActivityPicker";
import { CampaignRules } from "../CampaignRules";
import type { CampaignEntryFormProps } from "./CampaignEntryForm.types";

type Section = "details" | "activity" | "confirm";

/**
 * The form field (and its section) an admin-flagged answer marks. A flagged
 * channel lands on the "I've followed" box — there's no handle to fix.
 */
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
      return { name: "confirmFollowed", section: "confirm" };
  }
}

/** Which section a field error lives in, for scrolling to the first one. */
function firstErrorSection(errors: FieldErrors<FormValues>): Section | null {
  if (errors.fullName || errors.whatsapp) return "details";
  if (errors.activity || errors.reelUrl) return "activity";
  if (errors.confirmExplored || errors.confirmFollowed || errors.confirmMentioned) return "confirm";
  return null;
}

/**
 * The entry form: three steps on one scroll, with a progress bar that ticks as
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
  footer,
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
  const scrollRef = useRef<ScrollViewInstance>(null);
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
          // Drafts from before 060 carry the follow handles the form no longer asks.
          if (key === "links") continue;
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

  // Started = the entrant's first edit. Restoring a draft or prefilling goes
  // through setValue, which watch reports without type "change".
  const entryStarted = useRef(false);
  useEffect(() => {
    const subscription = watch((_, { type }) => {
      if (type !== "change" || entryStarted.current) return;
      entryStarted.current = true;
      track(Events.CAMPAIGN_ENTRY_STARTED);
    });
    return () => subscription.unsubscribe();
  }, [watch]);

  // Progress: "You" is done by being signed in; the rest tick as they're filled.
  const detailsDone =
    values.fullName.trim().length >= 2 && normalizeNepaliMobile(values.whatsapp) !== null;
  const activityDone =
    (values.activity === "reel" && REEL_URL_PATTERN.test(values.reelUrl.trim())) ||
    (values.activity === "thriftcoins" && paidTopup !== null);
  const steps = ["You", "Details", "Activity"];
  const done = [true, detailsDone, activityDone];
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
    // Channel notes share the "I've followed" box, so they're joined, each
    // named ("Instagram: not following").
    const marks = new Map<FieldPath<FormValues>, { section: Section; notes: string[] }>();
    for (const key of Object.keys(REJECTION_FIELD_LABELS) as RejectionField[]) {
      const note = fixing.rejectionFields[key];
      if (!note) continue;
      const isChannel = (Object.keys(campaign.requiredPlatforms) as string[]).includes(key);
      const target = flagTarget(key);
      // A channel this campaign no longer asks for has nothing to mark.
      if (target.name === "confirmFollowed" && !isChannel) continue;
      const mark = marks.get(target.name) ?? { section: target.section, notes: [] };
      mark.notes.push(isChannel ? `${REJECTION_FIELD_LABELS[key]}: ${note}` : note);
      marks.set(target.name, mark);
    }
    for (const [name, mark] of marks) setError(name, { type: "admin", message: mark.notes.join(" · ") });
    // After the sections have laid out.
    const first = marks.values().next().value;
    if (first) setTimeout(() => scrollTo(first.section), 400);
  }, [fixing, hydrated, campaign.requiredPlatforms, setError, scrollTo]);

  // A ticked box has nothing left to fix; it isn't re-checked until submit.
  useEffect(() => {
    if (values.confirmFollowed) clearErrors("confirmFollowed");
  }, [values.confirmFollowed, clearErrors]);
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

      // No handles: winners are asked for them when contacted (migration 060).
      const socialLinks: Partial<Record<CampaignPlatform, string>> = {};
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
        track(Events.CAMPAIGN_ENTRY_SUBMITTED);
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
              hasFollow ? (
                // Each channel name links to our profile, like the post link below.
                // No handle is asked: winners share theirs when contacted.
                <Typography variation="body" className="font-sans-regular text-input-text">
                  {"I've followed Thriftverse on "}
                  {platforms.map((platform, i) => (
                    <React.Fragment key={platform}>
                      {i === 0 ? "" : i === platforms.length - 1 ? " and " : ", "}
                      <Typography
                        variation="body"
                        className="text-caramel font-sans-regular underline"
                        accessibilityRole="link"
                        onPress={() => Linking.openURL(campaign.requiredPlatforms[platform]!).catch(() => {})}
                      >
                        {platformSpec(platform).label}
                      </Typography>
                    </React.Fragment>
                  ))}
                </Typography>
              ) : (
                "My details above are correct"
              )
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
                    className="text-caramel font-sans-regular underline"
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
        {footer}

        {/* The submit ends the form and scrolls with it, so the keyboard never
            carries it over the fields. */}
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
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
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.sm,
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
  // Full bleed at the end of the scroll; sinks to the bottom of a short form.
  footer: {
    marginTop: "auto",
    marginHorizontal: -spacing.gutter,
    gap: 10,
    paddingTop: 12,
    paddingHorizontal: spacing.gutter,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
    backgroundColor: colors.white,
  },
  footnote: { color: colors.inkFaint, textAlign: "center" },
});

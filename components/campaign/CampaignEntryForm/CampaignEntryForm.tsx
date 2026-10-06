import { PhoneCountryPrefix } from "@/components/atoms/PhoneCountryPrefix";
import { LineIcon, ProfileAvatar } from "@/components/_atomic/atoms";
import { FormSection, ProgressSteps } from "@/components/_atomic/molecules";
import { RHFCheckbox, RHFInput } from "@/components/forms/ReactHookForm";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { colors, radius, spacing } from "@/constants/tokens";
import { useToast } from "@/contexts/ToastContext";
import {
  campaignErrorMessage,
  isCampaignWhatsappAvailable,
  localMobile,
  normalizeNepaliMobile,
  submitCampaignEntry,
  toProfileUrl,
  type CampaignPlatform,
} from "@/lib/campaigns";
import {
  campaignEntrySchema,
  REEL_URL_PATTERN,
  type CampaignEntryForm as FormValues,
} from "@/lib/validations/campaign-entry";
import { yupResolver } from "@hookform/resolvers/yup";
import * as Haptics from "expo-haptics";
import React, { useMemo, useRef, useState } from "react";
import { Controller, useForm, type FieldErrors } from "react-hook-form";
import {
  KeyboardAvoidingView,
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
import { JoinChannelField } from "../JoinChannelField";
import type { CampaignEntryFormProps } from "./CampaignEntryForm.types";

type Section = "details" | "follow" | "activity" | "confirm";

/** Which section a field error lives in, for scrolling to the first one. */
function firstErrorSection(errors: FieldErrors<FormValues>): Section | null {
  if (errors.fullName || errors.whatsapp) return "details";
  if (errors.links || errors.joinedChannel) return "follow";
  if (errors.activity || errors.reelUrl) return "activity";
  if (errors.confirmExplored || errors.confirmFollowed) return "confirm";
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
  topupPending,
  source,
  header,
  refreshing,
  onRefresh,
  onLoadCoins,
  onEntered,
}: CampaignEntryFormProps) {
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollView>(null);
  const sectionY = useRef<Partial<Record<Section, number>>>({});
  const [submitting, setSubmitting] = useState(false);

  const platforms = Object.keys(campaign.requiredPlatforms) as CampaignPlatform[];
  const channelUrl = campaign.whatsappChannelUrl;
  const hasFollow = platforms.length > 0 || !!channelUrl;
  const schema = useMemo(() => campaignEntrySchema(campaign), [campaign]);

  const { control, handleSubmit, watch, setError, clearErrors, getValues, trigger } = useForm<FormValues>({
    resolver: yupResolver(schema as never),
    mode: "onBlur",
    defaultValues: {
      fullName: prefill.name,
      whatsapp: localMobile(prefill.phone),
      links: {
        ...(campaign.requiredPlatforms.instagram && prefill.instagramHandle
          ? { instagram: prefill.instagramHandle }
          : {}),
        ...(campaign.requiredPlatforms.tiktok && prefill.tiktokHandle ? { tiktok: prefill.tiktokHandle } : {}),
      },
      joinedChannel: false,
      // A single activity needs no choice.
      activity: campaign.activities.length === 1 ? campaign.activities[0] : "",
      reelUrl: "",
      confirmExplored: false,
      confirmFollowed: false,
    },
  });

  const values = watch();

  // Progress: "You" is done by being signed in; the rest tick as they're filled.
  const detailsDone =
    values.fullName.trim().length >= 2 && normalizeNepaliMobile(values.whatsapp) !== null;
  const followDone =
    platforms.every((p) => toProfileUrl(p, values.links?.[p] ?? "") !== null) &&
    (!channelUrl || values.joinedChannel);
  const activityDone =
    (values.activity === "reel" && REEL_URL_PATTERN.test(values.reelUrl.trim())) ||
    (values.activity === "thriftcoins" && topup !== null);
  const steps = hasFollow ? ["You", "Details", "Follow", "Activity"] : ["You", "Details", "Activity"];
  const done = hasFollow ? [true, detailsDone, followDone, activityDone] : [true, detailsDone, activityDone];
  const current = done.indexOf(false) === -1 ? steps.length : done.indexOf(false);

  const scrollTo = (section: Section | null) => {
    const y = section ? sectionY.current[section] : undefined;
    if (y !== undefined) scrollRef.current?.scrollTo({ y: Math.max(0, y - spacing.md), animated: true });
  };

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
    if (data.activity === "thriftcoins" && !topup) {
      setError("activity", { type: "topup", message: campaignErrorMessage("topup_required") });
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

      const result = await submitCampaignEntry(campaign.slug, {
        fullName: data.fullName.trim(),
        whatsapp: normalizeNepaliMobile(data.whatsapp)!,
        socialLinks,
        activity: data.activity as "thriftcoins" | "reel",
        reelUrl: data.activity === "reel" ? data.reelUrl.trim() : null,
        source,
      });

      if (result.ok) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        onEntered({
          code: result.code,
          fullName: data.fullName.trim(),
          whatsappPhone: result.whatsappPhone,
          activity: data.activity as "thriftcoins" | "reel",
          createdAt: new Date().toISOString(),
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
              hint={
                platforms.length > 0
                  ? "Tap Follow on each, then add your own handle or profile link so we can check it."
                  : undefined
              }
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
              {channelUrl ? (
                <Controller
                  control={control}
                  name="joinedChannel"
                  render={({ field, fieldState }) => (
                    <JoinChannelField
                      url={channelUrl}
                      joined={field.value}
                      onJoin={() => {
                        field.onChange(true);
                        clearErrors("joinedChannel");
                      }}
                      error={fieldState.error?.message}
                    />
                  )}
                />
              ) : null}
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
                  topup={topup}
                  topupPending={topupPending}
                  onLoadCoins={onLoadCoins}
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
        </View>

        <CampaignRules campaign={campaign} />
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        {/* caption = 12/16 */}
        <Typography variation="caption" style={styles.footnote}>
          {"One entry per person. Details that don't match your accounts are disqualified."}
        </Typography>
        <Button
          label="Submit & get my code"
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

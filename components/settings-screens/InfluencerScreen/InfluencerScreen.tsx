import {
  ActionDock,
  CheckList,
  FactsTable,
  FormSection,
  NoticeCard,
  SegmentedTabs,
} from "@/components/_atomic/molecules";
import { RHFInput, RHFSelect, RHFTextarea } from "@/components/forms/ReactHookForm";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { alpha, colors, fonts, radius, spacing } from "@/constants/tokens";
import { useToast } from "@/contexts/ToastContext";
import { useInfluencerView } from "@/hooks/useInfluencerView";
import { Events, track } from "@/lib/analytics/events";
import { fetchMyInfluencerApplication, submitInfluencerApplication } from "@/lib/influencer-api";
import type { InfluencerApplication } from "@/lib/types/database";
import { INFLUENCER_NICHES, influencerSchema, type InfluencerFormData } from "@/lib/validations/influencer";
import { fetchUserProfile, type HomeMode } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { yupResolver } from "@hookform/resolvers/yup";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { ActivityIndicator, Keyboard, StyleSheet, View } from "react-native";
import { SettingsPage } from "../SettingsPage";
import { influencerFacts, influencerFormDefaults, influencerNotice, verifyFirstNotice } from "./influencerModels";

const NICHE_OPTIONS = INFLUENCER_NICHES.map((niche) => ({ label: niche, value: niche }));

const PERKS = [
  { label: "An Influencer badge and a place in the Founder Circle" },
  { label: "Switch between Buyer view and Seller view any time" },
  { label: "First in line for influencer codes and rewards" },
];

type LoadResult = { ok: true; row: InfluencerApplication | null } | { ok: false; error: string };

const VIEW_TABS:{ value: HomeMode; label: string }[] = [
  { value: "buyer", label: "Buyer view" },
  { value: "seller", label: "Seller view" },
];

/**
 * Influencer (migration 080): apply, see where your application stands, and —
 * once approved — switch between Buyer view and Seller view. The admin panel
 * does the review; approval also puts you in the Founder Circle. Only verified
 * accounts can apply, edit or resubmit (088); the rest are sent to get verified.
 */
export function InfluencerScreen() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const toast = useToast();
  const userId = useAppSelector((s) => s.profile.profile?.id);
  const profileName = useAppSelector((s) => s.profile.profile?.name);
  const isVerified = useAppSelector((s) => s.profile.profile?.is_verified === true);
  const verificationStatus = useAppSelector((s) => s.profile.profile?.verification_status ?? "unverified");
  const { isInfluencer, view, switchTo } = useInfluencerView();

  const [application, setApplication] = useState<InfluencerApplication | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { control, handleSubmit, reset } = useForm<InfluencerFormData>({
    resolver: yupResolver(influencerSchema) as never,
    mode: "onTouched",
    defaultValues: influencerFormDefaults(null),
  });

  // The application and the profile together: approval flips is_influencer
  // on the profile, which is what turns the view switch on.
  const fetchAll = useCallback(async (): Promise<LoadResult> => {
    if (!userId) return { ok: false, error: "Sign in to apply." };
    try {
      const [row] = await Promise.all([fetchMyInfluencerApplication(userId), dispatch(fetchUserProfile(userId))]);
      return { ok: true, row };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : "Couldn't load your application. Try again." };
    }
  }, [dispatch, userId]);

  const apply = useCallback(
    (result: LoadResult) => {
      setLoading(false);
      if (!result.ok) {
        setLoadError(result.error);
        return;
      }
      setLoadError(null);
      setApplication(result.row);
      reset(influencerFormDefaults(result.row));
    },
    [reset],
  );

  useEffect(() => {
    let active = true;
    fetchAll().then((result) => {
      if (active) apply(result);
    });
    return () => {
      active = false;
    };
  }, [fetchAll, apply]);

  const refresh = async () => {
    setRefreshing(true);
    apply(await fetchAll());
    setRefreshing(false);
  };

  const onSubmit = async (data: InfluencerFormData) => {
    Keyboard.dismiss();
    setSubmitError(null);
    setSubmitting(true);
    try {
      const row = await submitInfluencerApplication({
        instagramUrl: data.instagramUrl,
        tiktokUrl: data.tiktokUrl,
        otherUrl: data.otherUrl,
        followerCount: Number(data.followerCount),
        niche: data.niche,
        about: data.about,
      });
      setApplication(row);
      // The creator profile is complete once the application is in (admins approve it later).
      track(Events.CREATOR_PROFILE_COMPLETED, {
        creator_id: userId ?? undefined,
        status: row.status,
        source: application ? "resubmit" : "first_application",
      });
      reset(influencerFormDefaults(row));
      setEditing(false);
      toast.success("Application sent — we'll let you know.");
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "Couldn't send your application. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <SettingsPage title="Influencer">
        <ActivityIndicator color={colors.ink} style={styles.loading} />
      </SettingsPage>
    );
  }

  if (loadError) {
    return (
      <SettingsPage title="Influencer" dock={<ActionDock label="Try again" onPress={refresh} loading={refreshing} />}>
        <NoticeCard tone="error" title="Couldn't load this page" lines={[loadError]} />
      </SettingsPage>
    );
  }

  // ── Approved: badge + Buyer / Seller view ─────────────────────────────────
  if (isInfluencer && !editing) {
    return (
      <SettingsPage title="Influencer" onRefresh={refresh} refreshing={refreshing}>
        <View style={styles.badge}>
          {/* overline = 11/14 caps · h3 = 17/24 */}
          <Typography variation="overline" style={styles.badgeLabel}>
            Influencer
          </Typography>
          <Typography variation="h3" style={styles.badgeName}>
            {profileName ?? "You"}
          </Typography>
        </View>
        <NoticeCard
          tone="success"
          title="You're a Thriftverse influencer"
          lines={["You're in the Founder Circle too. Influencer codes and rewards are coming soon."]}
        />

        <FormSection label="Your view" hint="Buyer view to shop, Seller view to run your listings and orders.">
          <SegmentedTabs<HomeMode>
            tabs={VIEW_TABS}
            value={view}
            onChange={switchTo}
            accessibilityLabel="Buyer view or Seller view"
          />
        </FormSection>

        {application ? (
          <FormSection label="What you sent">
            <FactsTable facts={influencerFacts(application)} />
          </FormSection>
        ) : null}
      </SettingsPage>
    );
  }

  // Not verified: no form, just what to do first.
  const verifyFirst = isVerified ? null : verifyFirstNotice(verificationStatus);
  const verifyDock = verifyFirst ? (
    <ActionDock label={verifyFirst.action} onPress={() => router.push("/settings/verify-store")} />
  ) : null;

  // ── Applied and waiting / turned down: status + what was sent ──────────────
  const notice = application ? influencerNotice(application) : null;
  if (application && notice && (!editing || verifyFirst)) {
    const label = application.status === "pending" ? "Edit application" : "Fix & resubmit";
    return (
      <SettingsPage
        title="Influencer"
        onRefresh={refresh}
        refreshing={refreshing}
        dock={verifyDock ?? <ActionDock label={label} onPress={() => setEditing(true)} />}
      >
        <NoticeCard tone={notice.tone} title={notice.title} lines={notice.lines} />
        {verifyFirst ? <NoticeCard tone={verifyFirst.tone} title={verifyFirst.title} lines={verifyFirst.lines} /> : null}
        <FormSection label="What you sent">
          <FactsTable facts={influencerFacts(application)} />
        </FormSection>
      </SettingsPage>
    );
  }

  // ── Not verified yet: the pitch, and the way to get verified ──────────────
  if (verifyFirst) {
    return (
      <SettingsPage title="Influencer" onRefresh={refresh} refreshing={refreshing} dock={verifyDock}>
        <NoticeCard tone={verifyFirst.tone} title={verifyFirst.title} lines={verifyFirst.lines} />
        {/* body-sm = 15/21 */}
        <Typography variation="body-sm" style={styles.intro}>
          Verified closets and stores that create content about thrifting can apply. We check every application by hand.
        </Typography>
        <CheckList items={PERKS} />
      </SettingsPage>
    );
  }

  // ── The form: first application, an edit, or a resubmit ───────────────────
  // The send button sits at the end of the scroll, not in the dock, so it
  // doesn't ride up on top of the keyboard while typing.
  const resending = !!application;
  return (
    <SettingsPage title="Influencer">
      {resending ? null : (
        <>
          {/* body-sm = 15/21 */}
          <Typography variation="body-sm" style={styles.intro}>
            Create content about thrifting? Apply to be a Thriftverse influencer. We check every application by hand.
          </Typography>
          <CheckList items={PERKS} />
        </>
      )}

      <FormSection label="Your socials" hint="At least one. A link or your @handle is fine.">
        <RHFInput<InfluencerFormData>
          control={control}
          name="instagramUrl"
          label="Instagram"
          placeholder="instagram.com/yourname"
          autoCapitalize="none"
          autoCorrect={false}
        />
        <RHFInput<InfluencerFormData>
          control={control}
          name="tiktokUrl"
          label="TikTok"
          placeholder="tiktok.com/@yourname"
          autoCapitalize="none"
          autoCorrect={false}
        />
        <RHFInput<InfluencerFormData>
          control={control}
          name="otherUrl"
          label="Other (YouTube, Facebook…)"
          placeholder="Link"
          autoCapitalize="none"
          autoCorrect={false}
        />
      </FormSection>

      <FormSection label="Your audience">
        <RHFInput<InfluencerFormData>
          control={control}
          name="followerCount"
          label="Followers (your biggest account)"
          placeholder="e.g. 12500"
          keyboardType="number-pad"
          maxLength={9}
        />
        <RHFSelect<InfluencerFormData>
          control={control}
          name="niche"
          label="What you post about"
          placeholder="Choose one"
          modalTitle="What you post about"
          options={NICHE_OPTIONS}
        />
        <RHFTextarea<InfluencerFormData>
          control={control}
          name="about"
          label="Anything else? (optional)"
          placeholder="Why you'd like to work with Thriftverse…"
          maxLength={500}
          numberOfLines={4}
        />
      </FormSection>

      {submitError ? <NoticeCard tone="error" title="Couldn't send your application" lines={[submitError]} /> : null}

      <Button
        label={submitting ? "Sending…" : resending ? "Send again" : "Send application"}
        onPress={handleSubmit(onSubmit)}
        isLoading={submitting}
        style={styles.submit}
      />

      {resending ? (
        <Typography
          variation="label"
          style={styles.cancel}
          onPress={() => {
            reset(influencerFormDefaults(application));
            setSubmitError(null);
            setEditing(false);
          }}
          accessibilityRole="button"
        >
          Cancel
        </Typography>
      ) : null}
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: spacing.lg },
  intro: { color: colors.inkSoft, paddingHorizontal: 6, paddingTop: spacing.xs },
  badge: {
    alignItems: "center",
    gap: 4,
    paddingVertical: spacing.lg,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: alpha(colors.amber, 0.3),
    backgroundColor: colors.tanWash,
  },
  badgeLabel: { color: colors.caramel },
  badgeName: { fontFamily: fonts.extrabold, color: colors.ink },
  submit: { marginTop: spacing.sm },
  cancel: { alignSelf: "center", color: colors.inkSoft, padding: spacing.sm },
});

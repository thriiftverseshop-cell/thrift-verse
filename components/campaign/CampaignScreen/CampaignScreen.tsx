import { BackTopBar, EmptyState, NoticeCard } from "@/components/_atomic/molecules";
import { AuthPromptModal } from "@/components/guest/AuthPromptModal";
import { Button } from "@/components/ui/Button";
import { colors, spacing } from "@/constants/tokens";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { useCampaign } from "@/hooks/useCampaign";
import { Events, track } from "@/lib/analytics/events";
import { campaignDraftKey } from "@/lib/campaign-draft";
import { campaignOpensLabel, campaignPhase, type CampaignEntry, type CampaignState } from "@/lib/campaigns";
import { getPendingEsewaIntent, isCoinTopupUnpaid } from "@/lib/payments/esewaIntent";
import { useAppSelector } from "@/store/hooks";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Linking, RefreshControl, ScrollView, StatusBar, StyleSheet, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { CampaignEntered } from "../CampaignEntered";
import { CampaignEntryForm } from "../CampaignEntryForm";
import { CampaignHero } from "../CampaignHero";
import { CampaignRejected } from "../CampaignRejected";
import { CampaignRules } from "../CampaignRules";
import { CampaignWelcomeSheet } from "../CampaignWelcomeSheet";
import type { CampaignScreenProps } from "./CampaignScreen.types";

/**
 * A campaign, opened from its home banner. One screen, many states: the entry
 * form while open, the entrant's code once entered (every visit, not just
 * once), the reason and a fix-and-resubmit path when an admin rejected it
 * (058), a sign-in invite for guests, and a notice when closed or coming
 * soon. Shoppers and store accounts enter the same way (migration 057).
 */
export function CampaignScreen({ slug, source, onBack, header, footer }: CampaignScreenProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isGuest, user } = useAuth();
  const toast = useToast();
  const profile = useAppSelector((s) => s.profile.profile);
  const { state, status, refreshing, refresh, markEntered } = useCampaign(slug);
  const [authOpen, setAuthOpen] = useState(false);
  const [welcomeOpen, setWelcomeOpen] = useState(false);

  // Once per campaign per visit, when it has loaded; every focus refetches it.
  const viewedSlug = useRef<string | null>(null);
  const loadedSlug = state?.campaign.slug ?? null;
  useEffect(() => {
    if (!loadedSlug || viewedSlug.current === loadedSlug) return;
    viewedSlug.current = loadedSlug;
    track(Events.CAMPAIGN_VIEWED);
  }, [loadedSlug]);

  const loadCoins = () =>
    router.push({ pathname: "/thriftcoin/buy", params: { returnTo: `/campaign/${slug}` } } as never);

  // How the last top-up went, from the eSewa module state: a booking this app
  // handed to eSewa and never confirmed (the confirm screen can re-ask), and
  // whether the last attempt came back unpaid. Read on every focus — coming
  // back from eSewa or the confirm screen is when they change.
  const [payment, setPayment] = useState({ unconfirmed: false, unpaid: false });
  useFocusEffect(
    useCallback(() => {
      setPayment({ unconfirmed: getPendingEsewaIntent()?.kind === "coin", unpaid: isCoinTopupUnpaid() });
    }, []),
  );
  const unconfirmedTopup = payment.unconfirmed;
  const checkPayment = () => router.push("/payment/callback" as never);

  // Fixing a rejected entry: the form, prefilled, in place of the rejection.
  const [fixing, setFixing] = useState(false);

  const onEntered = (entry: CampaignEntry) => {
    markEntered(entry);
    if (fixing) {
      setFixing(false);
      toast.success("Resubmitted — we'll check your entry again");
    } else {
      setWelcomeOpen(true);
    }
  };

  const refreshControl = (
    <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.ink} />
  );

  /** Hero + notice + rules in a plain scroll, with an optional pinned action. */
  const notice = (s: CampaignState, body: React.ReactNode, action?: React.ReactNode) => (
    <>
      <ScrollView contentContainerStyle={styles.content} refreshControl={refreshControl} showsVerticalScrollIndicator={false}>
        {header ?? <CampaignHero campaign={s.campaign} />}
        {body}
        <CampaignRules campaign={s.campaign} defaultOpen />
        {footer}
      </ScrollView>
      {action ? <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>{action}</View> : null}
    </>
  );

  const body = () => {
    if (!state) {
      if (status === "loading") {
        return (
          <View style={styles.center}>
            <ActivityIndicator color={colors.ink} />
          </View>
        );
      }
      return (
        <View style={styles.center}>
          <EmptyState
            icon={status === "not_found" ? "flag" : "refresh"}
            title={status === "not_found" ? "This campaign isn't available" : "Couldn't load the campaign"}
            description={
              status === "not_found"
                ? "It may have ended or the link is wrong."
                : status === "offline"
                  ? "You're offline. Check your connection and try again."
                  : "Something went wrong. Please try again."
            }
          />
          {status !== "not_found" ? (
            <Button label="Try again" variant="secondary" size="compact" onPress={refresh} />
          ) : null}
        </View>
      );
    }

    const { campaign } = state;

    /** The entry form — fresh, or fixing a rejected entry. */
    const entryForm = (p: NonNullable<typeof profile>, rejected: CampaignEntry | null) => (
      <CampaignEntryForm
        campaign={campaign}
        prefill={{
          name: p.name ?? "",
          phone: p.phone_number ?? "",
          username: p.store_username,
          avatarUri: p.profile_image,
        }}
        topup={state.topup}
        topupUnpaid={state.topupPending || unconfirmedTopup || payment.unpaid}
        source={source}
        header={
          <>
            {header ?? <CampaignHero campaign={campaign} />}
            {rejected ? (
              <NoticeCard
                tone="error"
                title="What to fix"
                lines={[rejected.rejectionReason || "Your entry didn't pass our checks."]}
              />
            ) : null}
          </>
        }
        refreshing={refreshing}
        onRefresh={refresh}
        onLoadCoins={loadCoins}
        onCheckPayment={unconfirmedTopup ? checkPayment : undefined}
        onEntered={onEntered}
        fixing={rejected}
        draftKey={user ? campaignDraftKey(campaign.slug, user.id, !!rejected) : null}
        footer={footer}
      />
    );

    // Rejected by an admin: the reason, then fix-and-resubmit or final.
    if (state.entry?.status === "rejected") {
      if (fixing && profile && state.entry.canResubmit && campaign.isOpen) {
        return entryForm(profile, state.entry);
      }
      return (
        <ScrollView contentContainerStyle={styles.content} refreshControl={refreshControl} showsVerticalScrollIndicator={false}>
          {header}
          <CampaignRejected campaign={campaign} entry={state.entry} onResubmit={() => setFixing(true)} />
          {footer}
        </ScrollView>
      );
    }

    // Entered: always show the code, even after the campaign closes.
    if (state.entry) {
      return (
        <ScrollView contentContainerStyle={styles.content} refreshControl={refreshControl} showsVerticalScrollIndicator={false}>
          {header}
          <CampaignEntered
            campaign={campaign}
            entry={state.entry}
            username={profile?.store_username ?? null}
          />
          {footer}
        </ScrollView>
      );
    }

    if (!campaign.isOpen) {
      const ended = campaignPhase(campaign) === "ended";
      const opens = campaignOpensLabel(campaign);
      return notice(
        state,
        <NoticeCard
          tone={ended ? "neutral" : "info"}
          title={ended ? "Entries are closed" : "Coming soon"}
          lines={
            ended
              ? ["Thanks to everyone who took part. Winners are announced on our WhatsApp channel."]
              : [
                  opens === "Opening soon" ? "Entries open soon." : `Entries ${opens.toLowerCase()}.`,
                  campaign.whatsappChannelUrl
                    ? "Join our WhatsApp channel to hear the moment it opens."
                    : "Check back here when entries open.",
                ]
          }
        />,
        campaign.whatsappChannelUrl ? (
          <Button
            label={ended ? "Follow on WhatsApp" : "Join our WhatsApp channel"}
            size="hero"
            fullWidth
            onPress={() =>
              Linking.openURL(campaign.whatsappChannelUrl!)
                .then(() => track(Events.CAMPAIGN_WHATSAPP_JOINED))
                .catch(() => {})
            }
          />
        ) : undefined,
      );
    }

    if (isGuest || !profile) {
      return notice(
        state,
        <NoticeCard
          tone="info"
          title="Sign in to enter"
          lines={["Entries are tied to your Thriftverse account, so your details fill in for you."]}
        />,
        <Button label="Sign in to enter" size="hero" fullWidth onPress={() => setAuthOpen(true)} />,
      );
    }

    return entryForm(profile, null);
  };

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar barStyle="dark-content" />
      {/* Back from fixing a rejected entry returns to the rejection, not out. */}
      <BackTopBar title={state?.campaign.name ?? ""} onBack={fixing ? () => setFixing(false) : onBack} />
      {body()}

      <AuthPromptModal
        visible={authOpen}
        title="Sign in to enter"
        description="Your Thriftverse account fills in your entry and keeps your code safe."
        returnTo={`/campaign/${slug}`}
        onClose={() => setAuthOpen(false)}
      />
      {state?.entry ? (
        <CampaignWelcomeSheet
          visible={welcomeOpen}
          campaign={state.campaign}
          entry={state.entry}
          onClose={() => setWelcomeOpen(false)}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Flow 01 sits on white; the rest of the app uses canvas.
  screen: { flex: 1, backgroundColor: colors.white },
  content: {
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md, padding: spacing.lg },
  footer: {
    paddingTop: 12,
    paddingHorizontal: spacing.gutter,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
    backgroundColor: colors.white,
  },
});

import { LineIcon, StatusBadge } from "@/components/_atomic/atoms";
import { BackTopBar, CalloutCard, ListGroup, ListRow } from "@/components/_atomic/molecules";
import { SettingsFooter } from "@/components/closet-settings/SettingsFooter";
import { SwitchToClosetSheet } from "@/components/open-store";
import { ActionModal } from "@/components/ui/ActionModal";
import { colors, spacing } from "@/constants/tokens";
import { useAuth } from "@/contexts/AuthContext";
import { useInfluencerView } from "@/hooks/useInfluencerView";
import { useInfluencerEnabled, useIsStoreAccount } from "@/hooks/useIsClosetLayout";
import { useOpenTab } from "@/hooks/useOpenTab";
import { useStoreSettings } from "@/hooks/useStoreSettings";
import { useSwitchToCloset } from "@/hooks/useSwitchToCloset";
import { useRouter } from "expo-router";
import React, { useCallback } from "react";
import { ScrollView, StatusBar, StyleSheet } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { CodeChip } from "../CodeChip";
import { DetailRow } from "../DetailRow";

/**
 * Store Settings (store accounts), behind the Profile gear.
 * Laid out like the closet Settings: Sales, the public-profile preview,
 * Account, the Founder dashboard (flagged), Privacy & security, Support with
 * Log out, and policies + version in the footer. Every screen the old store
 * Settings reached is still here. Row values and log-out live in
 * useStoreSettings. "Switch to a Closet" is the way back for someone who
 * picked store by mistake and only noticed after finishing setup.
 */
export function StoreSettings() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const settings = useStoreSettings();
  const { user } = useAuth();
  // Settings is pushed over the tabs: go back down to them, don't stack more.
  const openTab = useOpenTab();
  const closet = useSwitchToCloset(useCallback(() => openTab("/(tabs)/home"), [openTab]));
  const influencer = useInfluencerView();
  const influencerEnabled = useInfluencerEnabled();
  const isStoreAccount = useIsStoreAccount();
  const go = (href: string) => () => router.push(href as never);
  const policy = (href: string) => () => router.navigate(href as never);

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar barStyle="dark-content" />
      <BackTopBar title="Settings" onBack={() => router.back()} />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.lg }]}
        showsVerticalScrollIndicator={false}
      >
        <ListGroup label="Sales" style={styles.group}>
          <ListRow icon="wallet" label="Earnings" value={settings.earningsNote} onPress={() => openTab("/(tabs)/earnings")} />
          <ListRow icon="chart" label="Performance" onPress={go("/performance")} />
<<<<<<< Updated upstream
          <ListRow icon="search" label="Looking for?" value="Items shoppers want" onPress={go("/buyer-requests")} />
=======
          <ListRow icon="coins" label="Coin history" onPress={go("/thriftcoin/history")} />
>>>>>>> Stashed changes
          {settings.reelsEnabled ? (
            <ListRow icon="video" label="Reel studio" value={settings.reelsNote} onPress={go("/reel/studio")} />
          ) : null}
          <DetailRow
            icon="tag"
            label="Offer code"
            note={settings.offer.note}
            value={settings.offer.code ? <CodeChip code={settings.offer.code} /> : "No code set"}
            valueLabel={settings.offer.code ?? undefined}
            onPress={go("/settings/offer-code")}
          />
        </ListGroup>

        {/* Stores don't get a Buyer view — only their own page as buyers see it. */}
        {user ? (
          <CalloutCard
            title="Public profile"
            description="See your store the way buyers see it."
            actionLabel="View"
            onPress={go(`/store/${user.id}`)}
          />
        ) : null}

        <ListGroup label="Account" style={styles.group}>
          <ListRow icon="user" label="Edit profile" onPress={go("/settings/edit-profile")} />
          <ListRow icon="card" label="Payment method" value={settings.paymentNote} onPress={go("/settings/payment-method")} />
          <DetailRow
            icon="check"
            label="Store verification"
            value={<StatusBadge label={settings.verification.label} tone={settings.verification.tone} style={styles.badge} />}
            valueLabel={settings.verification.label}
            onPress={go("/settings/verify-store")}
          />
          {influencerEnabled ? (
            <ListRow
              icon="video"
              label="Influencer"
              value={influencer.isInfluencer ? "Active" : "Apply"}
              valueTone={influencer.isInfluencer ? "faint" : "caramel"}
              onPress={go("/settings/influencer")}
            />
          ) : null}
          {influencer.isInfluencer ? (
            <ListRow
              icon="refresh"
              label="Switch to Buyer view"
              value="Influencer"
              onPress={() => influencer.switchTo("buyer")}
            />
          ) : null}
          {/* An influencer's closet in Seller view isn't a store — nothing to switch back. */}
          {isStoreAccount ? (
            <ListRow icon="refresh" label="Switch to a Closet" value="Not a store?" onPress={closet.openSheet} />
          ) : null}
          {settings.referralCode ? (
            <DetailRow
              icon="refer"
              label="Referral code"
              value={<CodeChip code={settings.referralCode} />}
              valueLabel={settings.referralCode}
              onPress={go("/settings/referral-code")}
            />
          ) : null}
        </ListGroup>

        {settings.showFounderCircle ? (
          <CalloutCard
            title="Founder dashboard"
            description="Manage your premium archival tools"
            actionLabel="Open"
            onPress={go("/settings/founder-circle")}
          />
        ) : null}

        <ListGroup label="Privacy & security" style={styles.group}>
          <ListRow
            icon="lock"
            label="Change password"
            value={settings.passwordNote}
            showChevron={settings.canChangePassword}
            onPress={go("/settings/change-password")}
          />
          <ListRow icon="shield" label="Data & privacy" onPress={go("/settings/data-privacy")} />
        </ListGroup>

        <ListGroup label="Support" style={styles.group}>
          <ListRow icon="help" label="Help & support" onPress={go("/settings/help-support")} />
          <ListRow icon="flag" label="Report a problem" onPress={go("/settings/report-issue")} />
          <ListRow icon="logout" label="Log out" tone="danger" onPress={settings.openSignOut} />
        </ListGroup>

        <SettingsFooter
          links={[
            { label: "Privacy", onPress: policy("/policies/privacy") },
            { label: "Terms", onPress: policy("/policies/terms") },
            { label: "Refunds", onPress: policy("/policies/refund") },
          ]}
        />
      </ScrollView>

      <SwitchToClosetSheet
        visible={closet.open}
        switching={closet.switching}
        error={closet.error}
        onConfirm={closet.confirm}
        onClose={closet.closeSheet}
      />

      <ActionModal
        visible={settings.signOutOpen}
        icon={<LineIcon name="logout" size={24} color={colors.ink} />}
        title="Log out?"
        description="You'll need to sign in again to manage your store, orders and payouts."
        primaryLabel={settings.signingOut ? "Logging out…" : "Log out"}
        secondaryLabel="Stay signed in"
        onPrimary={settings.confirmSignOut}
        onSecondary={settings.closeSignOut}
        primaryLoading={settings.signingOut}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Flow 01 sits on white; the rest of the app uses canvas.
  screen: { flex: 1, backgroundColor: colors.white },
  // No side padding here: groups take the gutter themselves and CalloutCard
  // already carries it, so every card lines up on the same 18pt edge.
  content: { gap: spacing.lg, paddingTop: spacing.lg },
  group: { paddingHorizontal: spacing.gutter },
  badge: { alignSelf: "center" },
});

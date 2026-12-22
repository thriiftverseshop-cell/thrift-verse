import { CoinBadge, LineIcon } from "@/components/_atomic/atoms";
import {
  BackTopBar,
  CalloutCard,
  ListGroup,
  ListRow,
} from "@/components/_atomic/molecules";
import { ActionModal } from "@/components/ui/ActionModal";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, spacing } from "@/constants/tokens";
import { useAuth } from "@/contexts/AuthContext";
import { useClosetSettings } from "@/hooks/useClosetSettings";
import { useInfluencerView } from "@/hooks/useInfluencerView";
import { useInfluencerEnabled } from "@/hooks/useIsClosetLayout";
import { useStartStore } from "@/hooks/useStartStore";
import { formatCount } from "@/lib/format-count";
import { useRouter } from "expo-router";
import React from "react";
import { ScrollView, StatusBar, StyleSheet, View } from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { SettingsFooter } from "../SettingsFooter";

/**
 * Closet Settings (Flow 01 F) — the old Me, one level down behind the gear.
 * Money, the next seller-ladder rung, Selling (earnings, performance, payouts
 * and offers, once selling is set up), then Account and App. Every screen the
 * old Settings reached is still here; policies moved to the footer. Store
 * accounts never land here — they have Store Settings.
 */
export function ClosetSettings() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const settings = useClosetSettings();
  const influencer = useInfluencerView();
  const influencerEnabled = useInfluencerEnabled();
  const startStore = useStartStore();
  const { user } = useAuth();
  const go = (href: string) => () => router.push(href as never);

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar barStyle="dark-content" />
      <BackTopBar title="Settings" onBack={() => router.back()} />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          {
            paddingBottom: insets.bottom + spacing.lg,
            paddingHorizontal: spacing.lg,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <ListGroup label="Money">
          <ListRow
            icon="coins"
            label="Thrift Coins"
            value={
              <View style={styles.coins}>
                <CoinBadge />
                <Typography variation="label" style={styles.coinText}>
                  {formatCount(settings.coins)}
                </Typography>
              </View>
            }
            onPress={go("/thriftcoin/buy")}
          />
          <ListRow icon="clock" label="Coin history" onPress={go("/thriftcoin/history")} />
          <ListRow
            icon="pin"
            label="Address"
            value={settings.addressNote}
            onPress={go("/settings/edit-profile")}
          />
        </ListGroup>

        {settings.sellerReady ? (
          <CalloutCard
            title="Start a Store"
            description="Storefront, dashboard & payouts for serious sellers"
            actionLabel="Open"
            onPress={startStore}
            style={styles.callout}
          />
        ) : (
          <CalloutCard
            title="Start selling"
            description="Set up payouts to list pieces under your @handle"
            actionLabel="Set up"
            onPress={go("/(auth)/signup-step4?mode=seller-setup")}
            style={styles.callout}
          />
        )}

        {settings.sellerReady ? (
          <ListGroup label="Selling">
            <ListRow
              icon="wallet"
              label="Earnings"
              value={settings.earningsNote}
              onPress={go("/(tabs)/earnings")}
            />
            <ListRow
              icon="chart"
              label="Performance"
              onPress={go("/performance")}
            />
            <ListRow
              icon="search"
              label="Looking for?"
              value="Items shoppers want"
              onPress={go("/buyer-requests")}
            />
            <ListRow
              icon="card"
              label="Payment method"
              value={settings.paymentNote}
              onPress={go("/settings/payment-method")}
            />
            <ListRow
              icon="tag"
              label="Offer code"
              value={settings.offerNote}
              onPress={go("/settings/offer-code")}
            />
          </ListGroup>
        ) : null}

        <ListGroup label="Account">
          <ListRow
            icon="user"
            label="Edit profile"
            onPress={go("/settings/edit-profile")}
          />
          {/* Your own page as everyone else sees it — the public closet screen. */}
          {user ? (
            <ListRow
              icon="eye"
              label="Public profile"
              value="See how others see you"
              onPress={go(`/store/${user.id}`)}
            />
          ) : null}
          <ListRow
            icon="heart"
            label="Shopping picks"
            value={settings.picksNote}
            onPress={go("/preferences")}
          />
          <ListRow
            icon="check"
            label="Get verified"
            value={settings.verificationNote}
            onPress={go("/settings/verify-store")}
          />
          <ListRow
            icon="lock"
            label="Change password"
            value={settings.passwordNote}
            onPress={go("/settings/change-password")}
          />
          <ListRow
            icon="shield"
            label="Data & privacy"
            onPress={go("/settings/data-privacy")}
          />
          {influencerEnabled ? (
            <ListRow
              icon="video"
              label="Influencer"
              value={influencer.rowNote}
              valueTone={influencer.canApply ? "caramel" : "faint"}
              onPress={go("/settings/influencer")}
            />
          ) : null}
          {influencer.isInfluencer ? (
            <ListRow
              icon="refresh"
              label="Switch to Seller view"
              value="Influencer"
              onPress={() => influencer.switchTo("seller")}
            />
          ) : null}
          {settings.showFounderCircle ? (
            <ListRow
              icon="gem"
              label="Founder Circle"
              onPress={go("/settings/founder-circle")}
            />
          ) : null}
        </ListGroup>

        <ListGroup label="App">
          <ListRow
            icon="bell"
            label="Notifications"
            onPress={go("/notifications")}
          />
          <ListRow
            icon="help"
            label="Help & support"
            onPress={go("/settings/help-support")}
          />
          <ListRow
            icon="flag"
            label="Report a problem"
            onPress={go("/settings/report-issue")}
          />
          {settings.showReferral ? (
            <ListRow
              icon="refer"
              label="Refer a friend"
              value="Share your code"
              valueTone="caramel"
              onPress={go("/settings/referral-code")}
            />
          ) : null}
          <ListRow
            icon="logout"
            label="Log out"
            tone="danger"
            onPress={settings.openSignOut}
          />
        </ListGroup>

        <SettingsFooter
          links={[
            { label: "Privacy", onPress: go("/policies/privacy") },
            { label: "Terms", onPress: go("/policies/terms") },
            { label: "Refunds", onPress: go("/policies/refund") },
          ]}
        />
      </ScrollView>

      <ActionModal
        visible={settings.signOutOpen}
        icon={<LineIcon name="logout" size={24} color={colors.ink} />}
        title="Log out?"
        description="You'll need to sign in again to see your closet, saved finds and orders."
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
  content: { gap: spacing.lg, paddingTop: spacing.lg },
  // The scroll already pads the sides, so drop CalloutCard's own gutter or
  // the card sits narrower than the groups around it.
  callout: { marginHorizontal: 0 },
  coins: { flexDirection: "row", alignItems: "center", gap: 6 },
  coinText: { fontFamily: fonts.extrabold, color: colors.caramel },
});

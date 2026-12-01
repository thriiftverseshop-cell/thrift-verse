import { LineIcon } from "@/components/_atomic/atoms";
import { BackTopBar, EmptyState, OutlinePillButton } from "@/components/_atomic/molecules";
import { GuestGate } from "@/components/guest/GuestGate";
import { ActionModal } from "@/components/ui/ActionModal";
import { colors, spacing } from "@/constants/tokens";
import { useAuth } from "@/contexts/AuthContext";
import { usePriceOfferThread } from "@/hooks/usePriceOffers";
import { formatRupees } from "@/lib/format-currency";
import { statusTone, turnLabel, type PriceOfferAction } from "@/lib/price-offer-rules";
import { getProductImageUrl } from "@/lib/storage-helpers";
import { useRouter } from "expo-router";
import React, { useRef, useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, StatusBar, StyleSheet, View, type ScrollViewInstance } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MakeOfferSheet } from "../MakeOfferSheet";
import { OfferActionBar } from "../OfferActionBar";
import { OfferBubble } from "../OfferBubble";
import { OfferProductCard } from "../OfferProductCard";
import { eventBubbleText, eventSystemText, eventTime, isSystemEvent, offerCheckoutHref, offerDeadline } from "../offerModels";
import type { OfferThreadScreenProps } from "./OfferThreadScreen.types";

type Confirmable = "reject" | "withdraw";

/**
 * One negotiation (`/offers/[id]`), chat style but with no text box: the item
 * on top, every offer, counter and answer as a bubble (mine right, theirs
 * left, what the app did centred), and the buttons allowedActions gives me
 * docked at the bottom. It refreshes on focus, on pull, and live when the
 * other side acts.
 */
export function OfferThreadScreen({ offerId }: OfferThreadScreenProps) {
  const router = useRouter();
  const { isGuest } = useAuth();
  const offer = usePriceOfferThread(offerId);
  const { thread, role, actions, busy } = offer;
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [counterOpen, setCounterOpen] = useState(false);
  const [confirm, setConfirm] = useState<Confirmable | null>(null);
  const [error, setError] = useState<string | null>(null);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/offers" as never));

  if (isGuest) {
    return (
      <GuestGate
        title="Sign in to see this offer"
        description="Offers, counters and agreed prices are kept on your account."
        icon="tag"
        onBack={goBack}
        returnTo={offerId ? `/offers/${offerId}` : "/offers"}
      />
    );
  }

  const perform = async (action: Exclude<PriceOfferAction, "buy">, amount?: number) => {
    setError(null);
    const result = await offer.run(action, amount);
    if (!result.ok) setError(result.message);
    return result;
  };

  const onAction = (action: PriceOfferAction) => {
    setError(null);
    if (!thread) return;
    if (action === "buy") router.push(offerCheckoutHref(thread.productId, thread.id) as never);
    else if (action === "counter") setCounterOpen(true);
    else if (action === "reject" || action === "withdraw") setConfirm(action);
    else perform(action);
  };

  const ready = offer.state === "ready" && thread && role;
  const counterpart = ready ? (role === "seller" ? thread.buyer.name : thread.seller.name) : null;

  if (!ready) {
    return (
      <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
        <StatusBar barStyle="dark-content" />
        <BackTopBar title="Offer" onBack={goBack} />
        <View style={styles.centre}>
          {offer.state === "loading" ? (
            <ActivityIndicator color={colors.ink} />
          ) : offer.state === "failed" ? (
            <>
              <EmptyState icon="refresh" title="Couldn't load this offer" description="Check your connection and try again." />
              <OutlinePillButton label="Try again" onPress={offer.reload} style={styles.cta} />
            </>
          ) : (
            <>
              <EmptyState icon="tag" title="This offer isn't available" description="It may have been removed, or it belongs to another account." />
              <OutlinePillButton label="Go back" onPress={goBack} style={styles.cta} />
            </>
          )}
        </View>
      </SafeAreaView>
    );
  }

  const timeLeft = offerDeadline(thread);
  const myTurn = actions.some((action) => action === "accept" || action === "counter");
  const hint =
    thread.status === "accepted" && role === "buyer"
      ? "This price is only for you, for one piece."
      : myTurn && timeLeft
        ? `Reply within ${timeLeft}, or the offer expires.`
        : thread.status === "pending_seller" && role === "buyer" && timeLeft
          ? `The seller has ${timeLeft} to reply.`
          : null;
  const buyLabel =
    thread.acceptedAmount != null
      ? `Buy at ${formatRupees(thread.acceptedAmount)}${timeLeft ? ` · ${timeLeft} left` : ""}`
      : undefined;

  return (
    <SafeAreaView style={styles.screen} edges={actions.length > 0 ? ["top"] : ["top", "bottom"]}>
      <StatusBar barStyle="dark-content" />
      <BackTopBar title={counterpart || "Offer"} onBack={goBack} />

      <ScrollView
        ref={scrollRef}
        style={styles.flex}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })}
        refreshControl={<RefreshControl refreshing={offer.refreshing} onRefresh={offer.refresh} tintColor={colors.ink} />}
      >
        <OfferProductCard
          image={thread.product.image ? getProductImageUrl(thread.product.image) : undefined}
          title={thread.product.title}
          listPrice={thread.product.price}
          badge={{ label: turnLabel(thread, role), tone: statusTone(thread.status) }}
          timeLeft={timeLeft}
          onPress={() => router.push(`/product/${thread.productId}` as never)}
        />

        <View style={styles.events}>
          {thread.events.map((event) =>
            isSystemEvent(event) ? (
              <OfferBubble key={event.id} side="system" text={eventSystemText(event)} time={eventTime(event.createdAt)} />
            ) : (
              <OfferBubble
                key={event.id}
                side={event.actor === role ? "mine" : "theirs"}
                text={eventBubbleText(event) ?? ""}
                time={eventTime(event.createdAt)}
              />
            ),
          )}
        </View>
      </ScrollView>

      {actions.length > 0 ? (
        <OfferActionBar actions={actions} busy={busy} onAction={onAction} buyLabel={buyLabel} hint={hint} error={error} />
      ) : null}

      <MakeOfferSheet
        visible={counterOpen}
        onClose={() => setCounterOpen(false)}
        title="Counter offer"
        listPrice={thread.product.price}
        submitLabel="Send counter"
        note={
          role === "seller"
            ? "This is your one counter. The buyer has 24 hours to reply."
            : "This is your one counter. The seller then has 24 hours to accept or decline."
        }
        onSubmit={async (amount) => {
          const result = await offer.run("counter", amount);
          if (!result.ok) throw new Error(result.message);
        }}
      />

      <ActionModal
        visible={confirm !== null}
        icon={<LineIcon name="close" size={24} color={colors.error} />}
        tone="error"
        title={confirm === "withdraw" ? "Withdraw your offer?" : "Decline this offer?"}
        description={
          confirm === "withdraw"
            ? "The seller won't be able to accept it. You can make a new offer later."
            : role === "seller"
              ? "The buyer will be told. They can make a new offer later."
              : "The seller will be told and this offer ends."
        }
        primaryLabel={confirm === "withdraw" ? "Withdraw" : "Decline"}
        secondaryLabel="Keep it"
        primaryLoading={busy !== null}
        onPrimary={async () => {
          if (!confirm) return;
          await perform(confirm);
          setConfirm(null);
        }}
        onSecondary={() => setConfirm(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Flow 01 sits on white; the rest of the app uses canvas.
  screen: { flex: 1, backgroundColor: colors.white },
  flex: { flex: 1 },
  content: { flexGrow: 1, gap: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.lg, paddingHorizontal: spacing.gutter },
  events: { gap: 12 },
  centre: { flex: 1, gap: spacing.md, justifyContent: "center", paddingBottom: spacing.xxl },
  cta: { alignSelf: "center" },
});

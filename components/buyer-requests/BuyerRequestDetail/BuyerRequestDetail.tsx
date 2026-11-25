import { ActionDock, BackTopBar, EmptyState, FactsTable, NoticeCard } from "@/components/_atomic/molecules";
import { StatusBadge } from "@/components/_atomic/atoms";
import { FullScreenLoader } from "@/components/atoms/FullScreenLoader";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, radius, spacing } from "@/constants/tokens";
import { useBuyerRequestDetail } from "@/hooks/useBuyerRequestDetail";
import { attributeChips, budgetLabel, RESPONSE_STATUS, timeLeftLabel, URGENCY_LABEL } from "@/lib/buyer-requests";
import { daysAgoLabel } from "@/lib/relative-time";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React from "react";
import { ScrollView, StatusBar, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { RespondSheet } from "../RespondSheet";
import type { BuyerRequestDetailProps } from "./BuyerRequestDetail.types";

/**
 * One buyer request: what they want, the budget, how soon, and the photos they
 * attached. "I have this" opens the listing picker. A seller who has already
 * answered sees where their response stands instead; a request that has ended
 * can be read but not answered. Nothing about the buyer themselves is shown.
 */
export function BuyerRequestDetail({ id }: BuyerRequestDetailProps) {
  const router = useRouter();
  const detail = useBuyerRequestDetail(id);
  const { request } = detail;

  if (detail.loading) return <FullScreenLoader />;

  if (!request) {
    return (
      <SafeAreaView style={styles.screen} edges={["top"]}>
        <BackTopBar title="Buyer request" onBack={() => router.back()} />
        <View style={styles.missing}>
          <EmptyState
            icon="search"
            title="This request isn't available"
            description="It may have ended, or it's not open to your store yet."
          />
        </View>
      </SafeAreaView>
    );
  }

  const chips = attributeChips(request.attributes);
  const timeLeft = timeLeftLabel(request.expires_at);
  const answered = request.my_response_status ? RESPONSE_STATUS[request.my_response_status] : null;

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar barStyle="dark-content" />
      <BackTopBar title="Buyer request" onBack={() => router.back()} />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {request.image_urls.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photos}>
            {request.image_urls.map((uri) => (
              <Image key={uri} source={{ uri }} style={styles.photo} contentFit="cover" accessibilityLabel="Reference photo from the buyer" />
            ))}
          </ScrollView>
        ) : null}

        <View style={styles.badges}>
          <StatusBadge label={URGENCY_LABEL[request.urgency]} tone={request.urgency === "asap" ? "deal" : "neutral"} />
          {answered ? <StatusBadge label={answered.label} tone={answered.tone} /> : null}
        </View>

        {/* h1 = largest screen title */}
        <Typography variation="h1" style={styles.title}>
          {request.title}
        </Typography>
        {/* caption = 12/16 */}
        <Typography variation="caption" style={styles.meta}>
          {`${request.public_code} · posted ${daysAgoLabel(request.created_at)}`}
        </Typography>

        <FactsTable
          facts={[
            { label: "Budget", value: budgetLabel(request) },
            { label: "Category", value: request.category },
            ...(request.city ? [{ label: "Buyer's city", value: request.city }] : []),
            { label: "Open for", value: request.is_live ? (timeLeft ?? "Ends today") : "Ended" },
            ...(chips.length > 0 ? [{ label: "Looking for", value: chips.join(" · ") }] : []),
          ]}
        />

        <Typography variation="h4" style={styles.heading}>
          Details
        </Typography>
        {/* body-sm = 15/21 */}
        <Typography variation="body-sm" style={styles.description}>
          {request.description}
        </Typography>

        {answered ? (
          <NoticeCard tone={answered.tone === "neutral" ? "neutral" : answered.tone === "deal" ? "info" : answered.tone} title={`Your response: ${answered.label}`} lines={[answered.note]} />
        ) : !request.is_live ? (
          <NoticeCard tone="neutral" title="This request has ended" lines={["The buyer isn't looking any more, so it can't be answered."]} />
        ) : (
          <NoticeCard
            tone="info"
            title="How it works"
            lines={["Offer up to three of your own listings. We check them, then pass the best fit to the buyer.", "Contact stays with Thriftverse."]}
          />
        )}
      </ScrollView>

      {!answered && request.is_live ? <ActionDock label="I have this" onPress={detail.openSheet} /> : null}

      <RespondSheet form={detail} requestTitle={request.title} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  missing: { flex: 1, justifyContent: "center" },
  content: { gap: spacing.md, padding: spacing.gutter, paddingBottom: spacing.lg },
  photos: { gap: 8 },
  photo: { width: 140, height: 140, borderRadius: radius.img, backgroundColor: colors.canvasSunk },
  badges: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  title: { color: colors.ink },
  meta: { color: colors.inkFaint, marginTop: -8 },
  heading: { fontFamily: fonts.bold, color: colors.ink, marginTop: spacing.sm },
  description: { color: colors.inkSoft },
});

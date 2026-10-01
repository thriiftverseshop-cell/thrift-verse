import { ActionDock, FormSection, InfoCard, NoticeCard, SelectableChip } from "@/components/_atomic/molecules";
import { ActionModal } from "@/components/ui/ActionModal";
import { Input } from "@/components/ui/Input/Input";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, spacing } from "@/constants/tokens";
import { useOfferCode } from "@/hooks/useOfferCode";
import { DURATION_OPTIONS, isExpired, MAX_DISCOUNT_PERCENT } from "@/lib/offer-code";
import React, { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { SettingsPage } from "../SettingsPage";

const until = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/** One offer code per seller: buyers type it at checkout and it comes off the items. */
export function OfferCodeScreen() {
  const offer = useOfferCode();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const live = !!offer.expiresAt;
  const expired = isExpired(offer.expiresAt);

  return (
    <SettingsPage
      title="Offer code"
      dock={
        <ActionDock
          label={offer.saving ? "Saving…" : live ? "Update code" : "Create code"}
          onPress={offer.save}
          loading={offer.saving}
          disabled={offer.loading}
        />
      }
    >
      <NoticeCard
        tone="neutral"
        title="One code, your whole closet"
        lines={[
          "Buyers enter it at checkout and it comes off the items — never the delivery.",
          `Up to ${MAX_DISCOUNT_PERCENT}% off. Saving an existing code restarts its countdown.`,
        ]}
      />

      {offer.loading ? (
        <ActivityIndicator color={colors.ink} style={styles.loading} />
      ) : (
        <InfoCard
          label="Current code"
          title={live ? offer.code : "No code yet"}
          lines={[
            live
              ? expired
                ? `Expired ${until(offer.expiresAt!)}`
                : `${offer.discount}% off · runs until ${until(offer.expiresAt!)}`
              : "Create one below — you can change or delete it any time.",
          ]}
        />
      )}

      <FormSection label="Set it up">
        <Input
          label="Code"
          value={offer.code}
          onChangeText={offer.setCode}
          placeholder="e.g. RIMA20"
          autoCapitalize="characters"
          autoCorrect={false}
          errorMessage={offer.errors.code}
          variant={offer.errors.code ? "error" : "default"}
        />
        <Input
          label="Discount %"
          value={offer.discount}
          onChangeText={offer.setDiscount}
          placeholder={`1 – ${MAX_DISCOUNT_PERCENT}`}
          keyboardType="number-pad"
          maxLength={2}
          errorMessage={offer.errors.discount}
          variant={offer.errors.discount ? "error" : "default"}
        />
      </FormSection>

      <FormSection label="Runs for">
        <View style={styles.durations} accessibilityRole="radiogroup">
          {DURATION_OPTIONS.map((option) => (
            <SelectableChip
              key={option.hours}
              size="sm"
              label={option.label}
              selected={offer.hours === option.hours}
              onPress={() => offer.setHours(option.hours)}
            />
          ))}
        </View>
      </FormSection>

      {live ? (
        <Pressable onPress={() => setConfirmDelete(true)} hitSlop={8} accessibilityRole="button" style={styles.delete}>
          {/* button = 15/20 bold */}
          <Typography variation="button" style={styles.deleteText}>
            {offer.deleting ? "Deleting…" : "Delete this code"}
          </Typography>
        </Pressable>
      ) : null}

      <ActionModal
        visible={confirmDelete}
        icon={null}
        title="Delete this offer code?"
        description={`${offer.code} will stop working at checkout straight away.`}
        primaryLabel={offer.deleting ? "Deleting…" : "Delete"}
        secondaryLabel="Keep it"
        primaryLoading={offer.deleting}
        onPrimary={async () => {
          await offer.remove();
          setConfirmDelete(false);
        }}
        onSecondary={() => setConfirmDelete(false)}
      />
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  loading: { paddingVertical: spacing.lg },
  durations: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  delete: { alignSelf: "center", paddingVertical: spacing.sm },
  deleteText: { fontFamily: fonts.bold, color: colors.error },
});

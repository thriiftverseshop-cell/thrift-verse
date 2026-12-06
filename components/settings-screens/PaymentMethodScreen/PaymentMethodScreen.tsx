import { NoticeCard } from "@/components/_atomic/molecules";
import { EsewaPaymentForm } from "@/components/payment/EsewaPaymentForm";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, spacing } from "@/constants/tokens";
import { useToast } from "@/contexts/ToastContext";
import { Events, track } from "@/lib/analytics/events";
import { updateUserProfile } from "@/lib/database-helpers";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchUserProfile } from "@/store/profileSlice";
import React, { useState } from "react";
import { Alert, Pressable, StyleSheet } from "react-native";
import { SettingsPage } from "../SettingsPage";

/** Where payouts go: one linked eSewa account, with its QR for manual transfers. */
export function PaymentMethodScreen() {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const user = useAppSelector((s) => s.auth.user);
  const profile = useAppSelector((s) => s.profile.profile);
  const [removing, setRemoving] = useState(false);
  const linked = !!profile?.payment_username;

  const remove = () => {
    Alert.alert("Remove payment method?", "You won't receive payouts until you add one again.", [
      { text: "Keep it", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          if (!user?.id) return;
          setRemoving(true);
          try {
            const result = await updateUserProfile({ userId: user.id, payment_username: "", payment_qr_image: undefined });
            if (!result.success) {
              toast.error("Couldn't remove your payment method. Please try again.");
              return;
            }
            await dispatch(fetchUserProfile(user.id));
            toast.success("Payment method removed.");
          } catch {
            toast.error("Couldn't remove your payment method. Please try again.");
          } finally {
            setRemoving(false);
          }
        },
      },
    ]);
  };

  return (
    <SettingsPage title="Payment method">
      <NoticeCard
        tone={linked ? "success" : "neutral"}
        title={linked ? "eSewa connected" : "No payout account yet"}
        lines={[
          linked ? `Payouts go to ${profile?.payment_username}.` : "Add your eSewa details so we can pay out your sales.",
          "Your details are only used to send you money — buyers never see them.",
        ]}
      />

      <EsewaPaymentForm
        userId={user?.id ?? ""}
        initialUsername={profile?.payment_username ?? ""}
        initialQrImage={profile?.payment_qr_image ?? null}
        saveLabel={linked ? "Update payment method" : "Save payment method"}
        isEditing={linked}
        onSuccess={() => {
          track(Events.PAYMENT_METHOD_SAVED);
          if (user?.id) dispatch(fetchUserProfile(user.id));
        }}
      />

      {linked ? (
        <Pressable onPress={remove} disabled={removing} hitSlop={8} accessibilityRole="button" style={styles.remove}>
          {/* button = 15/20 bold */}
          <Typography variation="button" style={styles.removeText}>
            {removing ? "Removing…" : "Remove payment method"}
          </Typography>
        </Pressable>
      ) : null}
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  remove: { alignSelf: "center", paddingVertical: spacing.sm },
  removeText: { fontFamily: fonts.bold, color: colors.error },
});

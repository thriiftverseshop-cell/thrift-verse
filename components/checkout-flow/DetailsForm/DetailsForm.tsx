import { PhoneCountryPrefix } from "@/components/atoms/PhoneCountryPrefix";
import { RHFCheckbox, RHFInput, RHFSelect } from "@/components/forms/ReactHookForm";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, spacing } from "@/constants/tokens";
import { districtsOfNepal } from "@/lib/constants/districts";
import type { CheckoutForm } from "@/lib/validations/checkout";
import { useRouter } from "expo-router";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { DetailsFormProps } from "./DetailsForm.types";

const DISTRICTS = districtsOfNepal.map((d) => ({ label: d, value: d }));

/**
 * Checkout step 1 fields (Flow 03 B): contact, delivery address, a note for
 * the seller, and the terms. Signed-in buyers arrive prefilled; guests fill
 * it in — no account needed. Validation runs on Continue.
 */
export function DetailsForm({ control, sellerName }: DetailsFormProps) {
  const router = useRouter();
  const link = (label: string, href: string) => (
    <Typography variation="label" style={styles.link} onPress={() => router.push(href as never)} accessibilityRole="link">
      {label}
    </Typography>
  );

  return (
    <View style={styles.form}>
      {/* overline = 11/14 caps */}
      <Typography variation="overline" style={styles.section}>
        Contact
      </Typography>
      <RHFInput<CheckoutForm> control={control} name="buyerName" label="Full name" placeholder="Your name" autoComplete="name" />
      <RHFInput<CheckoutForm>
        control={control}
        name="buyerEmail"
        label="Email"
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
      />
      <RHFInput<CheckoutForm>
        control={control}
        name="buyerPhone"
        label="Phone"
        placeholder="98XXXXXXXX"
        keyboardType="phone-pad"
        maxLength={10}
        leftIcon={<PhoneCountryPrefix />}
      />

      <Typography variation="overline" style={[styles.section, styles.sectionGap]}>
        Delivery address
      </Typography>
      <RHFInput<CheckoutForm> control={control} name="street" label="Street / area" placeholder="Milan Chowk, Butwal-8" />
      <View style={styles.half}>
        <View style={styles.halfField}>
          <RHFInput<CheckoutForm> control={control} name="city" label="City" placeholder="Butwal" />
        </View>
        <View style={styles.halfField}>
          <RHFSelect<CheckoutForm>
            control={control}
            name="district"
            label="District"
            placeholder="Select"
            searchable
            searchPlaceholder="Search district…"
            modalTitle="Select district"
            options={DISTRICTS}
          />
        </View>
      </View>
      <RHFInput<CheckoutForm>
        control={control}
        name="buyerNotes"
        label="Note for the seller · optional"
        placeholder={`Anything ${sellerName ?? "the seller"} should know?`}
      />

      <RHFCheckbox<CheckoutForm>
        control={control}
        name="acceptedTerms"
        label={
          // label = 13/18
          <Typography variation="label" style={styles.terms}>
            I agree to the {link("Terms", "/policies/terms")}, {link("Privacy", "/policies/privacy")} &{" "}
            {link("Refund policy", "/policies/refund")}
          </Typography>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 12 },
  section: { color: colors.inkFaint, paddingHorizontal: 6, marginTop: spacing.xs },
  sectionGap: { marginTop: spacing.sm },
  half: { flexDirection: "row", gap: 10 },
  halfField: { flex: 1 },
  terms: { flexShrink: 1, fontFamily: fonts.medium, color: colors.inkSoft },
  link: { fontFamily: fonts.bold, color: colors.caramel },
});

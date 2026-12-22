import { SelectableChip } from "@/components/_atomic/molecules";
import { InfoBox } from "@/components/atoms/InfoBox";
import { RHFInput, RHFTextarea } from "@/components/forms/ReactHookForm";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { spacing } from "@/constants/tokens";
import { formatRupees } from "@/lib/format-currency";
import { WITHDRAW_ERROR_COPY } from "@/lib/seller-earnings";
import { createWithdrawSchema, type WithdrawFormData } from "@/lib/validations/withdraw";
import { yupResolver } from "@hookform/resolvers/yup";
import React, { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { StyleSheet, View } from "react-native";
import type { WithdrawSheetProps } from "./WithdrawSheet.types";

const MAX_WITHDRAWAL = 50000;
const QUICK_AMOUNTS = [1000, 5000];

/**
 * Ask for a payout: an amount (with "All" and round-number shortcuts) and an
 * optional note for the team. The balance only moves if the request is saved —
 * both happen in one database call.
 */
export function WithdrawSheet({ visible, onClose, available, paymentUsername, onWithdraw, onDone }: WithdrawSheetProps) {
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { control, handleSubmit, reset, setValue } = useForm<WithdrawFormData>({
    resolver: yupResolver(createWithdrawSchema(available)),
    mode: "onBlur",
    defaultValues: { amount: undefined, note: "" },
  });
  const amount = Number(useWatch({ control, name: "amount" })) || 0;
  const all = Math.min(Math.floor(available), MAX_WITHDRAWAL);
  const shortcuts = [all, ...QUICK_AMOUNTS.filter((value) => value < all)];

  const close = () => {
    if (sending) return;
    reset();
    setError(null);
    onClose();
  };

  const submit = handleSubmit(async (data) => {
    setSending(true);
    setError(null);
    const result = await onWithdraw(data.amount, data.note?.trim() ?? "");
    setSending(false);
    if (!result.ok) {
      setError(WITHDRAW_ERROR_COPY[result.code]);
      return;
    }
    reset();
    onClose();
    onDone(data.amount);
  });

  return (
    <BottomSheet
      visible={visible}
      onClose={close}
      title="Withdraw"
      subtitle={`${formatRupees(available)} available${paymentUsername ? ` · to eSewa ${paymentUsername}` : ""}`}
      footerInScroll
      footer={
        <Button
          label={sending ? "Sending…" : amount > 0 ? `Request ${formatRupees(amount)}` : "Request withdrawal"}
          onPress={submit}
          isLoading={sending}
          noShadow
        />
      }
    >
      <View style={styles.form}>
        {error ? <InfoBox type="error" message={error} /> : null}
        <RHFInput<WithdrawFormData>
          control={control}
          name="amount"
          label="Amount (Rs)"
          placeholder="0"
          keyboardType="number-pad"
        />
        <View style={styles.shortcuts}>
          {shortcuts.map((value, index) => (
            <SelectableChip
              key={value}
              size="sm"
              label={index === 0 ? `All · ${formatRupees(value)}` : formatRupees(value)}
              selected={amount === value}
              onPress={() => setValue("amount", value, { shouldValidate: true })}
            />
          ))}
        </View>
        <RHFTextarea<WithdrawFormData>
          control={control}
          name="note"
          label="Note (optional)"
          placeholder="Anything the team should know"
          maxLength={300}
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  form: { gap: 14, paddingBottom: spacing.sm },
  shortcuts: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
});

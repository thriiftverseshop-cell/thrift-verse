import { SelectableChip } from "@/components/_atomic/molecules";
import { InfoBox } from "@/components/atoms/InfoBox";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Typography } from "@/components/ui/Typography";
import { colors, spacing } from "@/constants/tokens";
import { formatRupees } from "@/lib/format-currency";
import {
  amountProblem,
  cleanAmountInput,
  minOfferAmount,
  quickPickAmounts,
  type AmountProblem,
} from "@/lib/price-offer-rules";
import React, { useState } from "react";
import { Keyboard, StyleSheet, View } from "react-native";
import type { MakeOfferSheetProps } from "./MakeOfferSheet.types";

function problemText(problem: AmountProblem, listPrice: number): string {
  switch (problem) {
    case "empty":
      return "Enter an amount.";
    case "not_whole":
      return "Whole rupees only.";
    case "too_low":
      return `The lowest you can offer is ${formatRupees(minOfferAmount(listPrice))}.`;
    case "too_high":
      return `Offer less than the price, ${formatRupees(listPrice)}.`;
  }
}

/**
 * The amount sheet for a new offer and for counters: a rupee field, three
 * quick picks (10 / 20 / 30% off), the lowest allowed amount, and a note on
 * what happens next. Nothing but a number — there's no message box anywhere
 * in an offer.
 */
export function MakeOfferSheet({ visible, onClose, title, listPrice, submitLabel, note, onSubmit, onDone }: MakeOfferSheetProps) {
  const [text, setText] = useState("");
  const [tried, setTried] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const problem = amountProblem(text, listPrice);
  // "Empty" only matters once they tried to send; the rest show as they type.
  const shownProblem = problem && (problem !== "empty" || tried) ? problemText(problem, listPrice) : undefined;
  const amount = problem ? null : Number(text);
  const picks = quickPickAmounts(listPrice);

  const reset = () => {
    setText("");
    setTried(false);
    setError(null);
  };

  const close = () => {
    if (sending) return;
    reset();
    onClose();
  };

  const submit = async () => {
    Keyboard.dismiss();
    setTried(true);
    if (amount === null || sending) return;
    setSending(true);
    setError(null);
    try {
      const result = await onSubmit(amount);
      setSending(false);
      reset();
      onClose();
      onDone?.(result);
    } catch (err) {
      setSending(false);
      setError(err instanceof Error && err.message ? err.message : "Something went wrong. Please try again.");
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={close}
      title={title}
      subtitle={`Listed at ${formatRupees(listPrice)}`}
      footerInScroll
      footer={
        <View style={styles.footer}>
          {note ? (
            <Typography variation="caption" style={styles.note}>
              {note}
            </Typography>
          ) : null}
          <Button
            label={amount !== null ? `${submitLabel} · ${formatRupees(amount)}` : submitLabel}
            onPress={submit}
            isLoading={sending}
            disabled={Boolean(problem && problem !== "empty")}
            noShadow
          />
        </View>
      }
    >
      <View style={styles.form}>
        {error ? <InfoBox type="error" message={error} /> : null}
        <Input
          label="Your offer"
          placeholder="0"
          keyboardType="number-pad"
          value={text}
          onChangeText={(next) => {
            setText(cleanAmountInput(next));
            setError(null);
          }}
          leftIcon={
            <Typography variation="body" style={styles.prefix}>
              Rs
            </Typography>
          }
          errorMessage={shownProblem}
          accessibilityLabel="Offer amount in rupees"
          // One way to send: the button. The keyboard's key only closes it.
          returnKeyType="done"
          onSubmitEditing={() => Keyboard.dismiss()}
        />
        {shownProblem ? null : (
          <Typography variation="caption" style={styles.helper}>
            Lowest {formatRupees(minOfferAmount(listPrice))}
          </Typography>
        )}
        {picks.length > 0 ? (
          <View style={styles.picks}>
            {picks.map((pick) => (
              <SelectableChip
                key={pick}
                size="sm"
                label={formatRupees(pick)}
                selected={amount === pick}
                onPress={() => {
                  setText(String(pick));
                  setError(null);
                }}
              />
            ))}
          </View>
        ) : null}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  form: { gap: 12, paddingBottom: spacing.sm },
  prefix: { color: colors.inkFaint },
  helper: { marginTop: -4, color: colors.inkFaint },
  picks: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  footer: { gap: 10 },
  note: { color: colors.inkFaint, textAlign: "center" },
});

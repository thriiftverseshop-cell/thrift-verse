import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input/Input";
import { Typography } from "@/components/ui/Typography";
import { colors, spacing } from "@/constants/tokens";
import { cleanName, suggestionProblem } from "@/lib/brands";
import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import type { SuggestNameFormProps } from "./SuggestNameForm.types";

/**
 * "Not in the list? Type it": one name field, a note on what happens next and
 * the send button. Checks the name the way the database will, then waits for
 * `onSubmit`; a thrown Error's message shows under the field. Used inside the
 * sub-category "Other…" sheet and the brand sheet's "Other" step.
 */
export function SuggestNameForm({
  kind,
  label,
  placeholder,
  note,
  initialName = "",
  submitLabel = "Use this name",
  onSubmit,
}: SuggestNameFormProps) {
  const [name, setName] = useState(initialName);
  const [error, setError] = useState<string | undefined>(undefined);
  const [sending, setSending] = useState(false);

  const send = async () => {
    const problem = suggestionProblem(name, kind);
    if (problem) {
      setError(problem);
      return;
    }
    setSending(true);
    setError(undefined);
    try {
      await onSubmit(cleanName(name));
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Couldn't send that. Please try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <View style={styles.form}>
      <Input
        label={label}
        value={name}
        onChangeText={(text) => {
          setName(text);
          if (error) setError(undefined);
        }}
        placeholder={placeholder}
        autoCapitalize="words"
        autoCorrect={false}
        autoFocus
        maxLength={60}
        returnKeyType="done"
        onSubmitEditing={send}
        errorMessage={error}
        variant={error ? "error" : "default"}
        accessibilityLabel={label}
      />
      <Typography variation="caption" style={styles.note}>
        {note}
      </Typography>
      <Button label={submitLabel} onPress={send} isLoading={sending} disabled={sending} fullWidth />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.md },
  note: { color: colors.inkFaint },
});

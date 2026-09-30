import EyeCloseIcon from "@/components/icons/EyeCloseIcon";
import EyeIcon from "@/components/icons/EyeIcon";
import { RHFInput } from "@/components/forms/ReactHookForm/RHFInput";
import { INPUT_COLORS } from "@/constants/theme";
import React, { useState } from "react";
import { FieldPath, FieldValues } from "react-hook-form";
import { Pressable } from "react-native";

type RHFInputProps<
  TFieldValues extends FieldValues,
  TName extends FieldPath<TFieldValues>,
> = React.ComponentProps<typeof RHFInput<TFieldValues, TName>>;

type PasswordFieldProps<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
> = Omit<
  RHFInputProps<TFieldValues, TName>,
  "secureTextEntry" | "rightIcon" | "autoCapitalize" | "autoCorrect"
>;

/**
 * A password input that owns its own reveal toggle, so screens don't each carry
 * a `showPassword` boolean and a copy of the eye button.
 */
export function PasswordField<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
>(props: PasswordFieldProps<TFieldValues, TName>) {
  const [isRevealed, setIsRevealed] = useState(false);

  return (
    <RHFInput
      {...(props as RHFInputProps<TFieldValues, TName>)}
      secureTextEntry={!isRevealed}
      autoCapitalize="none"
      autoCorrect={false}
      rightIcon={
        <Pressable
          onPress={() => setIsRevealed((shown) => !shown)}
          className="p-1"
          accessibilityRole="button"
          accessibilityLabel={isRevealed ? "Hide password" : "Show password"}
        >
          {isRevealed ? (
            <EyeIcon width={20} height={20} color={INPUT_COLORS.border} />
          ) : (
            <EyeCloseIcon width={20} height={20} color={INPUT_COLORS.border} />
          )}
        </Pressable>
      }
    />
  );
}

export default PasswordField;

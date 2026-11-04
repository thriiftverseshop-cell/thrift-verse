import React, { useState } from "react";
import {
  TextInput,
  type TextInputInstance,
  TextInputProps,
} from "react-native";
import { colors } from "@/constants/tokens";

interface OTPInputProps extends Omit<TextInputProps, "value" | "onChangeText"> {
  value: string;
  onChangeText: (value: string) => void;
  hasError: boolean;
  isFilled: boolean;
  forwardedRef?: (ref: TextInputInstance | null) => void;
}

/**
 * One OTP cell — a circle, per the v2.1 mocks.
 *
 * `flex-1 aspect-square` lets a row of six size itself to whatever width the
 * screen has left, so the cells stay circular on a small phone instead of
 * overflowing at a fixed diameter. Render them straight into a `flex-row`; no
 * wrapper view.
 *
 * The outline states carry the progress: ink once a digit lands or the cell has
 * focus, a quiet hairline while it's still waiting, red on error.
 */
export const OTPInput: React.FC<OTPInputProps> = ({
  value,
  onChangeText,
  hasError,
  isFilled,
  editable = true,
  forwardedRef,
  onFocus,
  onBlur,
  ...props
}) => {
  const [isFocused, setIsFocused] = useState(false);

  const borderColor = hasError
    ? "border-status-error"
    : isFilled || isFocused
      ? "border-ink"
      : "border-line";

  return (
    <TextInput
      ref={forwardedRef}
      className={`flex-1 aspect-square rounded-full border-[1.5px] bg-white text-center text-h2 font-sans-bold text-ink ${borderColor}`}
      value={value}
      onChangeText={onChangeText}
      keyboardType="number-pad"
      maxLength={1}
      selectTextOnFocus
      autoComplete="one-time-code"
      textContentType="oneTimeCode"
      editable={editable}
      placeholderTextColor={colors.lineStrong}
      onFocus={(e) => {
        setIsFocused(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setIsFocused(false);
        onBlur?.(e);
      }}
      {...props}
    />
  );
};

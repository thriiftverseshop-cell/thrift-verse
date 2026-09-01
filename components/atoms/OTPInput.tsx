import React from "react";
import { TextInput, TextInputProps } from "react-native";
import { colors } from "@/constants/tokens";

interface OTPInputProps extends Omit<TextInputProps, "value" | "onChangeText"> {
  value: string;
  onChangeText: (value: string) => void;
  hasError: boolean;
  isFilled: boolean;
  forwardedRef?: (ref: TextInput | null) => void;
}

export const OTPInput: React.FC<OTPInputProps> = ({
  value,
  onChangeText,
  hasError,
  isFilled,
  editable = true,
  forwardedRef,
  ...props
}) => {
  const borderColor = hasError ? "border-status-error" : "border-line-strong";
  const bgColor = "bg-white";

  return (
    <TextInput
      ref={forwardedRef}
      className={`flex-1 border h-control-dense rounded-full text-center text-h3 items-center justify-center font-sans-bold text-ink ${borderColor} ${bgColor}`}
      value={value}
      onChangeText={onChangeText}
      keyboardType="number-pad"
      maxLength={1}
      selectTextOnFocus
      autoComplete="one-time-code"
      textContentType="oneTimeCode"
      editable={editable}
      placeholderTextColor={colors.lineStrong}
      {...props}
    />
  );
};

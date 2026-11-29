import { INPUT_COLORS } from "@/constants/theme";
import { useState } from "react";
import {
  Platform,
  StyleProp,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from "react-native";
import Typography from "../Typography";
import { colors, fonts } from "@/constants/tokens";

export type TextareaVariant = "default" | "error" | "success" | "disabled";

export interface TextareaProps extends Omit<TextInputProps, "multiline"> {
  label?: string;
  placeholder?: string;
  variant?: TextareaVariant;
  containerClassName?: string;
  inputClassName?: string;
  labelClassName?: string;
  errorMessage?: string;
  containerStyle?: StyleProp<ViewStyle>;
  maxLength?: number;
  numberOfLines?: number;
  informationMessage?: string;
  infoMessageType?: "default" | "secondary";
}

export function Textarea({
  label,
  placeholder,
  variant = "default",
  containerClassName,
  inputClassName,
  labelClassName,
  errorMessage,
  containerStyle,
  editable = true,
  maxLength = 500,
  numberOfLines = 6,
  informationMessage,
  infoMessageType = "default",
  value = "",
  // Pulled OUT of `...props` — see the same note in Input. A caller's onBlur
  // used to clobber `setIsFocused(false)`, pinning the border to the focus
  // colour so an errored field never went red.
  onFocus,
  onBlur,
  ...props
}: TextareaProps) {
  const [isFocused, setIsFocused] = useState(false);
  const isDisabled = variant === "disabled" || !editable;

  const getContainerStyle = () => {
    // v2.1: textareas take the 18px content corner, not the control pill.
    const baseClasses = `rounded-card px-4 ${Platform.OS === "ios" ? "py-4" : ""} bg-white`;
    if (variant === "disabled") {
      return baseClasses + " border-[1.5px] border-line bg-canvas opacity-50";
    }
    if (errorMessage) {
      return baseClasses + " border-[1.5px] border-status-error";
    }
    return baseClasses + " border-[1.5px]";
  };

  const borderColor = isFocused
    ? INPUT_COLORS.borderFocus
    : errorMessage
      ? colors.error
      : INPUT_COLORS.border;

  const characterCount = typeof value === "string" ? value.length : 0;
  const charCounterColor =
    characterCount >= (maxLength || 500) ? colors.error : colors.inkFaint;

  // Line height 22 per line + internal padding
  const inputHeight = numberOfLines * 22 + 16;

  return (
    <View>
      {/* Label */}
      {label && (
        // `h4` to match Input's label — the two sit in the same forms.
        <Typography
          variation="h4"
          className={`mb-2 ${labelClassName || "text-input-label font-sans-semibold"}`}
        >
          {label}
        </Typography>
      )}

      {/* Textarea container */}
      <View
        className={containerClassName || getContainerStyle()}
        style={[{ borderColor }, containerStyle]}
      >
        <TextInput
          style={{
            color: INPUT_COLORS.text,
            fontSize: 16,
            fontFamily: fonts.regular,
            lineHeight: 22,
            textAlignVertical: "top",
            height: inputHeight,
          }}
          className={inputClassName || "font-sans-regular text-input-text"}
          placeholder={placeholder}
          placeholderTextColor={INPUT_COLORS.placeholder}
          editable={!isDisabled}
          scrollEnabled
          multiline
          maxLength={maxLength}
          value={value}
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

        {/* Character counter — inside the frame, bottom-right */}
        {maxLength && (
          <Typography
            variation="caption"
            className={`font-sans-regular self-end mt-1 ${Platform.OS === "android" ? "pb-2" : ""}`}
            style={{ color: charCounterColor }}
          >
            {characterCount} / {maxLength}
          </Typography>
        )}
      </View>

      {/* Error message */}
      {errorMessage && (
        <Typography variation="caption" className="text-status-error mt-2 ml-1">
          {errorMessage}
        </Typography>
      )}

      {/* Info message — only shown when no error */}
      {!errorMessage && informationMessage && (
        <Typography
          variation="caption"
          className="mt-2 ml-1"
          style={{
            color:
              infoMessageType === "secondary"
                ? colors.inkFaint
                : colors.inkSoft,
          }}
        >
          {informationMessage}
        </Typography>
      )}
    </View>
  );
}

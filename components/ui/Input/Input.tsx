import EyeCloseIcon from "@/components/icons/EyeCloseIcon";
import EyeIcon from "@/components/icons/EyeIcon";
import { INPUT_COLORS } from "@/constants/theme";
import React, { useRef, useState } from "react";
import {
  Pressable,
  StyleProp,
  TextInput,
  type TextInputInstance,
  TextInputProps,
  View,
  ViewStyle,
} from "react-native";
import Typography from "../Typography";
import { colors, fonts } from "@/constants/tokens";

export type InputVariant = "default" | "error" | "success" | "disabled";

interface InputProps extends TextInputProps {
  label?: string;
  placeholder?: string;
  variant?: InputVariant;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  containerClassName?: string;
  inputClassName?: string;
  labelClassName?: string;
  errorMessage?: string;
  containerStyle?: StyleProp<ViewStyle>;
  secureTextEntry?: boolean;
}

export function Input({
  label,
  placeholder,
  variant = "default",
  leftIcon,
  rightIcon,
  containerClassName,
  inputClassName,
  labelClassName,
  errorMessage,
  containerStyle,
  editable = true,
  secureTextEntry = false,
  // Pulled OUT of `...props` on purpose. The spread sits after the handlers
  // below, so a caller's onBlur (every RHF field passes one) used to replace
  // `setIsFocused(false)` outright — `isFocused` then stayed true for the rest
  // of the screen's life and the focus colour permanently beat the error
  // colour, which is why required fields never turned red.
  onFocus,
  onBlur,
  ...props
}: InputProps) {
  const inputRef = useRef<TextInputInstance>(null);
  const [isFocused, setIsFocused] = useState(false);
  const isDisabled = variant === "disabled" || !editable;
  const [showPassword, setShowPassword] = useState(secureTextEntry);

  // Get variant-specific styles
  const getContainerStyle = () => {
    // v2.1: pill radius, 46px control height, white ground, 1.5px hairline.
    const baseClasses =
      "flex-row items-center rounded-full h-input px-6 bg-white";

    if (variant === "disabled") {
      return baseClasses + " border-[1.5px] border-line bg-canvas opacity-50 ";
    }
    if (errorMessage) {
      return baseClasses + " border-[1.5px] border-status-error";
    }
    return baseClasses + " border-[1.5px]";
  };

  // Determine border color based on focus and error state
  const borderColor = isFocused
    ? INPUT_COLORS.borderFocus
    : errorMessage
      ? colors.error
      : INPUT_COLORS.border;

  // The eye rides the border, not the icon token: it sits on the pill's edge,
  // so a fixed grey read as a third colour against a focused (ink) or errored
  // (red) outline. Now the field is one colour end to end in every state.
  const EyeToggleIcon = (): React.ReactElement => (
    <Pressable onPress={() => setShowPassword(!showPassword)} className="p-1">
      {showPassword ? (
        <EyeIcon width={20} height={20} color={borderColor} />
      ) : (
        <EyeCloseIcon width={20} height={20} color={borderColor} />
      )}
    </Pressable>
  );

  return (
    <View>
      {label && (
        // `h4` (16/600), not the `label` token (13/600): the v2.1 spec's Label
        // style is the 11/700 caps `overline`, and the field labels in the mocks
        // are sentence-case at body size. 13 made every field read as cramped.
        <Typography
          variation="h4"
          className={labelClassName || "text-ink font-sans-semibold mb-2"}
        >
          {label}
        </Typography>
      )}

      {/* The whole pill focuses the field, not just the text run — a prefix
          like "Min Rs" or the side padding used to swallow the tap. Not an
          accessibility element itself, so screen readers still reach the input. */}
      <Pressable
        onPress={() => inputRef.current?.focus()}
        disabled={isDisabled}
        accessible={false}
        className={containerClassName || getContainerStyle()}
        style={[
          {
            borderColor,
          },
          containerStyle,
        ]}
      >
        {/* Left Icon Container */}
        {leftIcon && (
          <View className="mr-2 h-full flex-row items-center justify-center">
            {leftIcon}
          </View>
        )}

        {/* Text Input */}
        <TextInput
          ref={inputRef}
          style={{
            flex: 1,
            textAlignVertical: "center",
            color: INPUT_COLORS.text,
            fontSize: 16,
            fontFamily: fonts.regular,
          }}
          className={
            inputClassName ||
            "flex-1 font-sans-regular flex-row items-center text-ink"
          }
          placeholder={placeholder}
          placeholderTextColor={INPUT_COLORS.placeholder}
          editable={!isDisabled}
          scrollEnabled={false}
          secureTextEntry={showPassword}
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

        {/* Right Icon Container */}

        {secureTextEntry
          ? EyeToggleIcon()
          : rightIcon && (
              <View className="ml-2 h-full flex-row items-center justify-center">
                {rightIcon}
              </View>
            )}
      </Pressable>

      {/* Error Message */}
      {errorMessage && (
        <Typography variation="caption" className="text-status-error mt-2">
          {errorMessage}
        </Typography>
      )}
    </View>
  );
}

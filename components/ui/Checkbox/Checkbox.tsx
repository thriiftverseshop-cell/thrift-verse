import { INPUT_COLORS } from "@/constants/theme";
import ExpoCheckbox from "expo-checkbox";
import React, { ReactNode } from "react";
import { Pressable, StyleProp, View, ViewStyle } from "react-native";
import Typography from "../Typography";
import { colors } from "@/constants/tokens";

export type CheckboxVariant = "default" | "disabled";

interface CheckboxProps {
  checked?: boolean;
  onPress?: (checked: boolean) => void;
  label?: string | ReactNode;
  variant?: CheckboxVariant;
  containerClassName?: string;
  checkboxClassName?: string;
  labelClassName?: string;
  containerStyle?: StyleProp<ViewStyle>;
  disabled?: boolean;
  errorMessage?: string;
}

/**
 * Checkbox Component
 *
 * A reusable checkbox input using expo-checkbox library with custom UI styling.
 * Features:
 * - Uses expo-checkbox library for native support
 * - Matches Input component styling
 * - Label support with customizable styling
 * - Variants: default, disabled
 * - iOS and Android compatible
 *
 * @example
 * ```tsx
 * <Checkbox
 *   checked={isChecked}
 *   onPress={(checked) => setIsChecked(checked)}
 *   label="Remember me"
 * />
 * ```
 */
export function Checkbox({
  checked = false,
  onPress,
  label,
  variant = "default",
  containerClassName,
  checkboxClassName,
  labelClassName,
  containerStyle,
  disabled = false,
  errorMessage,
}: CheckboxProps) {
  const isDisabled = variant === "disabled" || disabled;

  return (
    <View>
      <View
        className={containerClassName || "flex-row items-start gap-3"}
        style={containerStyle}
      >
        {/* Checkbox Box */}
        <View className={checkboxClassName || "items-center justify-center"}>
          <ExpoCheckbox
            value={checked}
            onValueChange={!isDisabled ? onPress : undefined}
            color={
              checked
                ? errorMessage
                  ? colors.error
                  : INPUT_COLORS.borderFocus
                : errorMessage
                  ? colors.error
                  : INPUT_COLORS.border
            }
            disabled={isDisabled}
            style={{
              width: 20,
              height: 20,
              borderRadius: 6,
            }}
          />
        </View>

        {/* Label */}
        {label && (
          <Pressable
            onPress={() => {
              if (!isDisabled) {
                onPress?.(!checked);
              }
            }}
            disabled={isDisabled}
            // flexShrink, NOT flex:1 — `flex: 1` sets flexBasis:0, which makes
            // the label contribute zero intrinsic width. In a shrink-to-fit row
            // (a checkbox sitting next to another control) that collapses the
            // text to nothing. Shrink lets long labels still wrap.
            style={{ flexShrink: 1 }}
          >
            {typeof label === "string" ? (
              <Typography
                variation="body"
                className={
                  labelClassName || "font-sans-regular text-input-text"
                }
              >
                {label}
              </Typography>
            ) : (
              label
            )}
          </Pressable>
        )}
      </View>

      {/* Error Message */}
      {errorMessage && (
        <Typography
          variation="caption"
          className="text-red-600 mt-2"
          style={{ color: colors.error, marginLeft: 28, marginTop: 8 }}
        >
          {errorMessage}
        </Typography>
      )}
    </View>
  );
}

export default Checkbox;

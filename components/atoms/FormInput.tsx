import { EyeCloseIcon, EyeIcon } from "@/components/icons";
import { Typography } from "@/components/ui/Typography";
import React, { useState } from "react";
import {
  TextInput,
  type TextInputInstance,
  TextInputProps,
  TouchableOpacity,
  View,
} from "react-native";
import { colors } from "@/constants/tokens";

export interface FormInputProps extends TextInputProps {
  label?: string;
  error?: string;
  required?: boolean;
}

export const FormInput = React.forwardRef<TextInputInstance, FormInputProps>(
  ({ label, error, required, className, secureTextEntry, ...props }, ref) => {
    const [isFocused, setIsFocused] = useState(false);
    const [isPasswordVisible, setIsPasswordVisible] = useState(false);
    const textColor = colors.ink;

    const isPasswordField = secureTextEntry !== undefined;

    return (
      <View className="mb-6">
        {label && (
          <Typography variation="label" className="mb-3" style={{ fontSize: 13 }}>
            {label}
            {required && (
              <Typography variation="label" style={{ color: colors.error, fontSize: 13 }}>
                {" "}
                *
              </Typography>
            )}
          </Typography>
        )}

        <View className="relative">
          <TextInput
            ref={ref}
            onFocus={(e) => {
              setIsFocused(true);
              props.onFocus?.(e);
            }}
            onBlur={(e) => {
              setIsFocused(false);
              props.onBlur?.(e);
            }}
            secureTextEntry={isPasswordField ? !isPasswordVisible : false}
            className={`${
              props.multiline ? "min-h-[58px] py-4" : "h-[58px]"
            } px-4 ${isPasswordField ? "pr-12" : ""} rounded-2xl border-[2px] text-[15px] font-sans-regular ${
              error
                ? "border-status-error bg-status-error-bg"
                : props.editable === false
                  ? "border-line bg-canvas"
                  : isFocused
                    ? "border-ink bg-white"
                    : "border-line bg-white"
            } ${className || ""}`}
            style={{
              color: props.editable === false ? colors.inkSoft : textColor,
              textAlignVertical: props.multiline ? "top" : "center",
            }}
            placeholderTextColor={colors.inkFaint}
            {...props}
          />
          {isPasswordField && (
            <TouchableOpacity
              onPress={() => setIsPasswordVisible(!isPasswordVisible)}
              className="absolute right-4 top-0 bottom-0 justify-center"
              activeOpacity={0.7}
            >
              {isPasswordVisible ? (
                <EyeIcon width={20} height={20} color={colors.inkFaint} />
              ) : (
                <EyeCloseIcon width={20} height={20} color={colors.inkFaint} />
              )}
            </TouchableOpacity>
          )}
        </View>

        {error && (
          <Typography variation="caption"
            className="mt-2"
            style={{ color: colors.error, fontSize: 13 }}
          >
            {error}
          </Typography>
        )}
      </View>
    );
  },
);

FormInput.displayName = "FormInput";

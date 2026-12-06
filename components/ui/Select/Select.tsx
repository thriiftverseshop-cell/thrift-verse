import { ChevronRightIcon, SearchIcon } from "@/components/icons";
import CheckIcon from "@/components/icons/CheckIcon";
import { Colors, INPUT_COLORS } from "@/constants/theme";
import React, { useRef, useState } from "react";
import {
  Dimensions,
  FlatList,
  ListRenderItem,
  Pressable,
  TextInput,
  type TextInputInstance,
  TouchableOpacity,
  View,
} from "react-native";
import { BottomSheet } from "../BottomSheet";
import { SearchInput } from "../SearchInput";
import Typography from "../Typography";
import { alpha, colors, fonts } from "@/constants/tokens";

export type SelectVariant = "default" | "error" | "disabled";

export interface SelectOption {
  label: string;
  value: string;
  description?: string;
  searchableText?: string;
}

interface SelectProps {
  label?: string;
  placeholder?: string;
  variant?: SelectVariant;
  leftIcon?: React.ReactNode;
  containerClassName?: string;
  labelClassName?: string;
  errorMessage?: string;
  value?: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  searchable?: boolean;
  searchPlaceholder?: string;
  modalTitle?: string;
  disabled?: boolean;
}

const MODAL_HEIGHT = Dimensions.get("window").height * 0.8;

export function Select({
  label,
  placeholder = "Select an option",
  variant = "default",
  leftIcon,
  containerClassName,
  labelClassName,
  errorMessage,
  value,
  options,
  onChange,
  searchable = true,
  searchPlaceholder = "Search...",
  modalTitle,
  disabled = false,
}: SelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef<TextInputInstance>(null);

  const selectedOption = options.find((opt) => opt.value === value);
  const isDisabled = variant === "disabled" || disabled;

  const handleSelect = (optionValue: string) => {
    onChange(optionValue);
    setIsOpen(false);
    setSearchQuery("");
  };

  const handleClose = () => {
    setIsOpen(false);
    setSearchQuery("");
  };

  const showSearch = searchable && options.length > 5;

  const filteredOptions = options.filter((option) => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase().trim();
    return (
      option.label.toLowerCase().includes(query) ||
      option.description?.toLowerCase().includes(query) ||
      option.searchableText?.toLowerCase().includes(query)
    );
  });

  const borderColor =
    variant === "error" || errorMessage ? colors.error : INPUT_COLORS.border;

  const renderOption: ListRenderItem<SelectOption> = ({ item: option }) => {
    const isSelected = option.value === value;
    return (
      <TouchableOpacity
        onPress={() => handleSelect(option.value)}
className="py-4 px-4 rounded-card my-1 flex-row items-center justify-between"
        style={{
          backgroundColor: isSelected
            ? alpha(colors.amber, 0.15)
            : "transparent",
        }}
        activeOpacity={0.7}
      >
        <View className="flex-1 mr-2">
          <Typography variation="body" style={{ color: Colors.light.text }}>
            {option.label}
          </Typography>
          {option.description && (
            <Typography
              variation="body-sm"
              className={`mt-1 ${isSelected ? "text-gray-300" : "text-gray-500"}`}
            >
              {option.description}
            </Typography>
          )}
        </View>
        {isSelected && (
          <CheckIcon width={20} height={20} color={INPUT_COLORS.icon} />
        )}
      </TouchableOpacity>
    );
  };

  return (
    <View>
      <SelectTrigger
        label={label}
        labelClassName={labelClassName}
        containerClassName={containerClassName}
        leftIcon={leftIcon}
        placeholder={placeholder}
        valueLabel={selectedOption?.label}
        borderColor={borderColor}
        disabled={isDisabled}
        errorMessage={errorMessage}
        onPress={() => setIsOpen(true)}
      />

      {/* The app's BottomSheet: fixed height so the list doesn't jump as a
          search narrows it, growing to full height while the keyboard is up. */}
      <BottomSheet
        visible={isOpen}
        onClose={handleClose}
        title={modalTitle || label || "Select an option"}
        height={MODAL_HEIGHT}
        scrollable={false}
        padded={false}
      >
        {showSearch && (
          <View className="px-5 pb-3">
            <SearchInput
              ref={searchInputRef}
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder={searchPlaceholder}
              clearable
              onClear={() => searchInputRef.current?.focus()}
            />
          </View>
        )}

        {/* Options List */}
        <FlatList
          data={filteredOptions}
          renderItem={renderOption}
          keyExtractor={(item) => item.value}
          contentContainerStyle={{
            paddingHorizontal: 16,
            flexGrow: 1,
          }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          ItemSeparatorComponent={() => (
            <View className="h-px bg-line" />
          )}
          ListEmptyComponent={
            <View className="flex-1 justify-center items-center py-12">
              <SearchIcon width={40} height={40} color={colors.lineStrong} />
              <Typography variation="body" className="text-gray-500 mt-3">
                {searchQuery.trim()
                  ? `No results for "${searchQuery.trim()}"`
                  : "No options available"}
              </Typography>
              {searchQuery.trim() && (
                <Typography
                  variation="body-sm"
                  className="text-gray-400 mt-1"
                >
                  Try a different search term
                </Typography>
              )}
            </View>
          }
        />
      </BottomSheet>
    </View>
  );
}

export interface SelectTriggerProps {
  label?: string;
  labelClassName?: string;
  containerClassName?: string;
  leftIcon?: React.ReactNode;
  placeholder?: string;
  /** What's picked, or undefined to show the placeholder. */
  valueLabel?: string;
  /** Defaults to the error red when there's an error message, else the input border. */
  borderColor?: string;
  disabled?: boolean;
  errorMessage?: string;
  onPress: () => void;
  accessibilityLabel?: string;
}

/**
 * The closed select field — label, pill with the value or placeholder and a
 * chevron, error under it. Select opens its option sheet from it; pickers with
 * their own sheet (BrandPicker) use it so every select row looks the same.
 */
export function SelectTrigger({
  label,
  labelClassName,
  containerClassName,
  leftIcon,
  placeholder,
  valueLabel,
  borderColor,
  disabled = false,
  errorMessage,
  onPress,
  accessibilityLabel,
}: SelectTriggerProps) {
  const border = borderColor ?? (errorMessage ? colors.error : INPUT_COLORS.border);
  return (
    <View>
      {/* Label */}
      {label && (
        <Typography
          variation="h3"
          className={
            labelClassName || "text-input-label font-sans-semibold mb-2"
          }
        >
          {label}
        </Typography>
      )}

      {/* Select Trigger - Search Style */}
      <Pressable
        onPress={() => !disabled && onPress()}
        disabled={disabled}
        accessibilityRole={accessibilityLabel ? "button" : undefined}
        accessibilityLabel={accessibilityLabel}
        className={
          containerClassName ||
          `flex-row items-center rounded-full h-input px-4 bg-white border-[1.5px] ${
            disabled ? "opacity-50" : ""
          }`
        }
        style={{ borderColor: border }}
      >
        {/* Search Icon */}
        {leftIcon && <View className="mr-2">{leftIcon}</View>}

        {/* Selected Value / Placeholder Text Input (non-editable) */}
        <View className="flex-1">
          <TextInput
            editable={false}
            style={{
              color: valueLabel
                ? INPUT_COLORS.text
                : INPUT_COLORS.placeholder,
              fontSize: 16,
              fontFamily: fonts.regular,
            }}
            className="font-sans-regular text-input-text"
            value={valueLabel || ""}
            placeholder={placeholder}
            placeholderTextColor={INPUT_COLORS.placeholder}
            pointerEvents="none"
          />
        </View>

        {/* Chevron */}
        <View className="ml-2">
          <ChevronRightIcon width={16} height={16} color={INPUT_COLORS.icon} />
        </View>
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

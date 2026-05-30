import { Typography } from "@/components/ui/Typography/Typography";
import React from "react";
import { View } from "react-native";

/**
 * +977 country prefix shown inside a phone Input via the `leftIcon` slot.
 * Visually separated from the editable digits by a thin divider.
 */
export function PhoneCountryPrefix() {
  return (
    <View className="flex-row items-center pr-2 mr-2 border-r border-ui-border-light">
      <Typography variation="body" className="text-input-text font-sans-semibold">
        +977
      </Typography>
    </View>
  );
}

export default PhoneCountryPrefix;

import SearchIcon from "@/components/icons/SearchIcon";
import { Typography } from "@/components/ui/Typography";
import { useOpenExplore } from "@/hooks/useOpenExplore";
import React from "react";
import { TouchableOpacity, View } from "react-native";
import { alpha, colors } from "@/constants/tokens";

export const HomeExploreSearchBar: React.FC = () => {
  const openExplore = useOpenExplore();

  return (
    <TouchableOpacity
      onPress={() => openExplore()}
      activeOpacity={0.75}
      className="mx-5 mt-4"
      accessibilityLabel="Search marketplace"
      accessibilityRole="search"
    >
      <View
        className="flex-row items-center bg-white rounded-full px-5"
        style={{
          height: 50,
          shadowColor: colors.ink,
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.06,
          shadowRadius: 8,
          elevation: 2,
          borderWidth: 1,
          borderColor: alpha(colors.ink, 0.08),
        }}
      >
        <SearchIcon width={18} height={18} color={colors.inkFaint} />
        <Typography
          variation="body"
          style={{ color: colors.inkFaint, marginLeft: 10, flex: 1, fontSize: 15 }}
        >
          Search items, brands, or stores
        </Typography>
      </View>
    </TouchableOpacity>
  );
};

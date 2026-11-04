import React from "react";
import {
  RefreshControl,
  ScrollView,
  type ScrollViewInstance,
  ScrollViewProps,
} from "react-native";
import { colors } from "@/constants/tokens";

interface RefreshScrollViewProps extends ScrollViewProps {
  refreshing: boolean;
  onRefresh: () => void;
  children: React.ReactNode;
}

export const RefreshScrollView = React.forwardRef<
  ScrollViewInstance,
  RefreshScrollViewProps
>(
  (
    { refreshing, onRefresh, children, contentContainerStyle, ...props },
    ref,
  ) => {
    return (
      <ScrollView
        ref={ref}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[{ paddingBottom: 140 }, contentContainerStyle]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.ink}
            colors={[colors.ink]}
          />
        }
        {...props}
      >
        {children}
      </ScrollView>
    );
  },
);

RefreshScrollView.displayName = "RefreshScrollView";

import ChevronLeftIcon from "@/components/icons/ChevronLeftIcon";
import { IconButton } from "@/components/ui/IconButton";
import { Wordmark, type WordmarkSize } from "@/components/ui/Wordmark";
import { controlHeights, spacing } from "@/constants/tokens";
import { useRouter } from "expo-router";
import React from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleProp,
  View,
  ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/**
 * Both side slots reserve the same width — one IconButton diameter — so the
 * wordmark stays optically centred no matter what the sides hold (nothing, a
 * back chevron, or an action). Centring the row alone would shift the logo
 * whenever only one side is filled.
 */
const SLOT_WIDTH = controlHeights.secondary; // 44

interface BrandHeaderLayoutProps {
  children: React.ReactNode;
  /** Wordmark size in the header. Welcome uses "lg"; default "md". */
  logoSize?: WordmarkSize;
  /** Back chevron in the left slot. On by default; root screens opt out. */
  showBackButton?: boolean;
  onBack?: () => void;
  /** Replaces the left slot entirely — takes precedence over showBackButton. */
  headerLeft?: React.ReactNode;
  /** Right slot: an IconButton, a text action, a badge. Empty by default. */
  headerRight?: React.ReactNode;
  /** Wrap children in a ScrollView (default true). Turn off for screens that
      manage their own scrolling / lists. */
  scrollable?: boolean;
  /** Style for the content container (ScrollView content or the flex body). */
  contentStyle?: StyleProp<ViewStyle>;
  wordmark?: boolean;
}

/**
 * Screen scaffold for the v2.1 redesign — every new-design screen goes here.
 *
 * White ground (the redesign is white-dominant on every screen), safe-area
 * padding, and a three-slot header: left action · centred wordmark · right
 * action. Content scrolls beneath by default; `flexGrow` lets short content
 * push its footer to the bottom (welcome pins its CTAs this way).
 *
 * Sibling layouts: AuthScreenLayout is the pre-redesign auth scaffold and
 * stays with the old screens until each one is migrated.
 */
export function BrandHeaderLayout({
  children,
  logoSize = "md",
  wordmark = true,
  showBackButton = true,
  onBack,
  headerLeft,
  headerRight,
  scrollable = true,
  contentStyle,
}: BrandHeaderLayoutProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const body = scrollable ? (
    <ScrollView
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[
        {
          flexGrow: 1,
          paddingBottom: Math.max(insets.bottom, spacing.md),
        },
        contentStyle,
      ]}
    >
      {children}
    </ScrollView>
  ) : (
    <View
      className="flex-1"
      style={[
        { paddingBottom: Math.max(insets.bottom, spacing.md) },
        contentStyle,
      ]}
    >
      {children}
    </View>
  );

  return (
    <View
      className="flex-1 bg-white"
      style={{ paddingTop: insets.top + spacing.sm }}
    >
      {/* ── Header: left · wordmark · right ────────────────────── */}
      <View className="flex-row items-center px-gutter pb-2">
        <View className="items-start" style={{ width: SLOT_WIDTH }}>
          {headerLeft ??
            (showBackButton ? (
              <IconButton
                icon={ChevronLeftIcon}
                onPress={onBack ?? (() => router.back())}
                accessibilityLabel="Go back"
              />
            ) : null)}
        </View>
        {wordmark ?? (
          <View className="flex-1 items-center">
            <Wordmark size={logoSize} />
          </View>
        )}
        {headerRight ?? (
          <View className="items-end" style={{ width: SLOT_WIDTH }}>
            {headerRight}
          </View>
        )}
      </View>

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {body}
      </KeyboardAvoidingView>
    </View>
  );
}

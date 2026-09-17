import ChevronLeftIcon from "@/components/icons/ChevronLeftIcon";
import { IconButton } from "@/components/ui/IconButton";
import { Wordmark, type WordmarkSize } from "@/components/ui/Wordmark";
import { spacing } from "@/constants/tokens";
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
// One IconButton diameter plus a little air. Deliberately a literal, not
// controlHeights.secondary — the header slot has nothing to do with how tall
// a button is, and used to widen every time the button scale moved.
const SLOT_WIDTH = 46;

interface BrandHeaderLayoutProps {
  children: React.ReactNode;
  /** Wordmark size in the header. Welcome uses "lg"; default "md". */
  logoSize?: WordmarkSize;
  /** Back chevron in the left slot. On by default; root screens opt out. */
  showBackButton?: boolean;
  onBack?: () => void;
  /** Disc colour behind the back chevron. Defaults to the `soft` canvas disc. */
  backButtonBackground?: string;
  /** Chevron colour. Set it alongside the disc so the pair stays legible. */
  backButtonIconColor?: string;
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
  logoSize = "sm",
  wordmark = true,
  showBackButton = true,
  onBack,
  backButtonBackground,
  backButtonIconColor,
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
      style={{
        paddingTop: insets.top + spacing.md,
      }}
    >
      <View className="flex-row items-center px-hero pb-2">
        <View className="items-start " style={{ width: SLOT_WIDTH }}>
          {headerLeft ??
            (showBackButton ? (
              <IconButton
                icon={ChevronLeftIcon}
                // Nothing to go back to (e.g. sign-in after a replace) → Welcome.
                onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace("/(auth)/welcome")))}
                accessibilityLabel="Go back"
                backgroundColor={backButtonBackground}
                iconColor={backButtonIconColor}
              />
            ) : null)}
        </View>
        <View className="flex-1 items-center">
          {wordmark ? <Wordmark size={logoSize} /> : null}
        </View>
        <View className="items-end" style={{ width: SLOT_WIDTH }}>
          {headerRight}
        </View>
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

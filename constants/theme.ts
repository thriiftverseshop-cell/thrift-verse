/**
 * ============================================================================
 * theme.ts — COMPATIBILITY LAYER over constants/tokens.js
 * ============================================================================
 *
 * There are NO values in this file. Everything is derived from
 * `constants/tokens.js`, the single source of truth.
 *
 * NEW CODE SHOULD IMPORT FROM tokens DIRECTLY:
 *
 *     import { colors, fonts, alpha } from "@/constants/tokens";
 *
 * This file exists so the ~20 places that already import `Colors`,
 * `INPUT_COLORS`, `typography` etc. keep working. It re-exports the same
 * shapes, now backed by tokens.
 */

import { Platform } from "react-native";
import {
  alpha,
  colors,
  controlHeights,
  fonts,
  radius,
  shadows,
  spacing,
  typeScale,
} from "./tokens";

// Re-export the source of truth so `@/constants/theme` callers can reach it too.
export {
  alpha,
  colors,
  controlHeights,
  fonts,
  radius,
  shadows,
  spacing,
  typeScale,
};

/** @deprecated Import `colors` from `@/constants/tokens` instead. */
export const palette = {
  surface: colors.surface,
  canvas: colors.canvas,
  tanWash: colors.tanWash,
  ink: colors.ink,
  inkSoft: colors.inkSoft,
  inkFaint: colors.inkFaint,
  line: colors.line,
  lineStrong: colors.lineStrong,
  amber: colors.amber,
  caramel: colors.caramel,
  gold: colors.gold,
  esewa: colors.esewa,
} as const;

/** @deprecated Import `colors` from `@/constants/tokens` instead. */
export const statusColors = {
  success: colors.success,
  successBg: colors.successFill,
  error: colors.error,
  errorBg: colors.errorFill,
  warning: colors.warning,
  warningBg: colors.warningFill,
  info: colors.info,
  infoBg: colors.infoFill,
  refund: colors.refund,
  refundBg: colors.refundFill,
} as const;

export const Colors = {
  light: {
    text: colors.ink,
    background: colors.canvas,
    tint: colors.amber,
    icon: colors.inkSoft,
    tabIconDefault: colors.inkFaint,
    tabIconSelected: colors.ink,
    border: colors.line,
  },
  dark: {
    text: colors.surface,
    background: colors.ink,
    tint: colors.amber,
    icon: colors.inkFaint,
    tabIconDefault: colors.inkSoft,
    tabIconSelected: colors.surface,
    border: alpha(colors.white, 0.12),
  },
};

export const INPUT_COLORS = {
  label: colors.ink,
  border: colors.lineStrong,
  borderFocus: colors.ink,
  placeholder: colors.inkFaint,
  text: colors.ink,
  icon: colors.inkSoft,
};

export const Fonts = Platform.select({
  ios: {
    sans: "system-ui",
    serif: "ui-serif",
    rounded: "ui-rounded",
    mono: "ui-monospace",
  },
  default: {
    sans: "normal",
    serif: "serif",
    rounded: "normal",
    mono: "monospace",
  },
  web: {
    sans: `'Plus Jakarta Sans', system-ui, -apple-system, sans-serif`,
    serif: `'Plus Jakarta Sans', Georgia, serif`,
    rounded: `'Plus Jakarta Sans', 'SF Pro Rounded', sans-serif`,
    mono: "SFMono-Regular, Menlo, Monaco, Consolas, 'Courier New', monospace",
  },
});

/** @deprecated Import `fonts` from `@/constants/tokens` instead. */
export const fontFamilies = {
  jakarta: fonts,
  // Both legacy families now resolve to Jakarta.
  folito: fonts,
  nunitoSans: fonts,
};

/** @deprecated Use `typeScale` / the `Typography` component. */
export const fontSizes = {
  display: typeScale.display.fontSize,
  h1: typeScale.h1.fontSize,
  h2: typeScale.h2.fontSize,
  h3: typeScale.h3.fontSize,
  h4: typeScale.h4.fontSize,
  h5: typeScale.h5.fontSize,
  xl: typeScale.h3.fontSize,
  lg: typeScale.body.fontSize,
  md: typeScale.body.fontSize,
  base: typeScale.body.fontSize,
  sm: typeScale["body-sm"].fontSize,
  xs: typeScale.caption.fontSize,
  xxs: typeScale.overline.fontSize,
};

export const lineHeights = { tight: 1.2, normal: 1.55, relaxed: 1.75 };

/** @deprecated Use the `Typography` component. */
export const typography = {
  displayText: { ...typeScale.display, color: colors.ink },
  headingLightText: {
    fontFamily: fonts.light,
    fontSize: typeScale.h3.fontSize,
    color: colors.ink,
  },
  headingRegularText: {
    fontFamily: fonts.regular,
    fontSize: typeScale.h3.fontSize,
    color: colors.ink,
  },
  headingMediumText: {
    fontFamily: fonts.medium,
    fontSize: typeScale.h3.fontSize,
    color: colors.ink,
  },
  headingSemiboldText: { ...typeScale.h3, color: colors.ink },
  headingBoldText: { ...typeScale.h2, color: colors.ink },
  headingExtraboldText: { ...typeScale.h1, color: colors.ink },
  headingBlackText: { ...typeScale.display, color: colors.ink },

  bodyExtralightText: {
    fontFamily: fonts.extralight,
    fontSize: typeScale.body.fontSize,
    color: colors.ink,
  },
  bodyLightText: {
    fontFamily: fonts.light,
    fontSize: typeScale.body.fontSize,
    color: colors.ink,
  },
  bodyRegularText: { ...typeScale.body, color: colors.ink },
  bodyMediumText: {
    fontFamily: fonts.medium,
    fontSize: typeScale.body.fontSize,
    color: colors.ink,
  },
  bodySemiboldText: {
    fontFamily: fonts.semibold,
    fontSize: typeScale.body.fontSize,
    color: colors.ink,
  },
  bodyBoldText: {
    fontFamily: fonts.bold,
    fontSize: typeScale.body.fontSize,
    color: colors.ink,
  },
  bodyExtraboldText: {
    fontFamily: fonts.extrabold,
    fontSize: typeScale.body.fontSize,
    color: colors.ink,
  },
  bodyBlackText: {
    fontFamily: fonts.black,
    fontSize: typeScale.body.fontSize,
    color: colors.ink,
  },

  bodySmallText: { ...typeScale["body-sm"], color: colors.inkSoft },
  bodySmallSemiboldText: {
    fontFamily: fonts.semibold,
    fontSize: typeScale["body-sm"].fontSize,
    color: colors.ink,
  },
  captionText: { ...typeScale.caption, color: colors.inkSoft },
  labelText: { ...typeScale.overline, color: colors.inkSoft },
  priceText: { ...typeScale.price, color: colors.ink },

  mainRegularText: { ...typeScale.body, color: colors.ink },
  mainMediumText: {
    fontFamily: fonts.medium,
    fontSize: typeScale.body.fontSize,
    color: colors.ink,
  },
  mainSemiboldText: {
    fontFamily: fonts.semibold,
    fontSize: typeScale.body.fontSize,
    color: colors.ink,
  },
  mainBoldText: {
    fontFamily: fonts.bold,
    fontSize: typeScale.body.fontSize,
    color: colors.ink,
  },
};

export type TextIntent =
  | "default"
  | "success"
  | "error"
  | "warning"
  | "info"
  | "muted"
  | "faint"
  | "accent"
  | "inverse";

/** Token utility classes — generated from tokens via tailwind.config.js. */
export const TYPOGRAPHY_VARIANTS: Record<TextIntent, string> = {
  default: "text-ink dark:text-white",
  success: "text-status-success",
  error: "text-status-error",
  warning: "text-status-warning",
  info: "text-status-info",
  muted: "text-ink-soft",
  faint: "text-ink-faint",
  accent: "text-caramel",
  inverse: "text-white",
} as const;

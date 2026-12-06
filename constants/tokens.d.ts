/**
 * Types for constants/tokens.js — the single source of truth.
 *
 * tokens.js is plain CommonJS because tailwind.config.js runs in Node and must
 * `require()` it before TypeScript exists. This file gives the app full typing
 * and autocomplete over the same values.
 *
 * If you add a token to tokens.js, add it here too.
 */

export declare const colors: {
  // Ground
  white: string;
  surface: string;
  canvas: string;
  canvasSunk: string;
  tanWash: string;
  tanLine: string;
  // Ink
  ink: string;
  inkSoft: string;
  inkFaint: string;
  inkLift: string;
  inkDeep: string;
  // Hairlines
  line: string;
  lineStrong: string;
  // Accent
  amber: string;
  caramel: string;
  gold: string;
  goldDeep: string;
  esewa: string;
  deal: string;
  dealWas: string;
  launch: string;
  launchGlow: string;
  launchEdge: string;
  logo: {
    terracotta: string;
    teal: string;
    orange: string;
    cream: string;
  };
  // Status
  success: string;
  successSurface: string;
  successFill: string;
  successBorder: string;
  successText: string;
  successDeep: string;
  error: string;
  errorSurface: string;
  errorFill: string;
  errorBorder: string;
  errorText: string;
  errorDeep: string;
  warning: string;
  warningSurface: string;
  warningFill: string;
  warningBorder: string;
  warningText: string;
  warningDeep: string;
  info: string;
  infoSurface: string;
  infoFill: string;
  infoBorder: string;
  infoText: string;
  infoDeep: string;
  refund: string;
  refundSurface: string;
  refundFill: string;
  refundBorder: string;
  refundText: string;
  refundDeep: string;
  // Data viz
  chart: {
    amber: string;
    ink: string;
    teal: string;
    indigo: string;
    lime: string;
    orange: string;
    green: string;
    slate: string;
  };
  // Third-party brand
  brandExternal: { twitter: string; esewa: string };
};

/** alpha(colors.ink, 0.06) -> "rgba(35, 28, 28, 0.06)" */
export declare function alpha(hex: string, opacity: number): string;

export declare const fonts: {
  extralight: string;
  light: string;
  regular: string;
  medium: string;
  semibold: string;
  bold: string;
  extrabold: string;
  black: string;
};

export type TypeVariation =
  | "display"
  | "h1"
  | "h2"
  | "h3"
  | "h4"
  | "h5"
  | "body"
  | "body-sm"
  | "body-xs"
  | "button"
  | "button-lg"
  | "caption"
  | "label"
  | "overline"
  | "price";

export declare const typeScale: Record<
  TypeVariation,
  {
    fontSize: number;
    fontFamily: string;
    lineHeight: number;
    letterSpacing?: number;
    textTransform?: "uppercase";
    fontVariant?: string[];
  }
>;

export declare const radius: {
  pill: number;
  img: number;
  card: number;
  gallery: number;
  sheet: number;
};

export declare const controlHeights: {
  hero: number;
  primary: number;
  secondary: number;
  input: number;
  dense: number;
  small: number;
  addBar: number;
  chip: number;
  stepper: number;
  categoryCircle: number;
  iconButton: number;
  tabItem: number;
};

export declare const iconSizes: {
  sm: number;
  md: number;
  lg: number;
};

export declare const spacing: {
  xs: number;
  sm: number;
  md: number;
  gutter: number;
  lg: number;
  hero: number;
  section: number;
  xxl: number;
};

export declare const shadows: { L1: string; L2: string };

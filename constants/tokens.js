/**
 * ============================================================================
 * THRIFTVERSE DESIGN TOKENS — THE SINGLE SOURCE OF TRUTH
 * ============================================================================
 *
 * Design system v2.1.
 *
 * THIS IS THE ONLY FILE THAT CONTAINS A COLOR OR A FONT NAME.
 * Change a value here and it changes everywhere in the app:
 *
 *      constants/tokens.js          <-- you edit this
 *              |
 *              +--> tailwind.config.js   (all `className` utilities)
 *              +--> constants/theme.ts   (typed values for props)
 *              +--> global.css           (web CSS vars — run `npm run tokens:css`)
 *              +--> every screen + component (imports `colors` / `fonts`)
 *
 * RULES
 *   1. Never write a hex code, an rgba(), or a font-family name anywhere else.
 *      Import from here instead:  import { colors, fonts } from "@/constants/tokens";
 *   2. For className, use the token utilities: `bg-canvas`, `text-ink`,
 *      `border-line`, `font-sans-bold`. They are generated from this file.
 *   3. For transparency, use alpha(): alpha(colors.ink, 0.06) — never a literal rgba.
 *
 * Plain CommonJS on purpose: tailwind.config.js runs in Node and must `require()`
 * this before TypeScript exists.
 */

// ============================================================================
// 1. COLOR
// ============================================================================

const colors = {
  // --- Ground -------------------------------------------------------------
  /** The dominant ground. ~72% of the app. */
  white: "#FFFFFF",
  surface: "#FFFFFF",
  /** App background, and the STORE side's screen ground. */
  canvas: "#FAF9F7",
  /** A step down from canvas — quiet fills, inactive chips, skeletons. */
  canvasSunk: "#F2EFEB",
  /** Warm promo wash. */
  tanWash: "#F8EEDD",
  /** Hairline on a tanWash fill — `line` disappears against it. */
  tanLine: "#EBD9BC",

  // --- Ink (text) ---------------------------------------------------------
  /** Primary text and primary buttons. 16.7:1 on white. */
  ink: "#332522",
  /** Secondary text. */
  inkSoft: "#756663",
  /** Tertiary text, placeholders, disabled. */
  inkFaint: "#9C8F8A",
  /** Gradient companions of ink — the Thrift Coin surfaces ramp between these. */
  inkLift: "#51413B",
  inkDeep: "#3A2B27",

  // --- Hairlines (this is where depth comes from, not shadows) ------------
  line: "#ECE7E2",
  lineStrong: "#DCD5CE",

  // --- Accent -------------------------------------------------------------
  /** FILLS ONLY. Fails text contrast — use `caramel` for text. */
  amber: "#C98F4E",
  /** The text-safe accent. Links, accented labels. */
  caramel: "#96602A",
  /** Thrift Coins. Always ink on top, never white. */
  gold: "#FCD34D",
  /** Darker gold for text/icons on a light ground. */
  goldDeep: "#B8860B",
  /** eSewa. Third-party moment only — never as a general success color. */
  esewa: "#4CA32E",
  /**
   * Deals. `deal` is the price a discounted item sells at, and its "-55%" pill
   * (5.5:1 on white, so it works as text and under white text). `dealWas` is
   * the struck-through original price beside it (5.1:1).
   */
  deal: "#047857",
  dealWas: "#C73E1D",

  // --- Launch ---------------------------------------------------------------
  /**
   * The cold-start ground: deep espresso. The native splash (app.config.js)
   * is this color alone, and components/app-launch/AnimatedSplash opens on it
   * and fades the logo in, so the handoff has no seam.
   * `launchGlow` / `launchEdge` are the centre and corners of its vignette.
   */
  launch: "#2A1F1C",
  launchGlow: "#4A342E",
  launchEdge: "#1C1412",

  // --- Logo artwork -----------------------------------------------------------
  /**
   * The colors baked into assets/logo/*.png, sampled from the artwork. Only
   * for drawing things that must sit beside the logo and look like part of it
   * (the splash's orbiting items) — never as UI colors.
   */
  logo: {
    terracotta: "#C08B7B",
    teal: "#2E5E5A",
    orange: "#D17A2C",
    cream: "#F5F1E6",
  },

  // --- Status -------------------------------------------------------------
  // Each status is a RAMP, not a pair. Use them in this order:
  //   surface  palest — a banner/card ground
  //   fill     tinted — a chip/badge ground ON a surface
  //   border   the hairline that outlines either of the above
  //   base     the saturated hue — icons and bars, NOT text on a light tint
  //   text     readable on `fill` / `surface` (>= 4.5:1)
  //   deep     text one step stronger, for small or secondary labels
  //
  // A background and its border must never be the same token.
  success: "#059669",
  successSurface: "#ECFDF5",
  successFill: "#D1FAE5",
  successBorder: "#A7F3D0",
  successText: "#065F46",
  successDeep: "#047857",

  error: "#DC2626",
  errorSurface: "#FEF2F2",
  errorFill: "#FEE2E2",
  errorBorder: "#FECACA",
  errorText: "#991B1B",
  errorDeep: "#7F1D1D",

  warning: "#D97706",
  warningSurface: "#FFFBEB",
  warningFill: "#FEF3C7",
  warningBorder: "#FDE68A",
  warningText: "#92400E",
  warningDeep: "#B45309",

  info: "#2563EB",
  infoSurface: "#EFF6FF",
  infoFill: "#DBEAFE",
  infoBorder: "#BFDBFE",
  infoText: "#1E40AF",
  infoDeep: "#1D4ED8",

  refund: "#7C3AED",
  refundSurface: "#F5F3FF",
  refundFill: "#E9D5FF",
  refundBorder: "#DDD6FE",
  refundText: "#5B21B6",
  refundDeep: "#6D28D9",

  // --- Data visualisation -------------------------------------------------
  // Charts need hues the brand palette does not carry. Kept apart so they are
  // never mistaken for status or brand colors.
  chart: {
    amber: "#C98F4E",
    ink: "#231C1C",
    teal: "#0891B2",
    indigo: "#6366F1",
    lime: "#84CC16",
    orange: "#EA580C",
    green: "#15803D",
    slate: "#64748B",
  },

  // --- Third-party brand --------------------------------------------------
  // Only ever used to represent that company.
  brandExternal: {
    twitter: "#1D9BF0",
    esewa: "#4CA32E",
  },
};

// ============================================================================
// 2. TRANSPARENCY
// ============================================================================

/**
 * Build a translucent version of a token color.
 *
 *   alpha(colors.ink, 0.06)   ->  "rgba(35, 28, 28, 0.06)"
 *
 * Always use this instead of writing rgba() by hand, so that changing `ink`
 * above also changes every scrim, hairline and shadow derived from it.
 */
function alpha(hex, opacity) {
  const h = String(hex).replace("#", "");
  // #RGB and #RGBA are shorthand — expand each nibble before slicing, or the
  // blue channel comes back NaN and React Native drops the color entirely.
  const full = h.length <= 4 ? h.replace(/./g, (c) => c + c) : h;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    throw new Error(
      `alpha(): "${hex}" is not a hex color. Pass a token from constants/tokens.js.`,
    );
  }
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
}

// ============================================================================
// 3. TYPOGRAPHY
// ============================================================================

/**
 * Plus Jakarta Sans is the only family. Weight is carried by the FAMILY NAME,
 * never by `fontWeight`: the app loads one file per weight, so a numeric weight
 * would be synthesized or silently dropped on native.
 *
 * Registered in app/_layout.tsx — if you add a weight here, load it there too.
 */
const fonts = {
  extralight: "PlusJakartaSans_200ExtraLight",
  light: "PlusJakartaSans_300Light",
  regular: "PlusJakartaSans_400Regular",
  medium: "PlusJakartaSans_500Medium",
  semibold: "PlusJakartaSans_600SemiBold",
  bold: "PlusJakartaSans_700Bold",
  extrabold: "PlusJakartaSans_800ExtraBold",
  /** Jakarta tops out at 800 — `black` is an alias, not a ninth weight. */
  black: "PlusJakartaSans_800ExtraBold",
};

/** The v2.1 type ramp. `Typography variation="…"` reads straight from this. */
const typeScale = {
  display: { fontSize: 36, fontFamily: fonts.extrabold, lineHeight: 42 },
  h1: { fontSize: 24, fontFamily: fonts.bold, lineHeight: 30 },
  h2: { fontSize: 20, fontFamily: fonts.bold, lineHeight: 26 },
  h3: { fontSize: 17, fontFamily: fonts.semibold, lineHeight: 24 },
  // h4/h5 have no spec equivalent — bridge steps between h3 and body.
  h4: { fontSize: 16, fontFamily: fonts.semibold, lineHeight: 22 },
  h5: { fontSize: 15, fontFamily: fonts.semibold, lineHeight: 21 },
  body: { fontSize: 18, fontFamily: fonts.regular, lineHeight: 28 },
  "body-sm": { fontSize: 15, fontFamily: fonts.medium, lineHeight: 21 },
  "body-xs": { fontSize: 12, fontFamily: fonts.medium, lineHeight: 16 },
  button: { fontSize: 15, fontFamily: fonts.bold, lineHeight: 20 },
  /** Hero/large buttons carry a bigger label — 17 measured off the mock. */
  "button-lg": { fontSize: 16, fontFamily: fonts.bold, lineHeight: 24 },
  caption: { fontSize: 12, fontFamily: fonts.medium, lineHeight: 16 },
  /** Form-field label. (The spec's 11/700 caps style is `overline`.) */
  label: { fontSize: 13, fontFamily: fonts.semibold, lineHeight: 18 },
  overline: {
    fontSize: 11,
    fontFamily: fonts.bold,
    lineHeight: 14,
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  /** Prices and dashboard numbers. */
  price: {
    fontSize: 15,
    fontFamily: fonts.extrabold,
    lineHeight: 20,
    fontVariant: ["tabular-nums"],
  },
};

// ============================================================================
// 4. GEOMETRY
// ============================================================================

/** Pills for controls, soft corners for content. */
const radius = {
  pill: 9999, // buttons, inputs, search, chips, avatars
  img: 16, // product images
  card: 18, // cards, textareas
  gallery: 20, // full-bleed PDP gallery
  sheet: 28, // bottom sheets (top corners only) — 28 measured off the Flow 00 mock
};

/**
 * Control heights.
 * v2.1.2 (client revision, 2026-09-01): buttons scaled up to match the Flow 00
 * mocks — hero 52, primary 50, secondary 46. Inputs deliberately did NOT move;
 * they keep their own `input` step so form fields never grow as a side effect
 * of a button change again.
 * v2.1.3 (2026-09-01): +8 on every button step — 4pt of vertical padding top
 * and bottom. Inputs, chips and the dense steps stay where they were, so a
 * button now sits 8 taller than the field above it.
 * v2.1.4 (2026-09-01): +4 on `input` — 2pt top and bottom, by request. Buttons
 * still clear fields by 8.
 */
const controlHeights = {
  hero: 60, // hero + docked bars (PDP buy bar, welcome CTA)
  primary: 58, // primary button
  secondary: 54, // secondary button
  input: 50, // text inputs, selects, search
  dense: 42, // OTP cell, dense input
  small: 44, // small button, large chip
  addBar: 38,
  chip: 32, // chips range 28–36
  stepper: 30, // qty stepper circle
  // v2.1.5 (2026-09-13): sized to the auth flow's on-device scale. Flow mocks
  // are drawn on a 320pt phone; a real one is ~393pt, so mock px × ~1.2,
  // snapped to a step (see docs/DESIGN_SYSTEM_V2.1.md → "Sizing on device").
  categoryCircle: 60, // Home category buttons (mock 52)
  iconButton: 48, // round header actions — bag, bell (mock 40)
  tabItem: 54, // closet bottom-tab circle + active pill (mock 42) → 72pt bar
};

/**
 * Icon sizes, as the auth flow uses them: 20 is the default (inputs, buttons,
 * header chevron), 24 for emphasis (tabs, card icons), 16 inline with small text.
 */
const iconSizes = {
  sm: 16,
  md: 20,
  lg: 24,
};

/**
 * 8pt grid (4pt half-steps). Tailwind's default scale already covers most of
 * these — xs=1, sm=2, md=4, lg=6, section=8 — so in className use those; the
 * named steps below exist for the two off-scale values and for style props
 * that need a raw number.
 */
const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  gutter: 18, // app screen edge padding
  lg: 24,
  hero: 30, // marketing/onboarding edge padding — wider, lets the art breathe
  section: 32,
  xxl: 48,
};

/** Elevation is rare in v2.1 — borders and spacing carry depth. */
const shadows = {
  L1: `0 4px 20px ${alpha(colors.ink, 0.06)}`,
  L2: `0 8px 30px ${alpha(colors.ink, 0.1)}`,
};

module.exports = {
  colors,
  alpha,
  fonts,
  typeScale,
  radius,
  controlHeights,
  iconSizes,
  spacing,
  shadows,
};

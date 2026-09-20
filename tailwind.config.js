// tailwind.config.js
/** @type {import('tailwindcss').Config} */

// ============================================================================
// Every value here is DERIVED from constants/tokens.js — the single source of
// truth. There are deliberately NO literal colors, fonts or sizes in this file.
// To change the look of the app, edit constants/tokens.js.
// ============================================================================

const {
  colors: c,
  fonts,
  radius,
  controlHeights,
  spacing,
  shadows,
  typeScale,
} = require("./constants/tokens");

const px = (n) => `${n}px`;

module.exports = {
  content: [
    "./App.{js,jsx,ts,tsx}",
    "./app/**/*.{js,jsx,ts,tsx}",
    "./components/**/*.{js,jsx,ts,tsx}",
    "./contexts/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    fontFamily: {
      sans: [fonts.regular],

      "sans-extralight": [fonts.extralight],
      "sans-light": [fonts.light],
      "sans-regular": [fonts.regular],
      "sans-medium": [fonts.medium],
      "sans-semibold": [fonts.semibold],
      "sans-bold": [fonts.bold],
      "sans-extrabold": [fonts.extrabold],
      "sans-black": [fonts.black],

      // Legacy aliases — Folito is gone; these resolve to Jakarta so any
      // stragglers still render in the right family.
      serif: [fonts.bold],
      folito: [fonts.regular],
      "folito-medium": [fonts.medium],
      "folito-semibold": [fonts.semibold],
      "folito-bold": [fonts.bold],
      "folito-extrabold": [fonts.extrabold],
      "folito-black": [fonts.black],
    },
    extend: {
      colors: {
        // --- v2.1 core — prefer these -------------------------------------
        surface: c.surface, //  bg-surface
        canvas: { DEFAULT: c.canvas, sunk: c.canvasSunk }, //  bg-canvas / bg-canvas-sunk
        tanwash: c.tanWash, //  bg-tanwash

        ink: {
          DEFAULT: c.ink, //  text-ink
          soft: c.inkSoft, //  text-ink-soft
          faint: c.inkFaint, //  text-ink-faint
          lift: c.inkLift,
          deep: c.inkDeep,
        },
        line: {
          DEFAULT: c.line, //  border-line
          strong: c.lineStrong, //  border-line-strong
        },

        caramel: c.caramel, //  text-caramel
        gold: { DEFAULT: c.gold, deep: c.goldDeep },
        esewa: c.esewa,

        // --- Status --------------------------------------------------------
        status: {
          success: c.success,
          "success-surface": c.successSurface,
          "success-bg": c.successFill,
          "success-border": c.successBorder,
          "success-text": c.successText,
          "success-deep": c.successDeep,
          error: c.error,
          "error-surface": c.errorSurface,
          "error-bg": c.errorFill,
          "error-border": c.errorBorder,
          "error-text": c.errorText,
          "error-deep": c.errorDeep,
          warning: c.warning,
          "warning-surface": c.warningSurface,
          "warning-bg": c.warningFill,
          "warning-border": c.warningBorder,
          "warning-text": c.warningText,
          "warning-deep": c.warningDeep,
          info: c.info,
          "info-surface": c.infoSurface,
          "info-bg": c.infoFill,
          "info-border": c.infoBorder,
          "info-text": c.infoText,
          "info-deep": c.infoDeep,
          refund: c.refund,
          "refund-surface": c.refundSurface,
          "refund-bg": c.refundFill,
          "refund-border": c.refundBorder,
          "refund-text": c.refundText,
          "refund-deep": c.refundDeep,
        },

        chart: c.chart,

        // --- Brand namespace ----------------------------------------------
        // `amber` lives here rather than at the top level so Tailwind's own
        // amber-50…950 scale stays available to status chips.
        brand: {
          amber: c.amber,
          caramel: c.caramel,
          gold: c.gold,
          esewa: c.esewa,
          ink: c.ink,
          canvas: c.canvas,
          surface: c.surface,
          "tan-wash": c.tanWash,

          // Retired v1 names, re-pointed so old screens follow the new system.
          espresso: c.ink,
          tan: c.amber,
          beige: c.line,
          "off-white": c.canvas,
          badge: c.tanWash,
        },

        // --- Legacy aliases, all re-pointed at v2.1 ------------------------
        ui: {
          secondary: c.inkSoft,
          tertiary: c.inkFaint,
          "border-light": c.line,
          "border-themed": c.lineStrong,
          elite: c.gold,
          "referral-reward-bg": c.canvas,
        },
        "screen-bg": c.canvas,
        input: {
          label: c.ink,
          border: c.lineStrong,
          "border-focus": c.ink,
          placeholder: c.inkFaint,
          text: c.ink,
          icon: c.inkSoft,
        },
        semantic: {
          text: {
            primary: c.ink,
            secondary: c.inkSoft,
            tertiary: c.inkFaint,
            inverse: c.surface,
          },
          background: {
            primary: c.canvas,
            secondary: c.surface,
            tertiary: c.tanWash,
          },
          border: { light: c.line, themed: c.lineStrong, strong: c.inkFaint },
          interactive: {
            primary: c.amber,
            success: c.success,
            warning: c.warning,
            error: c.error,
            info: c.info,
          },
        },
        primary: { DEFAULT: c.ink, 500: c.ink, 700: c.ink },
        secondary: { DEFAULT: c.amber, 500: c.amber, 700: c.caramel },
        background: { DEFAULT: c.canvas, light: c.surface, dark: c.canvasSunk },
        border: c.line,
        muted: c.inkFaint,
        accent1: { DEFAULT: c.inkSoft, 500: c.inkSoft },
        accent2: { DEFAULT: c.amber, 500: c.amber },
      },

      // --- Control heights, as spacing steps ------------------------------
      spacing: {
        "control-hero": px(controlHeights.hero), //  h-control-hero   52
        control: px(controlHeights.primary), //  h-control        50
        "control-sm": px(controlHeights.secondary), //  h-control-sm     46
        input: px(controlHeights.input), //  h-input          46
        "control-dense": px(controlHeights.dense), //  h-control-dense  42
        "control-xs": px(controlHeights.small), //  h-control-xs     36
        "add-bar": px(controlHeights.addBar),
        chip: px(controlHeights.chip),
        stepper: px(controlHeights.stepper),
        "category-circle": px(controlHeights.categoryCircle),
        gutter: px(spacing.gutter), //  px-gutter  18 (app screens)
        hero: px(spacing.hero), //  px-hero    30 (marketing screens)
        section: px(spacing.section),
      },

      borderRadius: {
        img: px(radius.img),
        card: px(radius.card),
        gallery: px(radius.gallery),
        sheet: px(radius.sheet),
      },

      boxShadow: { L1: shadows.L1, L2: shadows.L2 },

      fontSize: Object.fromEntries(
        Object.entries(typeScale).map(([name, t]) => [
          name,
          [px(t.fontSize), { lineHeight: px(t.lineHeight) }],
        ]),
      ),
    },
  },
  plugins: [],
  presets: [require("nativewind/preset")],
};

// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require("eslint/config");
const expoConfig = require("eslint-config-expo/flat");

/**
 * Design-system guard.
 *
 * Colors and font families live in ONE place: constants/tokens.js.
 * These rules stop literals from creeping back into screens and components,
 * which is what made the palette impossible to change before.
 */
const designTokenRules = {
  files: [
    "app/**/*.{ts,tsx}",
    "components/**/*.{ts,tsx}",
    "lib/**/*.{ts,tsx}",
    "hooks/**/*.{ts,tsx}",
    "contexts/**/*.{ts,tsx}",
    "store/**/*.{ts,tsx}",
    "constants/**/*.{ts,tsx}",
    "scripts/**/*.{ts,tsx}",
  ],
  rules: {
    "no-restricted-syntax": [
      "warn",
      {
        selector:
          "Literal[value=/^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/]",
        message:
          "Hardcoded color. Import it from the design tokens instead: import { colors } from '@/constants/tokens' — or use a token class like `bg-canvas` / `text-ink`. Add the color to constants/tokens.js if it is genuinely new.",
      },
      {
        selector: "Literal[value=/rgba?\\(\\s*\\d+\\s*,/]",
        message:
          "Hardcoded rgba(). Use alpha() so the color follows the token: alpha(colors.ink, 0.06).",
      },
      {
        selector: "Literal[value=/^PlusJakartaSans_/]",
        message:
          "Hardcoded font family. Import it from the design tokens instead: import { fonts } from '@/constants/tokens'.",
      },
      {
        selector: "Literal[value=/font-\\[PlusJakartaSans_/]",
        message:
          "Arbitrary font class. Use a token class: font-sans-regular / -medium / -semibold / -bold / -extrabold.",
      },
      {
        selector: "JSXAttribute[name.name='className'] Literal[value=/\\[#[0-9a-fA-F]{3,8}\\]/]",
        message:
          "Arbitrary color class. Use a token utility (`bg-canvas`, `text-ink`, `border-line`) generated from constants/tokens.js.",
      },
    ],
  },
};

module.exports = defineConfig([
  expoConfig,
  designTokenRules,
  {
    ignores: ["dist/*", "web/*", "constants/tokens.js"],
  },
]);

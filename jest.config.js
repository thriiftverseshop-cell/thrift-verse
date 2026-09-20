/**
 * Jest config for the Expo app.
 *
 * Two kinds of tests live here, and they differ only in what they mock:
 *  - Pure logic  (lib/**, store/**)  — no mocks, no renderer. Fast, exhaustive.
 *  - Behavioural (components/**, contexts/**, hooks/**) — RNTL + the Supabase
 *    fake in test-utils/. These assert what the user sees, not implementation.
 *
 * `jest-expo` supplies the RN transform + transformIgnorePatterns; don't
 * override those unless a specific package fails to parse.
 */
module.exports = {
  preset: "jest-expo",
  setupFilesAfterEnv: ["<rootDir>/jest.setup.js"],

  // Mirror the `@/*` alias from tsconfig.json so imports resolve identically.
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/$1",
  },

  // SDK 57 no longer hoists expo-modules-core to the top-level node_modules —
  // it lives under expo/node_modules. jest-expo's preset requires it by bare
  // specifier, so give Jest that directory to resolve from as well.
  moduleDirectories: ["node_modules", "node_modules/expo/node_modules"],

  testMatch: [
    "**/__tests__/**/*.test.{ts,tsx}",
    "**/*.{spec,test}.{ts,tsx}",
  ],

  // `dist/` is the exported web build — it contains a copy of the whole app.
  testPathIgnorePatterns: ["/node_modules/", "/dist/", "/.expo/"],

  collectCoverageFrom: [
    "lib/**/*.{ts,tsx}",
    "store/**/*.{ts,tsx}",
    "contexts/**/*.{ts,tsx}",
    "hooks/**/*.{ts,tsx}",
    "components/forms/**/*.{ts,tsx}",
    "!**/*.d.ts",
    "!**/__tests__/**",
    "!**/node_modules/**",
  ],

  clearMocks: true,
};
